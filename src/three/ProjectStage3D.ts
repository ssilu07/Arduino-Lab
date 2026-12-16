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
 */

import * as THREE from 'three';
import { ArduinoPinId, CircuitComponent, PinElectricalState } from '../types/circuit';

export interface StageTelemetry {
  projectId: string;
  primaryLabel: string;
  primaryValue: string;
  secondaryLabel: string;
  secondaryValue: string;
}

export class ProjectStage3D {
  public readonly group = new THREE.Group();
  public readonly interactiveMeshes: THREE.Object3D[] = [];

  private activeProjectId: string = '';
  private stageRoot = new THREE.Group();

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

  constructor() {
    this.group.name = 'project-stage-3d';
    this.group.visible = false;
    this.group.add(this.stageRoot);
  }

  public setProject(projectId: string): void {
    if (this.activeProjectId === projectId && this.stageRoot.children.length > 0) return;
    this.activeProjectId = projectId;
    this.clearStage();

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
      default:
        this.buildTrafficLightStage();
        break;
    }
  }

  private clearStage(): void {
    this.interactiveMeshes.length = 0;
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

    this.stageRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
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

  public update(
    components: CircuitComponent[],
    latestStates: Record<string, CircuitComponent['state']>,
    pinStates: Record<ArduinoPinId, PinElectricalState>,
    isRunning: boolean,
    dt: number,
    elapsed: number
  ): StageTelemetry {
    const getState = (id: string) => latestStates[id] ?? components.find((c) => c.id === id)?.state ?? {};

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

      default:
        return { projectId: this.activeProjectId, primaryLabel: 'Stage', primaryValue: 'Ready', secondaryLabel: 'Mode', secondaryValue: '3D' };
    }
  }

  public dispose(): void {
    this.clearStage();
  }
}
