/**
 * ProjectStage3D.ts
 * Dedicated Real-World 3D Visual Simulation Dioramas for every ArduinoLab 3D project
 * (Projects 1-5 and 7-9; Project 6 uses RoverArena3D.ts):
 * 1. smart-traffic-light: 3D Road Intersection with hooded Traffic Signal & Car
 * 2. ultrasonic-parking-radar: 3D Garage Bay with backing Car & Ultrasonic Radar Arcs
 * 3. automated-barrier-gate: 3D Society Boom Barrier Gate that lifts when Car approaches
 * 4. potentiometer-dimmer-fan: 3D Cockpit Analog Dial Gauge + RGB Dome Lamp + Rotary Knob
 * 5. mini-arduino-piano: 3D Playable Mini Piano Synth with 3 tactile 3D keys + Speaker
 * 7. smart-weather-station: 3D Weather Observatory with spinning Anemometer & Sun/Cloud
 * 8. auto-street-light: 3D Night/Day Street Road with Lamp Post & draggable Sun Orb
 * 9. digital-7seg-counter: 3D Digital Token Counter Kiosk with glowing 7-Segment & Arcade Button
 * 10. solar-tracker-bot: 3D Dual-LDR Solar Tracker with crystalline panel, sky arc & draggable Sun Orb
 * 11. ultrasonic-radar-scanner: 3D Servo-mounted HC-SR04 Sonar Turret, sweep cone, blips & draggable targets
 * Water tank, automatic fan and door lock are in HomeStages.ts.
 */

import * as THREE from 'three';
import { ArduinoPinId, CircuitComponent, PinElectricalState } from '../types/circuit';
import { HOME_STAGES, HomeStage } from './HomeStages';

export interface RadarBlip {
  angleDeg: number;
  distanceCm: number;
  age: number; // 0 (fresh) .. 2.5s (faded)
  alert: boolean;
}

export interface RadarScannerTelemetry {
  angleDeg: number;
  distanceCm: number;
  status: 'CLEAR' | 'LOCKED' | 'ALERT';
  blips: RadarBlip[];
  targets: { angleDeg: number; distanceCm: number }[];
}

export interface SolarTrackerTelemetry {
  sunAngle: number;
  panelAngle: number;
  efficiency: number;
  watts: number;
  volts: number;
  leftLight: number;
  rightLight: number;
}

export type ReactionPhase = 'READY' | 'WAIT' | 'GO' | 'FOUL' | 'RESULT';

export interface ReactionGameTelemetry {
  phase: ReactionPhase;
  lastMs: number | null;
  bestMs: number | null;
  isNewBest: boolean;
  tierLabel: string;
}

export interface StageTelemetry {
  projectId: string;
  primaryLabel: string;
  primaryValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  solarTracker?: SolarTrackerTelemetry;
  radarScanner?: RadarScannerTelemetry;
  reactionGame?: ReactionGameTelemetry;
}

export class ProjectStage3D {
  public readonly group = new THREE.Group();
  public readonly interactiveMeshes: THREE.Object3D[] = [];

  private activeProjectId: string = '';
  private stageRoot = new THREE.Group();
  private homeStage: HomeStage | null = null;

  // Traffic Light refs
  private tlRedMat: THREE.MeshStandardMaterial | null = null;
  private tlYelMat: THREE.MeshStandardMaterial | null = null;
  private tlGrnMat: THREE.MeshStandardMaterial | null = null;
  private tlLightRed: THREE.PointLight | null = null;
  private tlLightGrn: THREE.PointLight | null = null;

  // Parking Radar refs
  private prCarGroup: THREE.Group | null = null;
  private prBeaconMat: THREE.MeshStandardMaterial | null = null;
  private prArcMats: THREE.MeshBasicMaterial[] = [];

  // Barrier Gate refs
  private bgArmPivot: THREE.Group | null = null;
  private bgCarGroup: THREE.Group | null = null;
  private bgLedMat: THREE.MeshStandardMaterial | null = null;
  private bgCurrentAngle = 0;

  // Dimmer Gauge refs
  private dgNeedlePivot: THREE.Group | null = null;
  private dgKnobPivot: THREE.Group | null = null;
  private dgDomeMat: THREE.MeshStandardMaterial | null = null;
  private dgDomeLight: THREE.PointLight | null = null;

  // Piano refs
  private pianoKeys: { mesh: THREE.Mesh; baseY: number; pressed: boolean }[] = [];
  private pianoSpeakerMat: THREE.MeshStandardMaterial | null = null;
  private pianoLedMat: THREE.MeshStandardMaterial | null = null;

  // Weather Station refs
  private wxAnemometer: THREE.Group | null = null;
  private wxOrbMat: THREE.MeshStandardMaterial | null = null;
  private wxThermoBar: THREE.Mesh | null = null;
  private wxThermoMat: THREE.MeshStandardMaterial | null = null;
  private wxScreenTex: THREE.CanvasTexture | null = null;
  private wxScreenCtx: CanvasRenderingContext2D | null = null;
  private wxLastTemp = -999;
  private wxLastHum = -999;

  // Street Light refs
  private slLampMat: THREE.MeshStandardMaterial | null = null;
  private slLampLight: THREE.PointLight | null = null;
  private slGroundPoolMat: THREE.MeshBasicMaterial | null = null;
  private slSunGroup: THREE.Group | null = null;
  private slSunMat: THREE.MeshStandardMaterial | null = null;

  // 7-Segment Counter refs
  private segMeshes: THREE.MeshStandardMaterial[] = [];
  private cntButtonMesh: THREE.Mesh | null = null;
  private cntButtonBaseY = 1.05;

  // Solar Tracker refs
  private stPanelPivot: THREE.Group | null = null;
  private stSunGroup: THREE.Group | null = null;
  private stSunMat: THREE.MeshStandardMaterial | null = null;
  private stSunLight: THREE.PointLight | null = null;
  private stEffStripMat: THREE.MeshStandardMaterial | null = null;
  private stLdrLeftMat: THREE.MeshStandardMaterial | null = null;
  private stLdrRightMat: THREE.MeshStandardMaterial | null = null;
  private stPanelTex: THREE.CanvasTexture | null = null;
  private stPlateTex: THREE.CanvasTexture | null = null;
  private stPlateCtx: CanvasRenderingContext2D | null = null;
  private stLastPlateKey = '';
  private stSunAngleDeg = 115;

  // Ultrasonic Radar Scanner refs
  private readonly rdOriginZ = 1.95;
  private readonly rdDeckY = 0.32;
  private readonly rdMaxRadius = 3.6; // represents 60 cm
  private readonly rdMaxCm = 60;
  private readonly rdBeamHalfAngleDeg = 9;
  private readonly rdBlipLifetime = 2.6;
  private rdDeckTex: THREE.CanvasTexture | null = null;
  private rdTurretPivot: THREE.Group | null = null;
  private rdTurretAngleDeg = 90;
  private rdSweepConeMat: THREE.MeshBasicMaterial | null = null;
  private rdSweepEdgeMat: THREE.LineBasicMaterial | null = null;
  private rdStatusLedMat: THREE.MeshStandardMaterial | null = null;
  private rdTargets: { group: THREE.Group; rimMat: THREE.MeshStandardMaterial; angleDeg: number; radius: number }[] = [];
  private rdBlipMeshes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; age: number; active: boolean }[] = [];
  private rdBlipData: Map<number, RadarBlip> = new Map();
  private rdLastSampleBucket = -999;

  // Reaction Time Reflex Game refs
  private rgButtonDome: THREE.Mesh | null = null;
  private rgButtonBaseY = 1.06;
  private rgButtonCurrentY = 1.06;
  private rgButtonMat: THREE.MeshStandardMaterial | null = null;
  private rgWaitMat: THREE.MeshStandardMaterial | null = null;
  private rgGoMat: THREE.MeshStandardMaterial | null = null;
  private rgWaitLight: THREE.PointLight | null = null;
  private rgGoLight: THREE.PointLight | null = null;
  private rgFloorRingMat: THREE.MeshBasicMaterial | null = null;
  private rgSideAccentMat: THREE.MeshStandardMaterial | null = null;
  private rgScreenTex: THREE.CanvasTexture | null = null;
  private rgScreenCtx: CanvasRenderingContext2D | null = null;
  private rgLastScreenKey = '';
  private rgPhase: ReactionPhase = 'READY';
  private rgLastMs: number | null = null;
  private rgBestMs: number | null = null;
  private rgIsNewBest = false;
  private rgPulseFlash = 0;

  constructor() {
    this.group.name = 'project-stage-3d';
    this.group.visible = false;
    this.group.add(this.stageRoot);
  }

  public setProject(projectId: string): void {
    if (this.activeProjectId === projectId && this.stageRoot.children.length > 0) return;
    this.activeProjectId = projectId;
    this.clearStage();

    const buildHomeStage = HOME_STAGES[projectId];
    if (buildHomeStage) {
      this.buildBasePlatform();
      this.homeStage = buildHomeStage(this.stageRoot, this.interactiveMeshes);
      return;
    }

    switch (projectId) {
      case 'smart-traffic-light':
        this.buildTrafficLightStage();
        break;
      case 'ultrasonic-parking-radar':
        this.buildParkingRadarStage();
        break;
      case 'automated-barrier-gate':
        this.buildBarrierGateStage();
        break;
      case 'potentiometer-dimmer-fan':
        this.buildDimmerGaugeStage();
        break;
      case 'mini-arduino-piano':
        this.buildPianoStage();
        break;
      case 'smart-weather-station':
        this.buildWeatherStationStage();
        break;
      case 'auto-street-light':
        this.buildStreetLightStage();
        break;
      case 'digital-7seg-counter':
        this.buildCounterStage();
        break;
      case 'solar-tracker-bot':
        this.buildSolarTrackerStage();
        break;
      case 'ultrasonic-radar-scanner':
        this.buildRadarScannerStage();
        break;
      case 'reaction-time-game':
        this.buildReactionGameStage();
        break;
      default:
        this.buildTrafficLightStage();
        break;
    }
  }

  public getRadarDeckY(): number {
    return this.rdDeckY;
  }

  public moveRadarTarget(targetIndex: number, worldX: number, worldZ: number): number {
    const t = this.rdTargets[targetIndex];
    if (!t) return this.getRadarDistanceCm(this.rdTurretAngleDeg);

    const dx = worldX;
    const dz = this.rdOriginZ - worldZ;
    let r = Math.hypot(dx, dz);
    let deg = THREE.MathUtils.radToDeg(Math.atan2(dz, dx));
    if (deg < 0) deg = dx >= 0 ? 15 : 165;
    deg = Math.max(15, Math.min(165, deg));
    r = Math.max(0.8, Math.min(3.2, r));

    const rad = THREE.MathUtils.degToRad(deg);
    const nx = Math.cos(rad) * r;
    const nz = this.rdOriginZ - Math.sin(rad) * r;
    t.angleDeg = deg;
    t.radius = r;
    t.group.position.set(nx, this.rdDeckY, nz);

    return this.getRadarDistanceCm(this.rdTurretAngleDeg);
  }

  public getRadarDistanceCm(servoAngleDeg: number): number {
    const cmPerUnit = this.rdMaxCm / this.rdMaxRadius;
    let shortest = 120;
    for (const t of this.rdTargets) {
      const diff = Math.abs(t.angleDeg - servoAngleDeg);
      if (diff <= this.rdBeamHalfAngleDeg) {
        const hitCm = t.radius * cmPerUnit - 2.2;
        if (hitCm < shortest) shortest = hitCm;
      }
    }
    if (shortest >= 119) return 120;
    return Math.max(4, Math.min(70, Math.round(shortest)));
  }

  public setSolarSunAngle(angleDeg: number): void {
    this.stSunAngleDeg = Math.max(15, Math.min(165, Math.round(angleDeg)));
  }

  public getSolarSunAngle(): number {
    return this.stSunAngleDeg;
  }

  public setReactionGameState(state: {
    phase: ReactionPhase;
    lastMs: number | null;
    bestMs: number | null;
    isNewBest: boolean;
  }): void {
    const triggeredBurst =
      (state.phase === 'GO' && this.rgPhase !== 'GO') ||
      (state.isNewBest && !this.rgIsNewBest);
    this.rgPhase = state.phase;
    this.rgLastMs = state.lastMs;
    this.rgBestMs = state.bestMs;
    this.rgIsNewBest = state.isNewBest;
    if (triggeredBurst) {
      this.rgPulseFlash = 1;
    }
  }

  private clearStage(): void {
    this.interactiveMeshes.length = 0;
    this.homeStage?.dispose?.();
    this.homeStage = null;
    this.prArcMats = [];
    this.pianoKeys = [];
    this.segMeshes = [];
    this.tlRedMat = null;
    this.tlYelMat = null;
    this.tlGrnMat = null;
    this.tlLightRed = null;
    this.tlLightGrn = null;
    this.prCarGroup = null;
    this.prBeaconMat = null;
    this.bgArmPivot = null;
    this.bgCarGroup = null;
    this.bgLedMat = null;
    this.bgCurrentAngle = 0;
    this.dgNeedlePivot = null;
    this.dgKnobPivot = null;
    this.dgDomeMat = null;
    this.dgDomeLight = null;
    this.pianoSpeakerMat = null;
    this.pianoLedMat = null;
    this.wxAnemometer = null;
    this.wxOrbMat = null;
    this.wxThermoBar = null;
    this.wxThermoMat = null;
    this.wxScreenTex?.dispose();
    this.wxScreenTex = null;
    this.wxScreenCtx = null;
    this.wxLastTemp = -999;
    this.wxLastHum = -999;
    this.slLampMat = null;
    this.slLampLight = null;
    this.slGroundPoolMat = null;
    this.slSunGroup = null;
    this.slSunMat = null;
    this.cntButtonMesh = null;

    this.stPanelPivot = null;
    this.stSunGroup = null;
    this.stSunMat = null;
    this.stSunLight = null;
    this.stEffStripMat = null;
    this.stLdrLeftMat = null;
    this.stLdrRightMat = null;
    this.stPanelTex?.dispose();
    this.stPanelTex = null;
    this.stPlateTex?.dispose();
    this.stPlateTex = null;
    this.stPlateCtx = null;
    this.stLastPlateKey = '';
    this.stSunAngleDeg = 115;

    this.rdDeckTex?.dispose();
    this.rdDeckTex = null;
    this.rdTurretPivot = null;
    this.rdTurretAngleDeg = 90;
    this.rdSweepConeMat = null;
    this.rdSweepEdgeMat = null;
    this.rdStatusLedMat = null;
    this.rdTargets = [];
    this.rdBlipMeshes = [];
    this.rdBlipData.clear();
    this.rdLastSampleBucket = -999;

    this.rgButtonDome = null;
    this.rgButtonCurrentY = this.rgButtonBaseY;
    this.rgButtonMat = null;
    this.rgWaitMat = null;
    this.rgGoMat = null;
    this.rgWaitLight = null;
    this.rgGoLight = null;
    this.rgFloorRingMat = null;
    this.rgSideAccentMat = null;
    this.rgScreenTex?.dispose();
    this.rgScreenTex = null;
    this.rgScreenCtx = null;
    this.rgLastScreenKey = '';
    this.rgPulseFlash = 0;

    this.stageRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine || (obj as THREE.LineSegments).isLineSegments) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
      }
    });
    while (this.stageRoot.children.length > 0) {
      this.stageRoot.remove(this.stageRoot.children[0]);
    }
  }

  private buildBasePlatform(color = 0x0f172a, ringColor = 0x06b6d4): void {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(12.5, 0.3, 9.5),
      new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.15 })
    );
    base.position.y = 0.15;
    base.receiveShadow = true;
    this.stageRoot.add(base);

    const rim = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(12.52, 0.32, 9.52)),
      new THREE.LineBasicMaterial({ color: ringColor, transparent: true, opacity: 0.45 })
    );
    rim.position.y = 0.15;
    this.stageRoot.add(rim);
  }

  private buildMiniCar(bodyColor = 0x06b6d4): THREE.Group {
    const car = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.55, 3.1),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.55 })
    );
    body.position.y = 0.45;
    body.castShadow = true;
    car.add(body);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.48, 1.55),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 })
    );
    cabin.position.set(0, 0.94, 0.1);
    cabin.castShadow = true;
    car.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const offsets: [number, number][] = [
      [-0.86, -0.95],
      [0.86, -0.95],
      [-0.86, 0.95],
      [0.86, 0.95],
    ];
    for (const [wx, wz] of offsets) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.28, wz);
      w.castShadow = true;
      car.add(w);
    }

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 1.4,
    });
    for (const hx of [-0.55, 0.55]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), headMat);
      hl.position.set(hx, 0.48, -1.56);
      car.add(hl);
    }
    return car;
  }

  // ─── 1. SMART TRAFFIC LIGHT DIORAMA ────────────────────────────────────────
  private buildTrafficLightStage(): void {
    this.buildBasePlatform(0x111827, 0x14b8a6);

    // Road & zebra crossing
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.04, 4.6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
    );
    road.position.set(0, 0.31, 0.5);
    road.receiveShadow = true;
    this.stageRoot.add(road);

    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 1.3), stripeMat);
      stripe.position.set(i * 0.95, 0.335, -0.8);
      this.stageRoot.add(stripe);
    }

    // Signal Pole & Housing
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.75 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.2, 14), poleMat);
    pole.position.set(2.8, 2.4, -2.0);
    pole.castShadow = true;
    this.stageRoot.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), poleMat);
    arm.position.set(1.5, 4.35, -2.0);
    this.stageRoot.add(arm);

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 2.6, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.3 })
    );
    housing.position.set(0.2, 3.8, -2.0);
    housing.castShadow = true;
    this.stageRoot.add(housing);

    this.tlRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.1 });
    this.tlYelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.1 });
    this.tlGrnMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.1 });

    const lensGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.12, 20);
    lensGeo.rotateX(Math.PI / 2);

    const redLens = new THREE.Mesh(lensGeo, this.tlRedMat);
    redLens.position.set(0.2, 4.55, -1.62);
    this.stageRoot.add(redLens);

    const yelLens = new THREE.Mesh(lensGeo, this.tlYelMat);
    yelLens.position.set(0.2, 3.8, -1.62);
    this.stageRoot.add(yelLens);

    const grnLens = new THREE.Mesh(lensGeo, this.tlGrnMat);
    grnLens.position.set(0.2, 3.05, -1.62);
    this.stageRoot.add(grnLens);

    this.tlLightRed = new THREE.PointLight(0xef4444, 0, 7);
    this.tlLightRed.position.set(0.2, 4.55, -1.1);
    this.stageRoot.add(this.tlLightRed);

    this.tlLightGrn = new THREE.PointLight(0x22c55e, 0, 7);
    this.tlLightGrn.position.set(0.2, 3.05, -1.1);
    this.stageRoot.add(this.tlLightGrn);

    // Waiting miniature car at intersection
    const car = this.buildMiniCar(0x38bdf8);
    car.position.set(0, 0.32, 2.2);
    this.stageRoot.add(car);
  }

  // ─── 2. ULTRASONIC PARKING RADAR DIORAMA ─────────────────────────────────
  private buildParkingRadarStage(): void {
    this.buildBasePlatform(0x0f172a, 0xef4444);

    // Garage back wall with hazard stripes
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 2.8, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
    );
    wall.position.set(0, 1.7, -3.8);
    wall.receiveShadow = true;
    wall.castShadow = true;
    this.stageRoot.add(wall);

    const hazard = new THREE.Mesh(
      new THREE.BoxGeometry(10.52, 0.25, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.25 })
    );
    hazard.position.set(0, 0.75, -3.8);
    this.stageRoot.add(hazard);

    // Wall warning LED beacon
    this.prBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.1,
    });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 18), this.prBeaconMat);
    beacon.position.set(0, 2.75, -3.45);
    this.stageRoot.add(beacon);

    // Radar floor arcs
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const arc = new THREE.Mesh(new THREE.RingGeometry(0.6 + i * 0.75, 0.74 + i * 0.75, 28, 1, 0, Math.PI), mat);
      arc.rotation.x = -Math.PI / 2;
      arc.position.set(0, 0.33, -3.55);
      this.stageRoot.add(arc);
      this.prArcMats.push(mat);
    }

    // Draggable backing car
    this.prCarGroup = this.buildMiniCar(0xf97316);
    this.prCarGroup.rotation.y = Math.PI; // Backing toward -Z wall
    this.prCarGroup.position.set(0, 0.3, 1.2);
    this.prCarGroup.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData = { interactType: 'stage-car' };
        this.interactiveMeshes.push(c);
      }
    });
    this.stageRoot.add(this.prCarGroup);
  }

  // ─── 3. SOCIETY AUTOMATED BARRIER GATE DIORAMA ───────────────────────────
  private buildBarrierGateStage(): void {
    this.buildBasePlatform(0x0f172a, 0x06b6d4);

    // Asphalt society entrance lane
    const lane = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.04, 9.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
    );
    lane.position.set(-0.5, 0.31, 0);
    lane.receiveShadow = true;
    this.stageRoot.add(lane);

    // Security guard booth
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.4, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    booth.position.set(3.8, 1.5, -1.2);
    booth.castShadow = true;
    this.stageRoot.add(booth);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.25, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x00979d, roughness: 0.35 })
    );
    roof.position.set(3.8, 2.8, -1.2);
    this.stageRoot.add(roof);

    // Yellow/orange Society Boom Barrier Pedestal
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.6, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.3 })
    );
    pedestal.position.set(2.3, 1.1, -0.6);
    pedestal.castShadow = true;
    this.stageRoot.add(pedestal);

    // Green/Red gate status lamp on top of pedestal
    this.bgLedMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.2,
    });
    const statusLamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), this.bgLedMat);
    statusLamp.position.set(2.3, 2.02, -0.6);
    this.stageRoot.add(statusLamp);

    // Boom Barrier Arm Pivot (rotates around Z from 0° closed to 90° open)
    this.bgArmPivot = new THREE.Group();
    this.bgArmPivot.position.set(2.0, 1.55, -0.6);
    const armLen = 4.9;
    const segments = 7;
    for (let i = 0; i < segments; i++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(armLen / segments, 0.14, 0.1),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xfacc15 : 0x0f172a,
          roughness: 0.35,
        })
      );
      seg.position.set(-(i + 0.5) * (armLen / segments), 0, 0);
      seg.castShadow = true;
      this.bgArmPivot.add(seg);
    }
    this.stageRoot.add(this.bgArmPivot);

    // Draggable 3D Car approaching the society barrier gate
    this.bgCarGroup = this.buildMiniCar(0x06b6d4);
    this.bgCarGroup.position.set(-0.5, 0.3, 2.3);
    this.bgCarGroup.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData = { interactType: 'stage-car' };
        this.interactiveMeshes.push(c);
      }
    });
    this.stageRoot.add(this.bgCarGroup);
  }

  // ─── 4. POTENTIOMETER DIMMER & ANALOG GAUGE DIORAMA ──────────────────────
  private buildDimmerGaugeStage(): void {
    this.buildBasePlatform(0x0f172a, 0x6366f1);

    // Analog Gauge Housing
    const gaugeBody = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.55, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 })
    );
    gaugeBody.rotation.x = Math.PI / 2 - 0.35;
    gaugeBody.position.set(-2.0, 2.2, -0.8);
    gaugeBody.castShadow = true;
    this.stageRoot.add(gaugeBody);

    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(1.82, 32),
      new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.4 })
    );
    dialFace.rotation.x = -0.35;
    dialFace.position.set(-2.0, 2.32, -0.52);
    this.stageRoot.add(dialFace);

    this.dgNeedlePivot = new THREE.Group();
    this.dgNeedlePivot.position.set(-2.0, 2.32, -0.46);
    this.dgNeedlePivot.rotation.x = -0.35;
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 1.45, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.4 })
    );
    needle.position.y = 0.62;
    this.dgNeedlePivot.add(needle);
    this.stageRoot.add(this.dgNeedlePivot);

    // Glowing RGB Dome Lamp
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.3, 0.5, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
    );
    lampBase.position.set(2.3, 0.55, -0.5);
    this.stageRoot.add(lampBase);

    this.dgDomeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.3,
      roughness: 0.18,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 18), this.dgDomeMat);
    dome.position.set(2.3, 1.45, -0.5);
    this.stageRoot.add(dome);

    this.dgDomeLight = new THREE.PointLight(0x22d3ee, 1.2, 8);
    this.dgDomeLight.position.set(2.3, 1.6, -0.5);
    this.stageRoot.add(this.dgDomeLight);

    // Interactive 3D Rotary Knob
    const knobBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    knobBase.position.set(0.2, 0.48, 2.1);
    this.stageRoot.add(knobBase);

    this.dgKnobPivot = new THREE.Group();
    this.dgKnobPivot.position.set(0.2, 0.85, 2.1);
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.78, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25, metalness: 0.5 })
    );
    knob.userData = { interactType: 'stage-knob' };
    this.interactiveMeshes.push(knob);
    this.dgKnobPivot.add(knob);

    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.12, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    marker.position.set(0, 0.28, -0.32);
    this.dgKnobPivot.add(marker);
    this.stageRoot.add(this.dgKnobPivot);
  }

  // ─── 5. MINI ARDUINO PIANO DIORAMA ───────────────────────────────────────
  private buildPianoStage(): void {
    this.buildBasePlatform(0x0f172a, 0xa855f7);

    // Piano Synth Chassis
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.9, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 })
    );
    chassis.position.set(0, 0.75, -0.2);
    chassis.castShadow = true;
    this.stageRoot.add(chassis);

    // Speaker Grille + Visualizer LED
    this.pianoSpeakerMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0xa855f7,
      emissiveIntensity: 0.15,
      roughness: 0.6,
    });
    const speaker = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 24), this.pianoSpeakerMat);
    speaker.position.set(-2.2, 1.24, -1.2);
    this.stageRoot.add(speaker);

    this.pianoLedMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.1,
    });
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.35), this.pianoLedMat);
    ledBar.position.set(1.2, 1.24, -1.2);
    this.stageRoot.add(ledBar);

    // 3 Large Tactile Playable White Piano Keys (C4, E4, G4)
    const keyColors = [0xf8fafc, 0xf1f5f9, 0xf8fafc];
    for (let i = 0; i < 3; i++) {
      const keyMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.45, 2.35),
        new THREE.MeshStandardMaterial({ color: keyColors[i], roughness: 0.2, metalness: 0.08 })
      );
      keyMesh.position.set((i - 1) * 2.05, 1.38, 1.0);
      keyMesh.castShadow = true;
      keyMesh.userData = { interactType: 'stage-piano-key', keyIndex: i };
      this.interactiveMeshes.push(keyMesh);
      this.stageRoot.add(keyMesh);
      this.pianoKeys.push({ mesh: keyMesh, baseY: 1.38, pressed: false });
    }

    // 2 Decorative Black Sharp Keys
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3 });
    for (const bx of [-1.02, 1.02]) {
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 1.35), blackMat);
      bk.position.set(bx, 1.58, 0.45);
      this.stageRoot.add(bk);
    }
  }

  // ─── 7. SMART WEATHER STATION DIORAMA ────────────────────────────────────
  private buildWeatherStationStage(): void {
    this.buildBasePlatform(0x0f172a, 0x0ea5e9);

    // Spinning Anemometer Mast
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 3.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
    );
    mast.position.set(-2.6, 1.9, -1.0);
    this.stageRoot.add(mast);

    this.wxAnemometer = new THREE.Group();
    this.wxAnemometer.position.set(-2.6, 3.5, -1.0);
    const armMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6 });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 });
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), armMat);
      arm.rotation.y = angle;
      arm.position.set(Math.cos(angle) * 0.55, 0, -Math.sin(angle) * 0.55);
      this.wxAnemometer.add(arm);

      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), cupMat);
      cup.position.set(Math.cos(angle) * 1.1, 0, -Math.sin(angle) * 1.1);
      this.wxAnemometer.add(cup);
    }
    this.stageRoot.add(this.wxAnemometer);

    // Dynamic Temperature Thermometer Pillar
    const glassTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 2.8, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, transparent: true, opacity: 0.55 })
    );
    glassTube.position.set(2.8, 1.7, -1.0);
    this.stageRoot.add(glassTube);

    this.wxThermoMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.9,
    });
    this.wxThermoBar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.0, 14), this.wxThermoMat);
    this.wxThermoBar.position.set(2.8, 0.85, -1.0);
    this.stageRoot.add(this.wxThermoBar);

    // Weather Sky Orb (warm sun vs cool rain blue)
    this.wxOrbMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.2,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 20), this.wxOrbMat);
    orb.position.set(0.1, 3.7, -1.4);
    this.stageRoot.add(orb);

    // Giant 3D Billboard OLED Screen
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    this.wxScreenCtx = canvas.getContext('2d');
    this.wxScreenTex = new THREE.CanvasTexture(canvas);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.3, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    board.position.set(0.1, 1.65, 0.2);
    this.stageRoot.add(board);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 1.95),
      new THREE.MeshBasicMaterial({ map: this.wxScreenTex })
    );
    screen.position.set(0.1, 1.65, 0.36);
    this.stageRoot.add(screen);
  }

  // ─── 8. AUTO NIGHT STREET LIGHT DIORAMA ──────────────────────────────────
  private buildStreetLightStage(): void {
    this.buildBasePlatform(0x090d16, 0xf59e0b);

    // Asphalt street + sidewalk
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.04, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })
    );
    road.position.set(0, 0.31, 1.1);
    road.receiveShadow = true;
    this.stageRoot.add(road);

    // Curved Street Lamp Post
    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.3 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.4, 14), postMat);
    post.position.set(-2.4, 2.5, -1.6);
    post.castShadow = true;
    this.stageRoot.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), postMat);
    arm.position.set(-1.35, 4.65, -1.6);
    this.stageRoot.add(arm);

    this.slLampMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.1,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), this.slLampMat);
    bulb.position.set(-0.4, 4.48, -1.6);
    this.stageRoot.add(bulb);

    this.slLampLight = new THREE.PointLight(0xfbbf24, 0, 11);
    this.slLampLight.position.set(-0.4, 4.2, -1.3);
    this.stageRoot.add(this.slLampLight);

    this.slGroundPoolMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.8, 32), this.slGroundPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(-0.4, 0.34, -0.5);
    this.stageRoot.add(pool);

    // Draggable 3D Sun Orb
    this.slSunGroup = new THREE.Group();
    this.slSunGroup.position.set(2.8, 2.8, -1.2);
    this.slSunMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
    });
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.65, 22, 22), this.slSunMat);
    sun.userData = { interactType: 'stage-sun' };
    this.interactiveMeshes.push(sun);
    this.slSunGroup.add(sun);
    this.stageRoot.add(this.slSunGroup);
  }

  // ─── 9. DIGITAL 7-SEGMENT TOKEN COUNTER DIORAMA ──────────────────────────
  private buildCounterStage(): void {
    this.buildBasePlatform(0x0f172a, 0xf43f5e);

    const kiosk = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 3.6, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.35 })
    );
    kiosk.position.set(0, 2.1, -1.2);
    kiosk.castShadow = true;
    this.stageRoot.add(kiosk);

    // 7-Segment LED Bars (a,b,c,d,e,f,g)
    const segSpecs: [number, number, number, number][] = [
      [0, 3.2, 1.35, 0.22],   // a
      [0.72, 2.55, 0.22, 1.2], // b
      [0.72, 1.35, 0.22, 1.2], // c
      [0, 0.7, 1.35, 0.22],   // d
      [-0.72, 1.35, 0.22, 1.2],// e
      [-0.72, 2.55, 0.22, 1.2],// f
      [0, 1.95, 1.35, 0.22],  // g
    ];
    for (const [sx, sy, sw, sh] of segSpecs) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x450a0a,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.08,
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.14), mat);
      bar.position.set(sx, sy, -0.06);
      this.stageRoot.add(bar);
      this.segMeshes.push(mat);
    }

    // Big Tactile Arcade Counter Button in front
    const btnBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.3, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
    );
    btnBase.position.set(0, 0.58, 2.0);
    this.stageRoot.add(btnBase);

    this.cntButtonBaseY = 1.05;
    this.cntButtonMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.92, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.45 })
    );
    this.cntButtonMesh.position.set(0, this.cntButtonBaseY, 2.0);
    this.cntButtonMesh.userData = { interactType: 'stage-counter-btn' };
    this.interactiveMeshes.push(this.cntButtonMesh);
    this.stageRoot.add(this.cntButtonMesh);
  }

  // ─── 12. REACTION TIME REFLEX ARCADE DIORAMA ──────────────────────────────
  private getReactionTierLabel(ms: number | null): string {
    if (ms === null) return '';
    if (ms < 180) return 'GODLIKE';
    if (ms < 250) return 'PRO';
    if (ms < 350) return 'FAST';
    return 'KEEP TRYING';
  }

  private drawReactionScreen(
    phase: ReactionPhase,
    lastMs: number | null,
    bestMs: number | null,
    isNewBest: boolean
  ): void {
    const ctx = this.rgScreenCtx;
    const tex = this.rgScreenTex;
    if (!ctx || !tex) return;

    const key = `${phase}|${lastMs ?? ''}|${bestMs ?? ''}|${isNewBest ? 1 : 0}`;
    if (key === this.rgLastScreenKey) return;
    this.rgLastScreenKey = key;

    const W = 512;
    const H = 256;

    // Cyber-dark screen background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (phase === 'GO') {
      bg.addColorStop(0, '#022c22');
      bg.addColorStop(1, '#064e3b');
    } else if (phase === 'WAIT') {
      bg.addColorStop(0, '#2a0711');
      bg.addColorStop(1, '#1a0b1e');
    } else if (phase === 'FOUL') {
      bg.addColorStop(0, '#450a0a');
      bg.addColorStop(1, '#1f0606');
    } else if (phase === 'RESULT' && isNewBest) {
      bg.addColorStop(0, '#083344');
      bg.addColorStop(1, '#0f172a');
    } else {
      bg.addColorStop(0, '#020617');
      bg.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Scanline texture
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < H; y += 6) {
      ctx.fillRect(0, y, W, 2);
    }

    // Outer frame border
    const borderColor =
      phase === 'GO'
        ? '#34d399'
        : phase === 'WAIT'
          ? '#f43f5e'
          : phase === 'FOUL'
            ? '#fb7185'
            : isNewBest
              ? '#22d3ee'
              : '#38bdf8';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Header label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('ARDUINOLAB REFLEX TESTER', W / 2, 42);

    // Main readout
    let mainText = 'PRESS START';
    let mainColor = '#e2e8f0';
    let subText = 'WAIT FOR GREEN LED + BEEP';
    let subColor = '#94a3b8';

    if (phase === 'WAIT') {
      mainText = 'GET READY...';
      mainColor = '#fb7185';
      subText = 'DO NOT PRESS YET!';
      subColor = '#fda4af';
    } else if (phase === 'GO') {
      mainText = 'GO! SMASH!';
      mainColor = '#34d399';
      subText = 'HIT THE ARCADE BUTTON NOW!';
      subColor = '#a7f3d0';
    } else if (phase === 'FOUL') {
      mainText = 'TOO EARLY!';
      mainColor = '#f87171';
      subText = 'FALSE START — WAIT FOR GREEN';
      subColor = '#fecaca';
    } else if (phase === 'RESULT' && lastMs !== null) {
      mainText = `${lastMs} ms`;
      mainColor = isNewBest ? '#22d3ee' : '#34d399';
      const tier = this.getReactionTierLabel(lastMs);
      subText = isNewBest ? `★ NEW BEST! · ${tier}` : tier;
      subColor = isNewBest ? '#67e8f9' : '#fde68a';
    }

    ctx.font = '900 66px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = mainColor;
    ctx.fillText(mainText, W / 2, 118);

    ctx.font = '800 24px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = subColor;
    ctx.fillText(subText, W / 2, 174);

    // Bottom BEST bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(22, 200, W - 44, 38);
    ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(
      bestMs !== null ? `PERSONAL BEST: ${bestMs} ms` : 'PERSONAL BEST: -- ms',
      W / 2,
      219
    );

    tex.needsUpdate = true;
  }

  private buildReactionGameStage(): void {
    this.buildBasePlatform(0x0b1120, 0x10b981);

    // Ambient radial reflex pulse ring on floor
    this.rgFloorRingMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(2.65, 3.25, 48),
      this.rgFloorRingMat
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.set(0, 0.34, 0.65);
    this.stageRoot.add(floorRing);

    // Sleek cyber-arcade console pedestal
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.36,
      metalness: 0.55,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.25,
      metalness: 0.78,
    });
    this.rgSideAccentMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });

    // Lower cabinet base
    const baseBox = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.85, 4.4), bodyMat);
    baseBox.position.set(0, 0.62, 0.3);
    baseBox.castShadow = true;
    baseBox.receiveShadow = true;
    this.stageRoot.add(baseBox);

    // Beveled metallic rim around console deck
    const rimBox = new THREE.Mesh(new THREE.BoxGeometry(5.36, 0.14, 4.56), rimMat);
    rimBox.position.set(0, 1.04, 0.3);
    this.stageRoot.add(rimBox);

    // Glowing neon side accent strips
    for (const sx of [-2.68, 2.68]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.5, 4.1),
        this.rgSideAccentMat
      );
      strip.position.set(sx, 0.68, 0.3);
      this.stageRoot.add(strip);
    }

    // Back vertical scoreboard tower
    const tower = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.5, 1.3), bodyMat);
    tower.position.set(0, 2.2, -1.25);
    tower.castShadow = true;
    this.stageRoot.add(tower);

    // Metallic scoreboard bezel
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(4.55, 2.15, 0.16), rimMat);
    bezel.position.set(0, 2.35, -0.58);
    this.stageRoot.add(bezel);

    // Angled Digital Scoreboard Screen (CanvasTexture)
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 256;
    this.rgScreenCtx = screenCanvas.getContext('2d');
    this.rgScreenTex = new THREE.CanvasTexture(screenCanvas);
    this.rgScreenTex.colorSpace = THREE.SRGBColorSpace;
    this.rgLastScreenKey = '';
    this.drawReactionScreen(this.rgPhase, this.rgLastMs, this.rgBestMs, this.rgIsNewBest);

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.25, 1.92),
      new THREE.MeshBasicMaterial({ map: this.rgScreenTex })
    );
    screenMesh.position.set(0, 2.35, -0.49);
    this.stageRoot.add(screenMesh);

    // Dual Traffic-Style Indicator Beacons (WAIT = Red left, GO! = Green right)
    const beaconHousingMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.6,
    });

    // Left: RED WAIT Beacon
    const waitPod = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.45, 24), beaconHousingMat);
    waitPod.position.set(-1.55, 3.65, -1.1);
    this.stageRoot.add(waitPod);

    this.rgWaitMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xef4444,
      emissiveIntensity: 0.12,
      roughness: 0.18,
      metalness: 0.1,
    });
    const waitDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.rgWaitMat
    );
    waitDome.position.set(-1.55, 3.82, -1.1);
    this.stageRoot.add(waitDome);

    this.rgWaitLight = new THREE.PointLight(0xef4444, 0, 5.5);
    this.rgWaitLight.position.set(-1.55, 4.3, -0.8);
    this.stageRoot.add(this.rgWaitLight);

    // Right: GREEN GO! Beacon
    const goPod = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.45, 24), beaconHousingMat);
    goPod.position.set(1.55, 3.65, -1.1);
    this.stageRoot.add(goPod);

    this.rgGoMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x10b981,
      emissiveIntensity: 0.12,
      roughness: 0.18,
      metalness: 0.1,
    });
    const goDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.rgGoMat
    );
    goDome.position.set(1.55, 3.82, -1.1);
    this.stageRoot.add(goDome);

    this.rgGoLight = new THREE.PointLight(0x10b981, 0, 6);
    this.rgGoLight.position.set(1.55, 4.3, -0.8);
    this.stageRoot.add(this.rgGoLight);

    // Giant Tactile 3D Arcade Smash Button
    const btnCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.56, 0.34, 32),
      rimMat
    );
    btnCollar.position.set(0, 1.12, 1.15);
    this.stageRoot.add(btnCollar);

    this.rgButtonBaseY = 1.28;
    this.rgButtonCurrentY = this.rgButtonBaseY;
    this.rgButtonMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.15,
    });
    this.rgButtonDome = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.22, 0.42, 32),
      this.rgButtonMat
    );
    this.rgButtonDome.position.set(0, this.rgButtonBaseY, 1.15);
    this.rgButtonDome.castShadow = true;
    this.rgButtonDome.userData = {
      interactType: 'stage-reaction-btn',
      stageClick: 'reaction-button',
      projectId: 'reaction-time-game',
    };
    this.interactiveMeshes.push(this.rgButtonDome);
    this.stageRoot.add(this.rgButtonDome);
  }

  // ─── 10. DUAL-LDR SOLAR TRACKER DIORAMA ────────────────────────────────────
  private createSolarPanelTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d')!;

    // Deep photovoltaic silicon gradient
    const grad = ctx.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, '#0a2558');
    grad.addColorStop(0.5, '#0f367a');
    grad.addColorStop(1, '#081b40');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);

    // Subtle shimmer stripes inside cells
    const cols = 6;
    const rows = 4;
    const pad = 14;
    const cellW = (512 - pad * 2) / cols;
    const cellH = (320 - pad * 2) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cellW + 3;
        const y = pad + r * cellH + 3;
        const w = cellW - 6;
        const h = cellH - 6;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0d3b8c' : '#0a3073';
        ctx.fillRect(x, y, w, h);

        // Fine silver micro-busbars
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
        ctx.lineWidth = 1;
        for (let b = 1; b <= 3; b++) {
          const bx = x + (w / 4) * b;
          ctx.beginPath();
          ctx.moveTo(bx, y);
          ctx.lineTo(bx, y + h);
          ctx.stroke();
        }
      }
    }

    // Crisp silver cell grid lines
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    for (let c = 0; c <= cols; c++) {
      const gx = pad + c * cellW;
      ctx.beginPath();
      ctx.moveTo(gx, pad);
      ctx.lineTo(gx, 320 - pad);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const gy = pad + r * cellH;
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(512 - pad, gy);
      ctx.stroke();
    }

    // Outer metallic border
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 500, 308);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private buildSolarTrackerStage(): void {
    // Stylized grassy solar pad base platform
    this.buildBasePlatform(0x0d261e, 0x10b981);

    // Subtle concrete mounting pad
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.35, 0.26, 28),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.2 })
    );
    pad.position.set(0, 0.43, -0.35);
    pad.receiveShadow = true;
    this.stageRoot.add(pad);

    // Efficiency LED glow ring / bar strip around front edge of mounting pad
    this.stEffStripMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    });
    const effRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.22, 0.065, 10, 48),
      this.stEffStripMat
    );
    effRing.rotation.x = Math.PI / 2;
    effRing.position.set(0, 0.56, -0.35);
    this.stageRoot.add(effRing);

    const effBar = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.12, 0.22),
      this.stEffStripMat
    );
    effBar.position.set(0, 0.38, 2.75);
    this.stageRoot.add(effBar);

    // Central steel mounting pole
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.75 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.55, 20), poleMat);
    pole.position.set(0, 1.32, -0.35);
    pole.castShadow = true;
    this.stageRoot.add(pole);

    // Servo hub housing at pivot
    const hub = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.48, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.35 })
    );
    hub.position.set(0, 2.08, -0.35);
    hub.castShadow = true;
    this.stageRoot.add(hub);

    // Hinged Solar Panel Pivot (rotates around Z to face East/Left or West/Right)
    this.stPanelPivot = new THREE.Group();
    this.stPanelPivot.position.set(0, 2.22, -0.35);
    this.stageRoot.add(this.stPanelPivot);

    // Aluminum frame backing
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.14, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 })
    );
    frame.position.set(0, 0.12, 0);
    frame.castShadow = true;
    this.stPanelPivot.add(frame);

    // Crystalline photovoltaic cell surface
    this.stPanelTex = this.createSolarPanelTexture();
    const cellSurface = new THREE.Mesh(
      new THREE.PlaneGeometry(3.62, 2.22),
      new THREE.MeshStandardMaterial({
        map: this.stPanelTex,
        roughness: 0.18,
        metalness: 0.65,
      })
    );
    cellSurface.rotation.x = -Math.PI / 2;
    cellSurface.position.set(0, 0.195, 0);
    this.stPanelPivot.add(cellSurface);

    // Two small yellow LDR sensor domes mounted on Left (East) and Right (West) edges
    const ldrBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    this.stLdrLeftMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    });
    this.stLdrRightMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    });

    const addLdrWing = (x: number, domeMat: THREE.MeshStandardMaterial) => {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.5), ldrBaseMat);
      mount.position.set(x, 0.22, 0.2);
      this.stPanelPivot!.add(mount);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      dome.position.set(x, 0.29, 0.2);
      this.stPanelPivot!.add(dome);
    };
    addLdrWing(-2.02, this.stLdrLeftMat);
    addLdrWing(2.02, this.stLdrRightMat);

    // Semi-circular Sky Arc Guide showing sun path (East Left ↔ Zenith ↔ West Right)
    const arcRadius = 4.35;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(arcRadius, 0.04, 10, 64, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42 })
    );
    arc.position.set(0, 1.35, -0.35);
    this.stageRoot.add(arc);

    // Subtle tick markers at East (150°), Zenith (90°), West (30°)
    const tickMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.6 });
    for (const deg of [150, 90, 30]) {
      const rad = THREE.MathUtils.degToRad(deg);
      const tick = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), tickMat);
      tick.position.set(Math.cos(rad) * arcRadius, 1.35 + Math.sin(rad) * arcRadius, -0.35);
      this.stageRoot.add(tick);
    }

    // Draggable 3D Sun Orb + corona halo + PointLight
    this.stSunGroup = new THREE.Group();
    const initRad = THREE.MathUtils.degToRad(this.stSunAngleDeg);
    this.stSunGroup.position.set(
      Math.cos(initRad) * arcRadius,
      1.35 + Math.sin(initRad) * arcRadius,
      -0.35
    );

    this.stSunMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    });
    const sunSphere = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 24), this.stSunMat);
    sunSphere.userData = {
      interactType: 'stage-solar-sun',
      stageDrag: 'solar-sun',
      projectId: 'solar-tracker-bot',
    };
    this.interactiveMeshes.push(sunSphere);
    this.stSunGroup.add(sunSphere);

    // Soft outer corona halo
    const corona = new THREE.Mesh(
      new THREE.SphereGeometry(0.84, 20, 20),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    corona.userData = {
      interactType: 'stage-solar-sun',
      stageDrag: 'solar-sun',
      projectId: 'solar-tracker-bot',
    };
    this.interactiveMeshes.push(corona);
    this.stSunGroup.add(corona);

    this.stSunLight = new THREE.PointLight(0xfde047, 2.6, 14);
    this.stSunGroup.add(this.stSunLight);
    this.stageRoot.add(this.stSunGroup);

    // Front readout display plate on the base
    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 512;
    plateCanvas.height = 160;
    this.stPlateCtx = plateCanvas.getContext('2d');
    this.stPlateTex = new THREE.CanvasTexture(plateCanvas);
    this.stPlateTex.colorSpace = THREE.SRGBColorSpace;
    this.stLastPlateKey = '';

    const plateStand = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.95, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.4 })
    );
    plateStand.position.set(0, 0.85, 2.75);
    plateStand.rotation.x = -0.35;
    this.stageRoot.add(plateStand);

    const plateFace = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.82),
      new THREE.MeshBasicMaterial({ map: this.stPlateTex })
    );
    plateFace.position.set(0, 0.865, 2.84);
    plateFace.rotation.x = -0.35;
    this.stageRoot.add(plateFace);
  }

  // ─── 11. ULTRASONIC RADAR SCANNER DIORAMA ─────────────────────────────────
  private buildRadarScannerStage(): void {
    this.buildBasePlatform(0x071217, 0x10b981);

    // Procedural high-DPI radar deck CanvasTexture (1:1 aspect ratio)
    const cw = 1024;
    const ch = 512;
    const planeW = 8.2;
    const planeH = 4.1;
    const pxPerUnit = cw / planeW;
    const ox = cw / 2;
    const oy = 472;

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#03110d';
      ctx.fillRect(0, 0, cw, ch);

      // Subtle radial phosphor glow
      const grad = ctx.createRadialGradient(ox, oy, 20, ox, oy, this.rdMaxRadius * pxPerUnit);
      grad.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
      grad.addColorStop(0.6, 'rgba(6, 78, 59, 0.14)');
      grad.addColorStop(1, 'rgba(3, 17, 13, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, this.rdMaxRadius * pxPerUnit, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();

      // Concentric range rings: 15cm, 30cm, 45cm, 60cm
      const rings = [15, 30, 45, 60];
      rings.forEach((cm, idx) => {
        const rr = (cm / this.rdMaxCm) * this.rdMaxRadius * pxPerUnit;
        ctx.strokeStyle = idx === rings.length - 1 ? 'rgba(52, 211, 153, 0.85)' : 'rgba(16, 185, 129, 0.42)';
        ctx.lineWidth = idx === rings.length - 1 ? 3.5 : 2;
        ctx.setLineDash(idx === 0 ? [8, 8] : []);
        ctx.beginPath();
        ctx.arc(ox, oy, rr, Math.PI, 0, false);
        ctx.stroke();

        ctx.fillStyle = 'rgba(110, 231, 183, 0.85)';
        ctx.font = 'bold 20px monospace';
        ctx.fillText(`${cm}cm`, ox + 8, oy - rr + 22);
      });
      ctx.setLineDash([]);

      // Degree spokes & tick labels
      const spokeAngles = [15, 45, 75, 90, 105, 135, 165];
      spokeAngles.forEach((deg) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const maxPx = this.rdMaxRadius * pxPerUnit;
        const ex = ox + Math.cos(rad) * maxPx;
        const ey = oy - Math.sin(rad) * maxPx;
        ctx.strokeStyle = deg === 90 ? 'rgba(52, 211, 153, 0.55)' : 'rgba(16, 185, 129, 0.25)';
        ctx.lineWidth = deg === 15 || deg === 165 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        if ([15, 45, 90, 135, 165].includes(deg)) {
          const lx = ox + Math.cos(rad) * (maxPx + 22) - 20;
          const ly = oy - Math.sin(rad) * (maxPx + 22) + 7;
          ctx.fillStyle = '#34d399';
          ctx.font = 'bold 20px monospace';
          ctx.fillText(`${deg}°`, lx, ly);
        }
      });

      // Baseline
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox - this.rdMaxRadius * pxPerUnit, oy);
      ctx.lineTo(ox + this.rdMaxRadius * pxPerUnit, oy);
      ctx.stroke();
    }

    this.rdDeckTex = new THREE.CanvasTexture(canvas);
    this.rdDeckTex.colorSpace = THREE.SRGBColorSpace;
    const zOffset = (oy / ch - 0.5) * planeH;

    const deckPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(planeW, planeH),
      new THREE.MeshBasicMaterial({ map: this.rdDeckTex })
    );
    deckPlane.rotation.x = -Math.PI / 2;
    deckPlane.position.set(0, this.rdDeckY + 0.01, this.rdOriginZ - zOffset);
    this.stageRoot.add(deckPlane);

    // Outer raised glowing rim arc
    const rimArc = new THREE.Mesh(
      new THREE.RingGeometry(this.rdMaxRadius, this.rdMaxRadius + 0.08, 64, 1, 0, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    rimArc.rotation.x = -Math.PI / 2;
    rimArc.position.set(0, this.rdDeckY + 0.025, this.rdOriginZ);
    this.stageRoot.add(rimArc);

    // Turret Pedestal
    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.42, 24), pedestalMat);
    pedestal.position.set(0, this.rdDeckY + 0.21, this.rdOriginZ);
    pedestal.castShadow = true;
    this.stageRoot.add(pedestal);

    // Status LED on pedestal base
    this.rdStatusLedMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });
    const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), this.rdStatusLedMat);
    statusLed.position.set(0, this.rdDeckY + 0.36, this.rdOriginZ + 0.42);
    this.stageRoot.add(statusLed);

    // Rotating Servo Horn Pivot
    this.rdTurretPivot = new THREE.Group();
    this.rdTurretPivot.position.set(0, this.rdDeckY + 0.42, this.rdOriginZ);
    this.stageRoot.add(this.rdTurretPivot);

    // Servo hub & mounting bracket
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.22, 18),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
    );
    hub.position.y = 0.11;
    hub.castShadow = true;
    this.rdTurretPivot.add(hub);

    const horn = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
    );
    horn.position.y = 0.24;
    this.rdTurretPivot.add(horn);

    // Miniature HC-SR04 Ultrasonic Module (blue PCB + twin silver transducers)
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.48, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.25 })
    );
    pcb.position.set(0, 0.54, -0.02);
    pcb.castShadow = true;
    this.rdTurretPivot.add(pcb);

    const eyeGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 20);
    eyeGeo.rotateX(Math.PI / 2);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 });
    const meshMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.5 });
    for (const ex of [-0.27, 0.27]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.54, -0.17);
      eye.castShadow = true;
      this.rdTurretPivot.add(eye);

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16).rotateX(Math.PI / 2), meshMat);
      core.position.set(ex, 0.54, -0.30);
      this.rdTurretPivot.add(core);
    }

    // Translucent Radar Sweep Wedge / Cone attached to turret pivot (points along -Z)
    const coneHalfRad = THREE.MathUtils.degToRad(this.rdBeamHalfAngleDeg);
    const coneGeo = new THREE.BufferGeometry();
    const segs = 10;
    const verts: number[] = [];
    for (let i = 0; i < segs; i++) {
      const a0 = -coneHalfRad + (i / segs) * (coneHalfRad * 2);
      const a1 = -coneHalfRad + ((i + 1) / segs) * (coneHalfRad * 2);
      verts.push(0, 0, 0);
      verts.push(Math.sin(a0) * this.rdMaxRadius, 0, -Math.cos(a0) * this.rdMaxRadius);
      verts.push(Math.sin(a1) * this.rdMaxRadius, 0, -Math.cos(a1) * this.rdMaxRadius);
    }
    coneGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    coneGeo.computeVertexNormals();

    this.rdSweepConeMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sweepCone = new THREE.Mesh(coneGeo, this.rdSweepConeMat);
    sweepCone.position.y = -0.36; // just above the radar deck plane
    this.rdTurretPivot.add(sweepCone);

    // Crisp center sweep laser line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -0.34, 0),
      new THREE.Vector3(0, -0.34, -this.rdMaxRadius),
    ]);
    this.rdSweepEdgeMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.92,
    });
    this.rdTurretPivot.add(new THREE.Line(lineGeo, this.rdSweepEdgeMat));

    // 3 Draggable 3D Target Blocks inside the semicircular scan zone
    const initialTargets = [
      { angleDeg: 45, cm: 38, color: 0x38bdf8 },
      { angleDeg: 95, cm: 24, color: 0xf97316 },
      { angleDeg: 140, cm: 46, color: 0xa855f7 },
    ];
    const cmToUnits = this.rdMaxRadius / this.rdMaxCm;

    initialTargets.forEach((cfg, i) => {
      const r = cfg.cm * cmToUnits;
      const rad = THREE.MathUtils.degToRad(cfg.angleDeg);
      const tx = Math.cos(rad) * r;
      const tz = this.rdOriginZ - Math.sin(rad) * r;

      const tGroup = new THREE.Group();
      tGroup.position.set(tx, this.rdDeckY, tz);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.72, 0.46),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.55 })
      );
      body.position.y = 0.36;
      body.castShadow = true;
      tGroup.add(body);

      const rimMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 0.95,
        roughness: 0.25,
      });
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.08, 0.50), rimMat);
      topCap.position.y = 0.73;
      tGroup.add(topCap);

      const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 24), rimMat);
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.position.y = 0.02;
      tGroup.add(baseRing);

      tGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData = {
            interactType: 'stage-radar-target',
            stageDrag: 'radar-target',
            targetIndex: i,
            projectId: 'ultrasonic-radar-scanner',
          };
          this.interactiveMeshes.push(child);
        }
      });

      this.stageRoot.add(tGroup);
      this.rdTargets.push({ group: tGroup, rimMat, angleDeg: cfg.angleDeg, radius: r });
    });

    // Pool of persistent fading 3D blip spheres on the radar deck surface
    const blipGeo = new THREE.SphereGeometry(0.11, 14, 14);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(blipGeo, mat);
      m.position.set(0, this.rdDeckY + 0.08, this.rdOriginZ);
      m.visible = false;
      this.stageRoot.add(m);
      this.rdBlipMeshes.push({ mesh: m, mat, age: this.rdBlipLifetime, active: false });
    }
  }

  public update(
    components: CircuitComponent[],
    latestStates: Record<string, CircuitComponent['state']>,
    pinStates: Record<ArduinoPinId, PinElectricalState>,
    isRunning: boolean,
    dt: number,
    elapsed: number
  ): StageTelemetry {
    const getState = (id: string) => latestStates[id] ?? components.find((c) => c.id === id)?.state ?? {};

    if (this.homeStage) {
      return { projectId: this.activeProjectId, ...this.homeStage.update({ state: getState, isRunning, dt, elapsed }) };
    }

    switch (this.activeProjectId) {
      case 'smart-traffic-light': {
        const r = isRunning ? (getState('led_red').brightness ?? (pinStates.D11.digitalValue ? 1 : 0)) : 0;
        const y = isRunning ? (getState('led_yel').brightness ?? (pinStates.D10.digitalValue ? 1 : 0)) : 0;
        const g = isRunning ? (getState('led_grn').brightness ?? (pinStates.D9.digitalValue ? 1 : 0)) : 0;
        if (this.tlRedMat) this.tlRedMat.emissiveIntensity = 0.1 + r * 2.5;
        if (this.tlYelMat) this.tlYelMat.emissiveIntensity = 0.1 + y * 2.5;
        if (this.tlGrnMat) this.tlGrnMat.emissiveIntensity = 0.1 + g * 2.5;
        if (this.tlLightRed) this.tlLightRed.intensity = r * 2.2;
        if (this.tlLightGrn) this.tlLightGrn.intensity = g * 2.2;
        const phase = r > 0.5 ? 'RED · STOP' : y > 0.5 ? 'YELLOW · WAIT' : g > 0.5 ? 'GREEN · GO' : 'IDLE';
        return { projectId: this.activeProjectId, primaryLabel: 'Signal', primaryValue: phase, secondaryLabel: 'Pins', secondaryValue: 'D9 / D10 / D11' };
      }

      case 'ultrasonic-parking-radar': {
        const distCm = getState('us1').distanceCm ?? 45;
        const warn = isRunning ? (getState('led_warn').brightness ?? 0) : 0;
        if (this.prCarGroup) {
          const targetZ = -1.7 + ((Math.max(2, Math.min(200, distCm)) - 2) / 198) * 4.4;
          this.prCarGroup.position.z = THREE.MathUtils.lerp(this.prCarGroup.position.z, targetZ, Math.min(1, dt * 10));
        }
        if (this.prBeaconMat) this.prBeaconMat.emissiveIntensity = 0.1 + warn * 2.8;
        const arcColor = distCm < 25 ? 0xef4444 : distCm < 60 ? 0xf59e0b : 0x22c55e;
        this.prArcMats.forEach((m, idx) => {
          m.color.setHex(arcColor);
          m.opacity = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 6 - idx * 1.1));
        });
        return { projectId: this.activeProjectId, primaryLabel: 'Distance', primaryValue: `${Math.round(distCm)} cm`, secondaryLabel: 'Alert', secondaryValue: distCm < 25 ? 'CRITICAL!' : distCm < 60 ? 'NEAR' : 'SAFE' };
      }

      case 'automated-barrier-gate': {
        const distCm = getState('us_gate').distanceCm ?? 45;
        const angle = isRunning ? (getState('servo_gate').servoAngle ?? (pinStates.D9.activeServoAngle ?? 0)) : 0;
        const led = isRunning ? (getState('led_gate').brightness ?? (pinStates.D11.digitalValue ? 1 : 0)) : 0;
        this.bgCurrentAngle = THREE.MathUtils.lerp(this.bgCurrentAngle, angle, Math.min(1, dt * 8));
        if (this.bgArmPivot) {
          this.bgArmPivot.rotation.z = -THREE.MathUtils.degToRad(this.bgCurrentAngle);
        }
        if (this.bgCarGroup) {
          const targetZ = 0.8 + ((Math.max(2, Math.min(120, distCm)) - 2) / 118) * 3.0;
          this.bgCarGroup.position.z = THREE.MathUtils.lerp(this.bgCarGroup.position.z, targetZ, Math.min(1, dt * 10));
        }
        if (this.bgLedMat) {
          this.bgLedMat.color.setHex(led > 0.4 ? 0x22c55e : 0xef4444);
          this.bgLedMat.emissive.setHex(led > 0.4 ? 0x22c55e : 0xef4444);
          this.bgLedMat.emissiveIntensity = 0.5 + led * 2.0;
        }
        return { projectId: this.activeProjectId, primaryLabel: 'Gate', primaryValue: angle > 45 ? 'OPEN (90°)' : 'CLOSED (0°)', secondaryLabel: 'Car Dist', secondaryValue: `${Math.round(distCm)} cm` };
      }

      case 'potentiometer-dimmer-fan': {
        const pot = getState('pot1').potValue ?? 512;
        const angle = isRunning ? (getState('servo_dial').servoAngle ?? Math.round((pot / 1023) * 180)) : 0;
        const rgb = getState('rgb1').rgb ?? { r: 0.2, g: 0.8, b: 1 };
        if (this.dgNeedlePivot) {
          const rad = THREE.MathUtils.degToRad(90 - angle);
          this.dgNeedlePivot.rotation.z = THREE.MathUtils.lerp(this.dgNeedlePivot.rotation.z, rad, Math.min(1, dt * 10));
        }
        if (this.dgKnobPivot) {
          this.dgKnobPivot.rotation.y = THREE.MathUtils.degToRad(135 - (pot / 1023) * 270);
        }
        if (this.dgDomeMat && this.dgDomeLight) {
          const c = new THREE.Color(isRunning ? rgb.r : 0.1, isRunning ? rgb.g : 0.2, isRunning ? rgb.b : 0.25);
          this.dgDomeMat.emissive.copy(c);
          this.dgDomeMat.emissiveIntensity = isRunning ? 1.8 : 0.2;
          this.dgDomeLight.color.copy(c);
          this.dgDomeLight.intensity = isRunning ? 2.0 : 0.2;
        }
        return { projectId: this.activeProjectId, primaryLabel: 'Knob A0', primaryValue: `${pot} / 1023`, secondaryLabel: 'Gauge', secondaryValue: `${Math.round(angle)}°` };
      }

      case 'mini-arduino-piano': {
        const btnIds = ['btn_c', 'btn_e', 'btn_g'];
        btnIds.forEach((id, idx) => {
          const pressed = Boolean(getState(id).pressed);
          const k = this.pianoKeys[idx];
          if (k) {
            const targetY = pressed ? k.baseY - 0.14 : k.baseY;
            k.mesh.position.y = THREE.MathUtils.lerp(k.mesh.position.y, targetY, Math.min(1, dt * 18));
          }
        });
        const freq = isRunning ? (getState('buz_piano').buzzerFreq ?? (pinStates.D8.activeToneFreq ?? 0)) : 0;
        if (this.pianoSpeakerMat) {
          this.pianoSpeakerMat.emissiveIntensity = freq > 0 ? 1.5 + Math.sin(elapsed * 24) * 0.5 : 0.15;
        }
        if (this.pianoLedMat) {
          this.pianoLedMat.emissiveIntensity = freq > 0 ? 2.2 : 0.12;
        }
        return { projectId: this.activeProjectId, primaryLabel: 'Tone', primaryValue: freq > 0 ? `${freq} Hz` : 'Silent', secondaryLabel: 'Keys', secondaryValue: 'Tap 3D Keys!' };
      }

      case 'smart-weather-station': {
        const temp = getState('dht_wx').temperature ?? 24;
        const hum = getState('dht_wx').humidity ?? 55;
        if (this.wxAnemometer) {
          this.wxAnemometer.rotation.y += (isRunning ? 2.8 + (hum / 100) * 3.5 : 0.5) * dt;
        }
        if (this.wxThermoBar && this.wxThermoMat) {
          const norm = Math.max(0.1, Math.min(1, temp / 50));
          this.wxThermoBar.scale.y = norm * 2.2;
          this.wxThermoBar.position.y = 0.4 + (norm * 2.2) / 2;
          const col = temp > 32 ? 0xef4444 : temp < 15 ? 0x38bdf8 : 0xf97316;
          this.wxThermoMat.color.setHex(col);
          this.wxThermoMat.emissive.setHex(col);
        }
        if (this.wxOrbMat) {
          const col = hum > 75 ? 0x38bdf8 : 0xfbbf24;
          this.wxOrbMat.color.setHex(col);
          this.wxOrbMat.emissive.setHex(col);
        }
        if (this.wxScreenCtx && this.wxScreenTex && (temp !== this.wxLastTemp || hum !== this.wxLastHum)) {
          this.wxLastTemp = temp;
          this.wxLastHum = hum;
          const ctx = this.wxScreenCtx;
          ctx.fillStyle = '#040b18';
          ctx.fillRect(0, 0, 512, 256);
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 4;
          ctx.strokeRect(8, 8, 496, 240);
          ctx.fillStyle = '#67e8f9';
          ctx.font = 'bold 28px monospace';
          ctx.fillText('SMART WEATHER HUB', 28, 52);
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 64px monospace';
          ctx.fillText(`${temp}°C`, 32, 145);
          ctx.fillStyle = '#38bdf8';
          ctx.fillText(`${hum}%`, 290, 145);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '22px monospace';
          ctx.fillText(hum > 75 ? 'CONDITION: HUMID / RAIN' : temp > 30 ? 'CONDITION: WARM SUN' : 'CONDITION: CLEAR', 28, 212);
          this.wxScreenTex.needsUpdate = true;
        }
        return { projectId: this.activeProjectId, primaryLabel: 'Temp', primaryValue: `${temp}°C`, secondaryLabel: 'Humidity', secondaryValue: `${hum}%` };
      }

      case 'auto-street-light': {
        const light = getState('ldr_st').lightLevel ?? 512;
        const led = isRunning ? (getState('led_st').brightness ?? (pinStates.D9.digitalValue ? 1 : 0)) : 0;
        if (this.slSunGroup && this.slSunMat) {
          const targetY = 1.2 + (light / 1023) * 3.2;
          this.slSunGroup.position.y = THREE.MathUtils.lerp(this.slSunGroup.position.y, targetY, Math.min(1, dt * 10));
          this.slSunMat.emissiveIntensity = 0.25 + (light / 1023) * 1.7;
        }
        if (this.slLampMat && this.slLampLight && this.slGroundPoolMat) {
          this.slLampMat.emissiveIntensity = 0.1 + led * 2.8;
          this.slLampLight.intensity = led * 3.5;
          this.slGroundPoolMat.opacity = led * 0.38;
        }
        return { projectId: this.activeProjectId, primaryLabel: 'Sun Light', primaryValue: `${light} / 1023`, secondaryLabel: 'Lamp', secondaryValue: led > 0.3 ? 'ON (NIGHT)' : 'OFF (DAY)' };
      }

      case 'digital-7seg-counter': {
        const seg = getState('seg_cnt').segments;
        const vals = seg ? [seg.a, seg.b, seg.c, seg.d, seg.e, seg.f, seg.g] : [1, 1, 1, 1, 1, 1, 0];
        this.segMeshes.forEach((m, i) => {
          const on = isRunning && (vals[i] ?? 0) > 0.2;
          m.color.setHex(on ? 0xf43f5e : 0x3b0d14);
          m.emissiveIntensity = on ? 2.4 : 0.05;
        });
        const pressed = Boolean(getState('btn_cnt').pressed);
        if (this.cntButtonMesh) {
          const ty = pressed ? this.cntButtonBaseY - 0.14 : this.cntButtonBaseY;
          this.cntButtonMesh.position.y = THREE.MathUtils.lerp(this.cntButtonMesh.position.y, ty, Math.min(1, dt * 18));
        }
        return { projectId: this.activeProjectId, primaryLabel: 'Display', primaryValue: isRunning ? 'LIVE' : 'IDLE', secondaryLabel: 'Action', secondaryValue: 'Tap 3D Button' };
      }

      case 'solar-tracker-bot': {
        const leftLight = Math.max(0, Math.min(1023, Math.round(getState('ldr_left').lightLevel ?? 650)));
        const rightLight = Math.max(0, Math.min(1023, Math.round(getState('ldr_right').lightLevel ?? 420)));
        const servoAngle = Math.max(
          0,
          Math.min(
            180,
            Math.round(
              isRunning
                ? (getState('servo_solar').servoAngle ?? pinStates.D9.activeServoAngle ?? 90)
                : (getState('servo_solar').servoAngle ?? 90)
            )
          )
        );

        // Keep sun orb position synced along the sky arc (15° West/Right ↔ 165° East/Left)
        const sunAngleDeg = this.stSunAngleDeg;
        const arcRadius = 4.35;
        if (this.stSunGroup) {
          const sunRad = THREE.MathUtils.degToRad(sunAngleDeg);
          const targetX = Math.cos(sunRad) * arcRadius;
          const targetY = 1.35 + Math.sin(sunRad) * arcRadius;
          this.stSunGroup.position.x = THREE.MathUtils.lerp(this.stSunGroup.position.x, targetX, Math.min(1, dt * 12));
          this.stSunGroup.position.y = THREE.MathUtils.lerp(this.stSunGroup.position.y, targetY, Math.min(1, dt * 12));
        }

        // Smoothly tilt solar panel toward servoAngle (165° tilts left/East +Z, 15° tilts right/West -Z)
        if (this.stPanelPivot) {
          const tiltDeg = ((servoAngle - 90) / 75) * 48; // mapped cleanly to ±48° visual tilt
          const targetRotZ = THREE.MathUtils.degToRad(tiltDeg);
          this.stPanelPivot.rotation.z = THREE.MathUtils.lerp(this.stPanelPivot.rotation.z, targetRotZ, Math.min(1, dt * 10));
        }

        // Update LDR dome glow to reflect live illumination
        if (this.stLdrLeftMat) {
          this.stLdrLeftMat.emissiveIntensity = 0.2 + (leftLight / 1023) * 1.6;
        }
        if (this.stLdrRightMat) {
          this.stLdrRightMat.emissiveIntensity = 0.2 + (rightLight / 1023) * 1.6;
        }

        // Alignment efficiency & simulated power output
        const alignment = Math.max(0, 1 - Math.abs(sunAngleDeg - servoAngle) / 70);
        const efficiencyPct = Math.round(alignment * 100);
        const watts = Number((alignment * 12.0).toFixed(1));
        const volts = Number((alignment * 5.2).toFixed(2));

        // Shift efficiency strip color: Red/Amber (misaligned) → Emerald/Cyan (aligned)
        if (this.stEffStripMat) {
          const stripColor =
            efficiencyPct >= 82
              ? 0x10b981 // emerald
              : efficiencyPct >= 52
                ? 0xf59e0b // amber
                : 0xef4444; // red
          this.stEffStripMat.color.setHex(stripColor);
          this.stEffStripMat.emissive.setHex(stripColor);
          this.stEffStripMat.emissiveIntensity = 0.65 + alignment * 1.5;
        }

        // Update pedestal readout CanvasTexture when values change
        const plateKey = `${sunAngleDeg}|${servoAngle}|${efficiencyPct}|${watts}`;
        if (this.stPlateCtx && this.stPlateTex && plateKey !== this.stLastPlateKey) {
          this.stLastPlateKey = plateKey;
          const ctx = this.stPlateCtx;
          ctx.fillStyle = '#04121a';
          ctx.fillRect(0, 0, 512, 160);
          ctx.strokeStyle = efficiencyPct >= 82 ? '#10b981' : efficiencyPct >= 52 ? '#f59e0b' : '#ef4444';
          ctx.lineWidth = 5;
          ctx.strokeRect(8, 8, 496, 144);

          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 20px monospace';
          ctx.fillText(`SUN ${sunAngleDeg}°   PANEL ${servoAngle}°`, 28, 46);

          ctx.fillStyle = efficiencyPct >= 82 ? '#34d399' : efficiencyPct >= 52 ? '#fbbf24' : '#f87171';
          ctx.font = 'bold 42px monospace';
          ctx.fillText(`${watts.toFixed(1)}W  ${volts.toFixed(1)}V`, 28, 102);

          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 26px monospace';
          ctx.fillText(`EFF ${efficiencyPct}%`, 340, 102);

          // Mini progress bar
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(28, 120, 456, 18);
          ctx.fillStyle = efficiencyPct >= 82 ? '#10b981' : efficiencyPct >= 52 ? '#f59e0b' : '#ef4444';
          ctx.fillRect(28, 120, Math.round(4.56 * efficiencyPct), 18);

          this.stPlateTex.needsUpdate = true;
        }

        return {
          projectId: this.activeProjectId,
          primaryLabel: 'Output',
          primaryValue: `${watts.toFixed(1)}W · ${volts.toFixed(1)}V`,
          secondaryLabel: 'Efficiency',
          secondaryValue: `${efficiencyPct}% (${servoAngle}°)`,
          solarTracker: {
            sunAngle: sunAngleDeg,
            panelAngle: servoAngle,
            efficiency: efficiencyPct,
            watts,
            volts,
            leftLight,
            rightLight,
          },
        };
      }

      case 'ultrasonic-radar-scanner': {
        const rawServo = isRunning
          ? (getState('servo_radar').servoAngle ?? pinStates.D9.activeServoAngle ?? this.rdTurretAngleDeg)
          : (getState('servo_radar').servoAngle ?? 90);
        const targetAngle = Math.max(15, Math.min(165, rawServo));
        this.rdTurretAngleDeg = THREE.MathUtils.lerp(this.rdTurretAngleDeg, targetAngle, Math.min(1, dt * 14));

        if (this.rdTurretPivot) {
          this.rdTurretPivot.rotation.y = THREE.MathUtils.degToRad(this.rdTurretAngleDeg) - Math.PI / 2;
        }

        const liveDistCm = this.getRadarDistanceCm(this.rdTurretAngleDeg);
        const hasTarget = liveDistCm <= this.rdMaxCm;
        const isAlert = hasTarget && liveDistCm < 25;

        // Sweep cone & status LED color feedback
        const coneHex = isAlert ? 0xef4444 : hasTarget ? 0xf59e0b : 0x10b981;
        const edgeHex = isAlert ? 0xf87171 : hasTarget ? 0xfbbf24 : 0x34d399;
        if (this.rdSweepConeMat) {
          this.rdSweepConeMat.color.setHex(coneHex);
          this.rdSweepConeMat.opacity = isAlert ? 0.36 + 0.14 * Math.sin(elapsed * 18) : hasTarget ? 0.30 : 0.22;
        }
        if (this.rdSweepEdgeMat) {
          this.rdSweepEdgeMat.color.setHex(edgeHex);
        }
        if (this.rdStatusLedMat) {
          const ledOn = isRunning ? (isAlert ? 1.8 : 0.9) : 0.25;
          this.rdStatusLedMat.color.setHex(isAlert ? 0xef4444 : 0x22c55e);
          this.rdStatusLedMat.emissive.setHex(isAlert ? 0xef4444 : 0x22c55e);
          this.rdStatusLedMat.emissiveIntensity = ledOn;
        }

        // Age existing 3D blips & HUD blip map
        for (const b of this.rdBlipMeshes) {
          if (!b.active) continue;
          b.age += dt;
          if (b.age >= this.rdBlipLifetime) {
            b.active = false;
            b.mesh.visible = false;
            b.mat.opacity = 0;
          } else {
            const fade = 1 - b.age / this.rdBlipLifetime;
            b.mat.opacity = fade * 0.92;
            const s = 0.8 + (1 - fade) * 0.55;
            b.mesh.scale.set(s, s, s);
          }
        }
        for (const [bucket, blip] of this.rdBlipData.entries()) {
          blip.age += dt;
          if (blip.age >= this.rdBlipLifetime) {
            this.rdBlipData.delete(bucket);
          }
        }

        // Spawn/refresh blip when beam hits a target inside range
        const bucket = Math.round(this.rdTurretAngleDeg / 4) * 4;
        if (isRunning && hasTarget && bucket !== this.rdLastSampleBucket) {
          this.rdLastSampleBucket = bucket;
          const r = (liveDistCm / this.rdMaxCm) * this.rdMaxRadius;
          const rad = THREE.MathUtils.degToRad(this.rdTurretAngleDeg);
          const bx = Math.cos(rad) * r;
          const bz = this.rdOriginZ - Math.sin(rad) * r;

          const slot = this.rdBlipMeshes.find((m) => !m.active) ?? this.rdBlipMeshes.reduce((oldest, curr) => (curr.age > oldest.age ? curr : oldest));
          slot.active = true;
          slot.age = 0;
          slot.mesh.visible = true;
          slot.mesh.position.set(bx, this.rdDeckY + 0.09, bz);
          slot.mat.color.setHex(isAlert ? 0xef4444 : 0x34d399);
          slot.mat.opacity = 1;
          slot.mesh.scale.set(1, 1, 1);

          this.rdBlipData.set(bucket, {
            angleDeg: Math.round(this.rdTurretAngleDeg),
            distanceCm: liveDistCm,
            age: 0,
            alert: isAlert,
          });
        } else if (!hasTarget) {
          this.rdLastSampleBucket = -999;
        }

        // Highlight target rims softly when illuminated by sweep cone
        const cmPerUnit = this.rdMaxCm / this.rdMaxRadius;
        for (const t of this.rdTargets) {
          const hit = Math.abs(t.angleDeg - this.rdTurretAngleDeg) <= this.rdBeamHalfAngleDeg;
          t.rimMat.emissiveIntensity = hit ? 2.1 : 0.75;
        }

        const status: 'CLEAR' | 'LOCKED' | 'ALERT' = isAlert ? 'ALERT' : hasTarget ? 'LOCKED' : 'CLEAR';
        const displayDist = hasTarget ? `${liveDistCm} cm` : 'CLEAR';

        return {
          projectId: this.activeProjectId,
          primaryLabel: 'Angle / Echo',
          primaryValue: `${Math.round(this.rdTurretAngleDeg)}° · ${displayDist}`,
          secondaryLabel: 'Status',
          secondaryValue: status === 'ALERT' ? 'PROXIMITY ALERT' : status,
          radarScanner: {
            angleDeg: Math.round(this.rdTurretAngleDeg),
            distanceCm: liveDistCm,
            status,
            blips: Array.from(this.rdBlipData.values()),
            targets: this.rdTargets.map((t) => ({
              angleDeg: Math.round(t.angleDeg),
              distanceCm: Math.max(4, Math.min(70, Math.round(t.radius * cmPerUnit - 2.2))),
            })),
          },
        };
      }

      case 'reaction-time-game': {
        const waitBright = Math.max(0, Math.min(1, getState('led_wait').brightness ?? 0));
        const goBright = Math.max(0, Math.min(1, getState('led_go').brightness ?? 0));
        const pressed = Boolean(getState('btn_react').pressed);

        // Sync beacon glass domes & point lights to actual circuit LED brightness
        if (this.rgWaitMat) {
          const waitActive = waitBright > 0.1 || this.rgPhase === 'WAIT' || this.rgPhase === 'FOUL';
          this.rgWaitMat.emissiveIntensity = waitActive
            ? 2.2 + 0.45 * Math.sin(elapsed * 12)
            : 0.1;
          this.rgWaitMat.color.setHex(waitActive ? 0xf87171 : 0x7f1d1d);
        }
        if (this.rgWaitLight) {
          this.rgWaitLight.intensity = waitBright > 0.1 || this.rgPhase === 'WAIT' ? 2.8 : 0;
        }
        if (this.rgGoMat) {
          const goActive = goBright > 0.1 || this.rgPhase === 'GO';
          this.rgGoMat.emissiveIntensity = goActive ? 2.8 : 0.1;
          this.rgGoMat.color.setHex(goActive ? 0x34d399 : 0x064e3b);
        }
        if (this.rgGoLight) {
          this.rgGoLight.intensity = goBright > 0.1 || this.rgPhase === 'GO' ? 3.5 : 0;
        }

        // Springy tactile dome press animation
        const targetY = pressed ? this.rgButtonBaseY - 0.2 : this.rgButtonBaseY;
        this.rgButtonCurrentY = THREE.MathUtils.lerp(this.rgButtonCurrentY, targetY, Math.min(1, dt * 28));
        if (this.rgButtonDome) {
          this.rgButtonDome.position.y = this.rgButtonCurrentY;
        }
        if (this.rgButtonMat) {
          if (this.rgPhase === 'GO') {
            this.rgButtonMat.color.setHex(0x10b981);
            this.rgButtonMat.emissive.setHex(0x34d399);
            this.rgButtonMat.emissiveIntensity = 1.35 + 0.35 * Math.sin(elapsed * 14);
          } else if (this.rgPhase === 'WAIT') {
            this.rgButtonMat.color.setHex(0xbe123c);
            this.rgButtonMat.emissive.setHex(0xf43f5e);
            this.rgButtonMat.emissiveIntensity = 0.55;
          } else if (this.rgPhase === 'FOUL') {
            this.rgButtonMat.color.setHex(0xef4444);
            this.rgButtonMat.emissive.setHex(0xf87171);
            this.rgButtonMat.emissiveIntensity = 1.2;
          } else if (this.rgPhase === 'RESULT' && this.rgIsNewBest) {
            this.rgButtonMat.color.setHex(0x06b6d4);
            this.rgButtonMat.emissive.setHex(0x22d3ee);
            this.rgButtonMat.emissiveIntensity = 1.2;
          } else {
            this.rgButtonMat.color.setHex(0x06b6d4);
            this.rgButtonMat.emissive.setHex(0x0891b2);
            this.rgButtonMat.emissiveIntensity = pressed ? 1.1 : 0.55;
          }
        }

        // Ambient reflex pulse ring + side neon accent strips
        this.rgPulseFlash = Math.max(0, this.rgPulseFlash - dt * 2.2);
        const accentHex =
          this.rgPhase === 'GO'
            ? 0x10b981
            : this.rgPhase === 'WAIT' || this.rgPhase === 'FOUL'
              ? 0xf43f5e
              : this.rgPhase === 'RESULT' && this.rgIsNewBest
                ? 0x22d3ee
                : 0x06b6d4;
        if (this.rgFloorRingMat) {
          this.rgFloorRingMat.color.setHex(accentHex);
          this.rgFloorRingMat.opacity = 0.24 + this.rgPulseFlash * 0.55 + (this.rgPhase === 'GO' ? 0.22 * Math.sin(elapsed * 14) : 0);
        }
        if (this.rgSideAccentMat) {
          this.rgSideAccentMat.color.setHex(accentHex);
          this.rgSideAccentMat.emissive.setHex(accentHex);
          this.rgSideAccentMat.emissiveIntensity = 0.7 + this.rgPulseFlash * 1.4;
        }

        // Update digital scoreboard canvas texture only when state changes
        this.drawReactionScreen(this.rgPhase, this.rgLastMs, this.rgBestMs, this.rgIsNewBest);

        const tierLabel = this.getReactionTierLabel(this.rgLastMs);
        return {
          projectId: this.activeProjectId,
          primaryLabel: 'Reaction',
          primaryValue: this.rgLastMs !== null ? `${this.rgLastMs} ms` : this.rgPhase,
          secondaryLabel: 'Best',
          secondaryValue: this.rgBestMs !== null ? `${this.rgBestMs} ms` : '-- ms',
          reactionGame: {
            phase: this.rgPhase,
            lastMs: this.rgLastMs,
            bestMs: this.rgBestMs,
            isNewBest: this.rgIsNewBest,
            tierLabel,
          },
        };
      }

      default:
        return { projectId: this.activeProjectId, primaryLabel: 'Stage', primaryValue: 'Ready', secondaryLabel: 'Mode', secondaryValue: '3D' };
    }
  }

  public dispose(): void {
    this.clearStage();
  }
}
