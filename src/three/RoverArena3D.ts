/**
 * RoverArena3D.ts
 * Interactive 3D Autonomous Obstacle-Avoidance Rover Arena for ArduinoLab 3D.
 * - Sleek 2-Wheel Differential-Drive Robot Car with miniature Arduino Uno + Red L298N on top deck
 * - Front-mounted HC-SR04 Ultrasonic Sensor with animated sonar rings & real 3-ray raycast beam
 * - 2 spinning black-and-yellow spoked DC wheels driven by live Arduino C++ PWM (ENA/ENB + IN1..IN4)
 * - 3 draggable 3D obstacle blocks + glowing cyber-arena perimeter walls
 * - Feeds real raycast distance (cm) back to readUltrasonic()
 */

import * as THREE from 'three';

const ARENA_HALF = 8.0;
const UNITS_TO_CM = 16; // 1.56 units = 25 cm
const INITIAL_OBSTACLES: [number, number][] = [
  [0, -2.5],     // Directly ahead of rover start (0, 2.5) -> ~50 cm initial distance
  [-4.2, -0.8],  // Left flank block
  [4.0, 1.4],    // Right flank block
];

export interface RoverTelemetry {
  distanceCm: number;
  leftSpeed: number;
  rightSpeed: number;
  x: number;
  z: number;
  headingDeg: number;
}

export class RoverArena3D {
  public readonly group = new THREE.Group();
  public readonly draggableObstacles: THREE.Object3D[] = [];

  private roverGroup = new THREE.Group();
  private wheelLeft = new THREE.Group();
  private wheelRight = new THREE.Group();
  private headlightMat: THREE.MeshStandardMaterial;
  private taillightMat: THREE.MeshStandardMaterial;
  private sonarRings: THREE.Mesh[] = [];
  private sonarBeamLine: THREE.Line;
  private sonarBeamMat: THREE.LineBasicMaterial;

  private obstacleGroups: THREE.Group[] = [];
  private raycastTargets: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();

  private heading = 0; // 0 = facing -Z
  private latestDistanceCm = 50;
  private latestLeftSpeed = 0;
  private latestRightSpeed = 0;

  constructor() {
    this.group.name = 'rover-arena';
    this.group.visible = false;

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });

    this.sonarBeamMat = new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.75,
    });
    const beamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.62, -1.16),
      new THREE.Vector3(0, 0.62, -4.0),
    ]);
    this.sonarBeamLine = new THREE.Line(beamGeo, this.sonarBeamMat);

    this.buildArenaWalls();
    this.buildObstacles();
    this.buildRoverCar();

    this.group.add(this.roverGroup);
    this.resetRover();
  }

  private buildArenaWalls(): void {
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.3,
    });
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });

    const span = ARENA_HALF * 2 + 0.35;
    const specs: { w: number; d: number; x: number; z: number }[] = [
      { w: span, d: 0.35, x: 0, z: -ARENA_HALF },
      { w: span, d: 0.35, x: 0, z: ARENA_HALF },
      { w: 0.35, d: span, x: -ARENA_HALF, z: 0 },
      { w: 0.35, d: span, x: ARENA_HALF, z: 0 },
    ];

    for (const s of specs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.8, s.d), wallMat);
      wall.position.set(s.x, 0.4, s.z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.group.add(wall);
      this.raycastTargets.push(wall);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.06, s.d + 0.02), neonMat);
      strip.position.set(s.x, 0.82, s.z);
      this.group.add(strip);
    }

    // Subtle arena boundary floor ring
    const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(ARENA_HALF * 2 - 0.3, 0.02, ARENA_HALF * 2 - 0.3));
    const borderLines = new THREE.LineSegments(
      borderGeo,
      new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.45 })
    );
    borderLines.position.y = 0.02;
    this.group.add(borderLines);
  }

  private buildObstacles(): void {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.25,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.32,
      roughness: 0.3,
      metalness: 0.15,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });

    INITIAL_OBSTACLES.forEach(([ox, oz], idx) => {
      const obsGroup = new THREE.Group();
      obsGroup.position.set(ox, 0, oz);

      const block = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), bodyMat);
      block.position.y = 0.6;
      block.castShadow = true;
      block.receiveShadow = true;
      block.userData = { interactType: 'arena-obstacle', obstacleIndex: idx };
      obsGroup.add(block);

      const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.14, 1.54), capMat);
      topCap.position.y = 1.22;
      topCap.castShadow = true;
      topCap.userData = { interactType: 'arena-obstacle', obstacleIndex: idx };
      obsGroup.add(topCap);

      const midBand = new THREE.Mesh(new THREE.BoxGeometry(1.53, 0.16, 1.53), stripeMat);
      midBand.position.y = 0.62;
      midBand.userData = { interactType: 'arena-obstacle', obstacleIndex: idx };
      obsGroup.add(midBand);

      this.group.add(obsGroup);
      this.obstacleGroups.push(obsGroup);
      this.draggableObstacles.push(block, topCap, midBand);
      this.raycastTargets.push(block);
    });
  }

  private buildRoverCar(): void {
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.45,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.35,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });

    // Lower chassis plate
    const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 2.1), chassisMat);
    lowerDeck.position.set(0, 0.38, 0);
    lowerDeck.castShadow = true;
    this.roverGroup.add(lowerDeck);

    // Tapered front bumper
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 0.32), chassisMat);
    frontBumper.position.set(0, 0.38, -1.12);
    frontBumper.castShadow = true;
    this.roverGroup.add(frontBumper);

    // Glowing cyan side accent rails
    [-0.76, 0.76].forEach((sx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.85), accentMat);
      rail.position.set(sx, 0.42, 0);
      this.roverGroup.add(rail);
    });

    // 4 Brass standoffs connecting lower and upper deck
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
    [
      [-0.55, -0.7],
      [0.55, -0.7],
      [-0.55, 0.7],
      [0.55, 0.7],
    ].forEach(([sx, sz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 10), brassMat);
      post.position.set(sx, 0.58, sz);
      this.roverGroup.add(post);
    });

    // Upper electronics deck
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.09, 1.85), deckMat);
    upperDeck.position.set(0, 0.76, 0.05);
    upperDeck.castShadow = true;
    this.roverGroup.add(upperDeck);

    // Miniature Arduino Uno on rear of top deck
    const miniUno = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.08, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4, metalness: 0.2 })
    );
    miniUno.position.set(0, 0.85, 0.42);
    this.roverGroup.add(miniUno);

    const miniUsb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.2 })
    );
    miniUsb.position.set(-0.18, 0.9, 0.82);
    this.roverGroup.add(miniUsb);

    // Miniature Red L298N Driver on middle of top deck
    const miniL298 = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.08, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 })
    );
    miniL298.position.set(0, 0.85, -0.35);
    this.roverGroup.add(miniL298);

    const miniSink = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.3 })
    );
    miniSink.position.set(0, 0.98, -0.42);
    this.roverGroup.add(miniSink);

    // Dual Yellow TT Gearboxes underneath
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
    [-0.58, 0.58].forEach((mx) => {
      const gb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.65), yellowMat);
      gb.position.set(mx, 0.36, -0.15);
      this.roverGroup.add(gb);
    });

    // Two Spinning Black-and-Yellow Spoked Wheels
    this.wheelLeft = this.createRoverWheel();
    this.wheelLeft.position.set(-0.92, 0.44, -0.15);
    this.roverGroup.add(this.wheelLeft);

    this.wheelRight = this.createRoverWheel();
    this.wheelRight.position.set(0.92, 0.44, -0.15);
    this.roverGroup.add(this.wheelRight);

    // Rear swivel caster ball
    const caster = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
    );
    caster.position.set(0, 0.18, 0.82);
    this.roverGroup.add(caster);

    // Front-Mounted HC-SR04 Ultrasonic Sensor
    const usPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })
    );
    usPcb.position.set(0, 0.62, -1.06);
    this.roverGroup.add(usPcb);

    const transMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    [-0.25, 0.25].forEach((tx) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 18), transMat);
      t.rotation.x = Math.PI / 2;
      t.position.set(tx, 0.62, -1.16);
      this.roverGroup.add(t);

      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), darkMat);
      inner.rotation.x = Math.PI / 2;
      inner.position.set(tx, 0.62, -1.27);
      this.roverGroup.add(inner);
    });

    // Headlights & Taillights
    [-0.5, 0.5].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.08), this.headlightMat);
      hl.position.set(lx, 0.4, -1.26);
      this.roverGroup.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.06), this.taillightMat);
      tl.position.set(lx, 0.4, 1.06);
      this.roverGroup.add(tl);
    });

    // Animated sonar wave rings in front of HC-SR04
    for (let i = 0; i < 3; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.18, 24), ringMat);
      ring.position.set(0, 0.62, -1.3);
      this.roverGroup.add(ring);
      this.sonarRings.push(ring);
    }

    this.roverGroup.add(this.sonarBeamLine);
  }

  private createRoverWheel(): THREE.Group {
    const wg = new THREE.Group();
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.24, 24), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.255, 18), yellowMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);

    // 6 dark/yellow spokes so wheel rotation is super clear
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.265, 16), darkMat);
    inner.rotation.z = Math.PI / 2;
    wg.add(inner);

    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.07, 0.52), yellowMat);
      spoke.rotation.x = (i * Math.PI) / 3;
      wg.add(spoke);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 12), yellowMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);

    return wg;
  }

  public resetRover(): void {
    this.heading = 0;
    this.roverGroup.position.set(0, 0, 2.5);
    this.roverGroup.rotation.y = 0;

    INITIAL_OBSTACLES.forEach(([ox, oz], idx) => {
      if (this.obstacleGroups[idx]) {
        this.obstacleGroups[idx].position.set(ox, 0, oz);
      }
    });

    this.group.updateMatrixWorld(true);
    this.computeUltrasonicRaycast();
  }

  public moveObstacle(index: number, worldX: number, worldZ: number): void {
    const obs = this.obstacleGroups[index];
    if (!obs) return;
    const limit = ARENA_HALF - 1.1;
    obs.position.x = Math.max(-limit, Math.min(limit, worldX));
    obs.position.z = Math.max(-limit, Math.min(limit, worldZ));
  }

  public getDistanceCm(): number {
    return this.latestDistanceCm;
  }

  public getTelemetry(): RoverTelemetry {
    return {
      distanceCm: this.latestDistanceCm,
      leftSpeed: this.latestLeftSpeed,
      rightSpeed: this.latestRightSpeed,
      x: this.roverGroup.position.x,
      z: this.roverGroup.position.z,
      headingDeg: Math.round(((THREE.MathUtils.radToDeg(this.heading) % 360) + 360) % 360),
    };
  }

  private computeUltrasonicRaycast(): number {
    this.group.updateMatrixWorld(true);

    // Sensor world origin (just in front of HC-SR04 transducers)
    const sensorLocal = new THREE.Vector3(0, 0.62, -1.22);
    const sensorWorld = sensorLocal.clone().applyMatrix4(this.roverGroup.matrixWorld);

    // 3-ray cone (-10 deg, 0 deg, +10 deg) to accurately simulate HC-SR04 15-deg ultrasonic beam
    const spreadAngles = [0, -0.17, 0.17];
    let minUnits = 25.0; // max 400 cm

    for (const offset of spreadAngles) {
      const angle = this.heading + offset;
      const dir = new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle)).normalize();
      this.raycaster.set(sensorWorld, dir);
      this.raycaster.near = 0.05;
      this.raycaster.far = 25.0;

      const hits = this.raycaster.intersectObjects(this.raycastTargets, false);
      if (hits.length > 0 && hits[0].distance < minUnits) {
        minUnits = hits[0].distance;
      }
    }

    const cm = Math.round(Math.max(2, Math.min(400, minUnits * UNITS_TO_CM)));
    this.latestDistanceCm = cm;

    // Update visual sonar beam length & alert color
    const beamLen = Math.min(minUnits, 7.5);
    const posAttr = this.sonarBeamLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(1, 0, 0.62, -1.22 - beamLen);
    posAttr.needsUpdate = true;

    const alertClose = cm < 25;
    this.sonarBeamMat.color.setHex(alertClose ? 0xf97316 : 0x06b6d4);
    this.headlightMat.color.setHex(alertClose ? 0xf97316 : 0x22c55e);
    this.headlightMat.emissive.setHex(alertClose ? 0xf97316 : 0x22c55e);
    this.headlightMat.emissiveIntensity = alertClose ? 2.4 : 1.5;

    return minUnits;
  }

  public update(
    leftSpeed: number,
    rightSpeed: number,
    isRunning: boolean,
    dt: number,
    elapsed: number
  ): void {
    if (!this.group.visible) return;

    this.latestLeftSpeed = isRunning ? leftSpeed : 0;
    this.latestRightSpeed = isRunning ? rightSpeed : 0;

    if (isRunning) {
      // Differential drive kinematics
      const linearVel = ((leftSpeed + rightSpeed) / 2) * 3.0;
      const angularVel = (rightSpeed - leftSpeed) * 1.55;

      this.heading += angularVel * dt;
      const fx = -Math.sin(this.heading);
      const fz = -Math.cos(this.heading);

      let nx = this.roverGroup.position.x + fx * linearVel * dt;
      let nz = this.roverGroup.position.z + fz * linearVel * dt;

      // Keep rover inside arena perimeter walls
      const wallLimit = ARENA_HALF - 1.15;
      nx = Math.max(-wallLimit, Math.min(wallLimit, nx));
      nz = Math.max(-wallLimit, Math.min(wallLimit, nz));

      // Soft circle-push collision against the 3 obstacle blocks so rover never clips through
      const minSep = 1.62;
      for (const obs of this.obstacleGroups) {
        const dx = nx - obs.position.x;
        const dz = nz - obs.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minSep && dist > 0.001) {
          const push = (minSep - dist) / dist;
          nx += dx * push;
          nz += dz * push;
        }
      }

      this.roverGroup.position.x = nx;
      this.roverGroup.position.z = nz;
      this.roverGroup.rotation.y = this.heading;

      // Spin 3D wheels proportionally to PWM speed
      this.wheelLeft.rotation.x -= leftSpeed * 8.5 * dt;
      this.wheelRight.rotation.x -= rightSpeed * 8.5 * dt;

      // Taillights brighten when reversing or braking
      const reversing = linearVel < -0.1;
      const stopped = Math.abs(leftSpeed) < 0.05 && Math.abs(rightSpeed) < 0.05;
      this.taillightMat.emissiveIntensity = reversing ? 2.8 : stopped ? 1.4 : 0.35;
    } else {
      this.taillightMat.emissiveIntensity = 0.25;
    }

    // Real-time ultrasonic raycast every frame
    const hitUnits = this.computeUltrasonicRaycast();

    // Animate sonar wave rings expanding from HC-SR04 up to hit distance
    const maxRingSpan = Math.max(0.4, Math.min(hitUnits, 4.5));
    const closeColor = this.latestDistanceCm < 25 ? 0xf97316 : 0x06b6d4;
    this.sonarRings.forEach((ring, i) => {
      const phase = (elapsed * 1.3 + i * 0.33) % 1;
      ring.position.z = -1.25 - phase * maxRingSpan;
      const s = 0.65 + phase * 1.9;
      ring.scale.set(s, s, 1);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.color.setHex(closeColor);
      mat.opacity = (1 - phase) * 0.65;
    });
  }

  public dispose(): void {
    this.sonarBeamLine.geometry.dispose();
  }
}
