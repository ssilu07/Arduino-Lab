/**
 * ThreeWorkbench.ts
 * Main Three.js 3D Workbench & Scene Architect for ArduinoLab 3D.
 * - Sleek dark-slate cyber-workbench with soft studio lighting & grid mat
 * - Touch-friendly OrbitControls (1-finger orbit, 2-finger pinch zoom, 2-finger pan)
 * - Raycaster interaction:
 *   * Tap Pin A -> Tap Pin B to spawn curved Bezier jumper wires
 *   * Tap Wire to select/highlight or delete
 *   * Tap Push Button / Slide Switch to depress/toggle with audio click
 *   * Drag Potentiometer Knob to rotate 0..1023
 *   * Drag HC-SR04 Obstacle Cube closer/farther (2..200 cm)
 *   * Hover/tap glowing pin ring + floating pin label callback
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArduinoPinId, CircuitComponent, JumperWire, PinElectricalState, PinRef, Vec3 } from '../types/circuit';
import { getBreadboardStripHint, getConnectedNet } from '../engine/CircuitGraph';
import { ArduinoBoardRig, createArduinoBoardMesh, PIN_HIT_LAYER, PinAnchor } from './ArduinoBoardMesh';
import { BreadboardRig, createBreadboardMesh } from './BreadboardMesh';
import { Component3DRig, createComponent3D } from './Components3D';
import { TANK_EMPTY_CM } from '../engine/waterTank';
import { ProjectStage3D, ReactionPhase, StageTelemetry } from './ProjectStage3D';
import { RoverArena3D, RoverTelemetry } from './RoverArena3D';
import { WireManager } from './WireManager';

export type CameraPreset = 'iso' | 'top' | 'focus';

export interface WorkbenchCallbacks {
  onPinTap: (pinRef: PinRef, label: string) => void;
  onWireTap: (wireId: string) => void;
  onComponentTap: (componentId: string) => void;
  onComponentMove: (componentId: string, position: Vec3, snappedToBreadboard: boolean) => void;
  onButtonPressChange: (componentId: string, pressed: boolean) => void;
  onSwitchToggle: (componentId: string) => void;
  onPotentiometerChange: (componentId: string, value: number) => void;
  onObstacleDistanceChange: (componentId: string, distanceCm: number) => void;
  onLightLevelChange: (componentId: string, lightLevel: number) => void;
  onBoardResetTap: () => void;
  onHoverPinChange: (info: { label: string; hint?: string; x: number; y: number } | null) => void;
}

/** Distance sensor moved by dragging in each 3D scene. */
const STAGE_DISTANCE_SENSOR: Record<string, string | undefined> = {
  'automated-barrier-gate': 'us_gate',
  'water-tank-alarm': 'us_tank',
};

export class ThreeWorkbench {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private keyLight: THREE.DirectionalLight;
  private controls: OrbitControls;
  private callbacks: WorkbenchCallbacks;

  private arduinoRig: ArduinoBoardRig;
  private breadboardRig: BreadboardRig;
  private wireManager: WireManager;
  private roverArena: RoverArena3D;
  private projectStage: ProjectStage3D;
  private componentRigs = new Map<string, Component3DRig>();

  private roverArenaMode = false;
  private stageMode = false;
  private stageProjectId = 'smart-traffic-light';
  private stageTelemetry: StageTelemetry = {
    projectId: 'smart-traffic-light',
    primaryLabel: 'Stage',
    primaryValue: 'Ready',
    secondaryLabel: 'Mode',
    secondaryValue: '3D',
  };
  private currentComponents: CircuitComponent[] = [];
  private currentPinStates: Record<ArduinoPinId, PinElectricalState> | null = null;
  private stageDraggingType: 'car' | 'sun' | 'solar-sun' | 'knob' | 'radar-target' | null = null;
  private draggingRadarTargetIdx: number | null = null;
  private stageDragStartX = 0;
  private stageDragStartVal = 0;
  private stageActiveButtonId: string | null = null;
  private roverWheelSpeeds = { left: 0, right: 0 };
  private draggingArenaObstacleIdx: number | null = null;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private scratchVecA = new THREE.Vector3();
  private scratchShake = new THREE.Vector3();
  private lastHoverKey: string | null = null;
  private lastHoverX = -999;
  private lastHoverY = -999;

  // Glowing hover, pending-wire & breadboard snap rings
  private hoverRing: THREE.Mesh;
  private pendingPinRing: THREE.Mesh;
  private breadboardSnapRing: THREE.Group;
  private pendingStartPin: PinRef | null = null;

  // Virtual Multimeter 3D probes (Red + and Black -)
  private probeMode = false;
  private redProbePin: PinRef | null = null;
  private blackProbePin: PinRef | null = null;
  private redProbeRig: { group: THREE.Group; ring: THREE.Mesh };
  private blackProbeRig: { group: THREE.Group; ring: THREE.Mesh };

  // Live simulation data fed from App
  private currentWires: JumperWire[] = [];
  private currentGhostWires: JumperWire[] = [];
  private latestStates: Record<string, CircuitComponent['state']> = {};
  private activeWireIds = new Set<string>();
  private pin13Brightness = 0;
  private isRunning = false;
  private txFlashUntil = 0;
  private labelsVisible = true;

  // Smart camera transition & desktop drawer auto-offset
  private drawerOpen = false;
  private appliedDrawerOffsetX = 0;
  private appliedDrawerZoom = 0;
  private cameraTransition: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    elapsed: number;
    duration: number;
  } | null = null;

  // Pointer interaction state
  private pointerDownPos = new THREE.Vector2();
  private activeButtonId: string | null = null;
  private draggingPotId: string | null = null;
  private draggingPotStartX = 0;
  private draggingPotStartVal = 512;
  private draggingObstacleId: string | null = null;
  private draggingLightOrbId: string | null = null;
  private draggingLightStartY = 0;
  private draggingLightStartVal = 512;
  private draggingComponentId: string | null = null;
  private isDraggingComponent = false;
  private dragOffset = new THREE.Vector3();
  private activePointerId: number | null = null;
  private activePointers = new Set<number>();
  private wasMultiTouch = false;
  private wireDragActive = false;
  private wireDownPin: { pinRef: PinRef; pinLabel: string } | null = null;

  private animFrameId = 0;
  private clock = new THREE.Clock();
  private resizeObserver: ResizeObserver;
  private disposed = false;
  private envTexture: THREE.Texture | null = null;

  // Game-feel trauma screen shake & short-circuit spark/smoke particles
  private trauma = 0;
  private shakeTime = 0;
  private particles: {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
    isSmoke: boolean;
  }[] = [];
  private particleGroup = new THREE.Group();
  private sparkGeo = new THREE.SphereGeometry(0.055, 6, 6);
  private smokeGeo = new THREE.SphereGeometry(0.14, 8, 8);

  // Game-style 3D Tutorial Spotlight & Dotted Guide
  private tutorialGroup = new THREE.Group();
  private tutorialRingA!: THREE.Mesh;
  private tutorialRingB!: THREE.Mesh;
  private tutorialCompRing!: THREE.Mesh;
  private tutorialDottedLine: THREE.Line | null = null;
  private tutorialBead!: THREE.Mesh;
  private tutorialArcCurve: THREE.CubicBezierCurve3 | null = null;
  private tutorialMode: 'none' | 'focus-pin' | 'wire-demo' | 'drag-demo' = 'none';
  private tutorialTargetCompId: string | null = null;

  // Breadboard X-Ray Mode & Electrical Net Highlighting
  private xrayMode = false;
  private activeNetPinRef: PinRef | null = null;

  // Code <-> 3D Hardware Sync Highlight Beacons (pooled for 60 FPS zero-alloc)
  private codeHighlightGroup = new THREE.Group();
  private codePinRingGeo = new THREE.RingGeometry(0.16, 0.27, 28);
  private codePinRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private codeCompRingGeo = new THREE.RingGeometry(0.68, 0.9, 36);
  private codeCompRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private codePinRingPool: THREE.Mesh[] = [];
  private codeCompRingPool: THREE.Mesh[] = [];
  private codeHighlightedPins: ArduinoPinId[] = [];
  private codeHighlightedCompIds: string[] = [];

  constructor(container: HTMLElement, callbacks: WorkbenchCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // 1. Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020617);
    this.scene.fog = new THREE.FogExp2(0x020617, 0.022);

    // 2. Camera (dynamically adapted for 9:16 portrait mobile & desktop)
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / height;
    const isPortrait = aspect < 0.9;
    const initBoost = isPortrait ? Math.min(20, (0.9 - aspect) * 42) : 0;
    const mobileInitZ = width < 768 ? 1.6 : 0.3;
    this.camera = new THREE.PerspectiveCamera(isPortrait ? 48 : 42, aspect, 0.1, 120);
    this.camera.position.set(0, 13.5 + initBoost, 13.5 + initBoost + (isPortrait ? 2.2 : 0));

    // 3. Renderer (Mobile-optimized 60 FPS)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    const maxInitDpr = width < 768 ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxInitDpr));
    this.raycaster.layers.enable(PIN_HIT_LAYER);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);
    Object.assign(window, { renderer: this.renderer, scene: this.scene });

    // Studio IBL environment so metallic gold pins, USB port, and PCB gleam crisply
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.envTexture;
      this.scene.environmentIntensity = 0.55;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Fallback gracefully if PMREM is unavailable
    }

    // 4. Touch-Friendly OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.target.set(0, 0.3, mobileInitZ);
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.addEventListener('start', this.onControlsStart);

    // 5. Studio Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.85);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    this.keyLight.position.set(8, 16, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 40;
    this.keyLight.shadow.camera.left = -14;
    this.keyLight.shadow.camera.right = 14;
    this.keyLight.shadow.camera.top = 14;
    this.keyLight.shadow.camera.bottom = -14;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 0.72);
    rimLight.position.set(-10, 8, -9);
    this.scene.add(rimLight);

    const goldFill = new THREE.DirectionalLight(0xfef3c7, 0.55);
    goldFill.position.set(7, 7, -8);
    this.scene.add(goldFill);

    // 6. Dark-Slate Cyber Workbench Mat + Subtle Grid
    const matMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({
        color: 0x0b1120,
        roughness: 0.85,
        metalness: 0.12,
      })
    );
    matMesh.rotation.x = -Math.PI / 2;
    matMesh.receiveShadow = true;
    this.scene.add(matMesh);

    const grid = new THREE.GridHelper(32, 32, 0x0e7490, 0x1e293b);
    grid.position.y = 0.005;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.55;
    this.scene.add(grid);

    // 7. Arduino Uno R3 (left side of workbench)
    this.arduinoRig = createArduinoBoardMesh();
    this.arduinoRig.group.position.set(-4.7, 0, 1.4);
    this.scene.add(this.arduinoRig.group);

    // 8. Half-Size Breadboard (right side of workbench)
    this.breadboardRig = createBreadboardMesh();
    this.breadboardRig.group.position.set(4.1, 0, 1.4);
    this.scene.add(this.breadboardRig.group);

    // 9. Jumper Wire Manager
    this.wireManager = new WireManager();
    this.scene.add(this.wireManager.group);

    // 9b. 3D Autonomous Rover Arena (hidden until Arena Mode is enabled)
    this.roverArena = new RoverArena3D();
    this.scene.add(this.roverArena.group);

    // 9c. 3D Project Visual Stage Dioramas (hidden until Stage Mode is enabled)
    this.projectStage = new ProjectStage3D();
    this.scene.add(this.projectStage.group);

    // 10. Glowing Magnetic Pin Snap & Pending-Wire Rings
    const ringGeo = new THREE.RingGeometry(0.14, 0.24, 24);
    this.hoverRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);
    this.scene.add(this.particleGroup);

    this.pendingPinRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.22, 24),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
    );
    this.pendingPinRing.rotation.x = -Math.PI / 2;
    this.pendingPinRing.visible = false;
    this.scene.add(this.pendingPinRing);

    // Virtual Multimeter 3D Probes (Red + and Black -)
    this.redProbeRig = this.createProbeRig(true);
    this.redProbeRig.group.visible = false;
    this.scene.add(this.redProbeRig.group);

    this.blackProbeRig = this.createProbeRig(false);
    this.blackProbeRig.group.visible = false;
    this.scene.add(this.blackProbeRig.group);

    // Subtle glowing cyan snap ring underneath component when dragged over breadboard
    this.breadboardSnapRing = new THREE.Group();
    const snapOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.72, 32),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    snapOuter.rotation.x = -Math.PI / 2;
    this.breadboardSnapRing.add(snapOuter);

    const snapInner = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 32),
      new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    snapInner.rotation.x = -Math.PI / 2;
    this.breadboardSnapRing.add(snapInner);
    this.breadboardSnapRing.visible = false;
    this.scene.add(this.breadboardSnapRing);

    // Game-style 3D Tutorial Spotlight & Dotted Guide
    this.tutorialGroup.visible = false;
    const tutRingGeo = new THREE.RingGeometry(0.18, 0.28, 28);
    const tutRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.tutorialRingA = new THREE.Mesh(tutRingGeo, tutRingMat);
    this.tutorialRingA.rotation.x = -Math.PI / 2;
    this.tutorialGroup.add(this.tutorialRingA);

    this.tutorialRingB = new THREE.Mesh(tutRingGeo, tutRingMat.clone());
    this.tutorialRingB.rotation.x = -Math.PI / 2;
    this.tutorialGroup.add(this.tutorialRingB);

    this.tutorialCompRing = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.92, 36),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.tutorialCompRing.rotation.x = -Math.PI / 2;
    this.tutorialGroup.add(this.tutorialCompRing);

    this.tutorialBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    this.tutorialBead.visible = false;
    this.tutorialGroup.add(this.tutorialBead);
    this.scene.add(this.tutorialGroup);

    // Code <-> 3D Hardware Sync Highlight Beacons
    this.codeHighlightGroup.name = 'CodeSyncBeacons';
    this.codeHighlightGroup.visible = false;
    for (let i = 0; i < 6; i++) {
      const pRing = new THREE.Mesh(this.codePinRingGeo, this.codePinRingMat);
      pRing.rotation.x = -Math.PI / 2;
      pRing.visible = false;
      this.codeHighlightGroup.add(pRing);
      this.codePinRingPool.push(pRing);

      const cRing = new THREE.Mesh(this.codeCompRingGeo, this.codeCompRingMat);
      cRing.rotation.x = -Math.PI / 2;
      cRing.visible = false;
      this.codeHighlightGroup.add(cRing);
      this.codeCompRingPool.push(cRing);
    }
    this.scene.add(this.codeHighlightGroup);

    // 11. Event listeners
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.animate();
  }

  private onVisibilityChange = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      if (this.animFrameId) {
        cancelAnimationFrame(this.animFrameId);
        this.animFrameId = 0;
      }
    } else if (!this.animFrameId) {
      this.clock.getDelta();
      this.animate();
    }
  };

  private emitHoverPin(info: { label: string; hint?: string; x: number; y: number } | null): void {
    if (!info) {
      if (this.lastHoverKey === null) return;
      this.lastHoverKey = null;
      this.lastHoverX = -999;
      this.lastHoverY = -999;
      this.callbacks.onHoverPinChange(null);
      return;
    }
    const key = `${info.label}|${info.hint ?? ''}`;
    const moved = Math.abs(info.x - this.lastHoverX) > 4 || Math.abs(info.y - this.lastHoverY) > 4;
    if (key === this.lastHoverKey && !moved) return;
    this.lastHoverKey = key;
    this.lastHoverX = info.x;
    this.lastHoverY = info.y;
    this.callbacks.onHoverPinChange(info);
  }

  private onControlsStart = (): void => {
    this.cameraTransition = null;
  };

  private getDesktopDrawerOffsetX(): number {
    return this.drawerOpen && this.container.clientWidth >= 768 ? 4.6 : 0;
  }

  private getDesktopDrawerZoom(): number {
    return this.drawerOpen && this.container.clientWidth >= 768 ? 3.6 : 0;
  }

  private startCameraTransition(endPos: THREE.Vector3, endTarget: THREE.Vector3, duration = 0.45): void {
    this.cameraTransition = {
      startPos: this.camera.position.clone(),
      endPos: endPos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: endTarget.clone(),
      elapsed: 0,
      duration,
    };
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.9 ? 48 : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.syncDrawerOffset(false);
  }

  private syncDrawerOffset(immediate = false): void {
    const desiredX = this.getDesktopDrawerOffsetX();
    const desiredZoom = this.getDesktopDrawerZoom();
    const deltaX = desiredX - this.appliedDrawerOffsetX;
    const deltaZoom = desiredZoom - this.appliedDrawerZoom;
    if (Math.abs(deltaX) < 0.001 && Math.abs(deltaZoom) < 0.001) return;
    this.appliedDrawerOffsetX = desiredX;
    this.appliedDrawerZoom = desiredZoom;

    if (immediate) {
      this.camera.position.x += deltaX;
      this.camera.position.y += deltaZoom;
      this.camera.position.z += deltaZoom;
      this.controls.target.x += deltaX;
      this.controls.update();
      return;
    }

    if (this.cameraTransition) {
      this.cameraTransition.endPos.x += deltaX;
      this.cameraTransition.endPos.y += deltaZoom;
      this.cameraTransition.endPos.z += deltaZoom;
      this.cameraTransition.endTarget.x += deltaX;
    } else {
      const nextPos = this.camera.position.clone();
      const nextTarget = this.controls.target.clone();
      nextPos.x += deltaX;
      nextPos.y += deltaZoom;
      nextPos.z += deltaZoom;
      nextTarget.x += deltaX;
      this.startCameraTransition(nextPos, nextTarget, 0.45);
    }
  }

  public setDrawerOpen(open: boolean, immediate = false): void {
    this.drawerOpen = open;
    this.syncDrawerOffset(immediate);
  }

  public setLabelsVisible(visible: boolean): void {
    this.labelsVisible = visible;
  }

  public setXrayMode(enabled: boolean): void {
    this.xrayMode = enabled;
    const effective = enabled && !this.stageMode && !this.roverArenaMode;
    this.breadboardRig.setXrayMode(effective);
    if (!effective) {
      this.clearXrayNetHighlight();
    } else if (this.pendingStartPin) {
      this.applyXrayNetHighlight(this.pendingStartPin);
    }
  }

  private clearXrayNetHighlight(): void {
    if (this.activeNetPinRef === null) return;
    this.activeNetPinRef = null;
    this.breadboardRig.highlightStrip(null);
    this.wireManager.setNetHighlightWires(new Set());
  }

  private applyXrayNetHighlight(pinRef: PinRef | null): void {
    if (!this.xrayMode || this.stageMode || this.roverArenaMode || !pinRef) {
      this.clearXrayNetHighlight();
      return;
    }
    if (this.activeNetPinRef === pinRef) return;
    this.activeNetPinRef = pinRef;
    const net = getConnectedNet(pinRef, this.currentWires);
    this.breadboardRig.highlightStrips(net.stripIds, 0x22d3ee);
    this.wireManager.setNetHighlightWires(net.wireIds);
  }

  public setCodeHighlightPins(pins: ArduinoPinId[], connectedComponentIds: string[]): void {
    this.codeHighlightedPins = pins;
    this.codeHighlightedCompIds = connectedComponentIds;
    this.refreshCodeHighlights();
  }

  private refreshCodeHighlights(): void {
    for (const r of this.codePinRingPool) r.visible = false;
    for (const r of this.codeCompRingPool) r.visible = false;

    const showWorkbench = !this.stageMode && !this.roverArenaMode;
    if (
      !showWorkbench ||
      (this.codeHighlightedPins.length === 0 && this.codeHighlightedCompIds.length === 0)
    ) {
      this.codeHighlightGroup.visible = false;
      return;
    }

    this.scene.updateMatrixWorld(true);
    let anyVisible = false;

    this.codeHighlightedPins.forEach((pin, idx) => {
      const pos = this.resolvePinWorldPos(`arduino:${pin}`);
      if (!pos) return;
      while (idx >= this.codePinRingPool.length) {
        const ring = new THREE.Mesh(this.codePinRingGeo, this.codePinRingMat);
        ring.rotation.x = -Math.PI / 2;
        this.codeHighlightGroup.add(ring);
        this.codePinRingPool.push(ring);
      }
      const ring = this.codePinRingPool[idx];
      ring.position.set(pos.x, pos.y + 0.1, pos.z);
      ring.visible = true;
      anyVisible = true;
    });

    this.codeHighlightedCompIds.forEach((compId, idx) => {
      const rig = this.componentRigs.get(compId);
      if (!rig) return;
      while (idx >= this.codeCompRingPool.length) {
        const ring = new THREE.Mesh(this.codeCompRingGeo, this.codeCompRingMat);
        ring.rotation.x = -Math.PI / 2;
        this.codeHighlightGroup.add(ring);
        this.codeCompRingPool.push(ring);
      }
      const ring = this.codeCompRingPool[idx];
      ring.position.set(rig.group.position.x, rig.group.position.y + 0.08, rig.group.position.z);
      ring.visible = true;
      anyVisible = true;
    });

    this.codeHighlightGroup.visible = anyVisible;
  }

  /**
   * Toggle Performance Mode for budget Android devices:
   * - lowPower=true: DPR 1.0 + shadows disabled
   * - lowPower=false: DPR up to 2.0 + soft shadows enabled
   */
  public setPerformanceMode(lowPower: boolean): void {
    const maxDpr = window.innerWidth < 768 ? 1.5 : 2.0;
    const dpr = lowPower ? 1.0 : Math.min(window.devicePixelRatio || 1, maxDpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !lowPower;
    this.keyLight.castShadow = !lowPower;
    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
  }

  public setRoverArenaMode(enabled: boolean): void {
    this.roverArenaMode = enabled;
    if (enabled) {
      this.stageMode = false;
      this.projectStage.group.visible = false;
    }
    this.roverArena.group.visible = enabled;
    const showWorkbench = !enabled && !this.stageMode;
    this.arduinoRig.group.visible = showWorkbench;
    this.breadboardRig.group.visible = showWorkbench;
    this.wireManager.group.visible = showWorkbench;
    for (const rig of this.componentRigs.values()) {
      rig.group.visible = showWorkbench;
    }

    if (enabled) {
      this.hoverRing.visible = false;
      this.pendingPinRing.visible = false;
      this.breadboardSnapRing.visible = false;
      this.redProbeRig.group.visible = false;
      this.blackProbeRig.group.visible = false;
      this.breadboardRig.setXrayMode(false);
      this.clearXrayNetHighlight();
      this.codeHighlightGroup.visible = false;
      this.roverArena.resetRover();
      const offsetX = this.getDesktopDrawerOffsetX();
      const isPortrait = this.camera.aspect < 0.9;
      const arenaBoost = isPortrait ? Math.min(14, (0.9 - this.camera.aspect) * 32) : 0;
      this.appliedDrawerOffsetX = offsetX;
      this.startCameraTransition(
        new THREE.Vector3(offsetX, 15.0 + arenaBoost, 15.5 + arenaBoost),
        new THREE.Vector3(offsetX, 0.3, isPortrait ? 0.6 : -0.4),
        0.5
      );
    } else if (!this.stageMode) {
      this.breadboardRig.setXrayMode(this.xrayMode);
      this.refreshCodeHighlights();
      this.refreshProbePositions();
      this.setCameraPreset('iso');
    }
  }

  public setStageMode(enabled: boolean, projectId?: string): void {
    this.stageMode = enabled;
    if (projectId) {
      this.stageProjectId = projectId;
    }
    if (enabled) {
      this.roverArenaMode = false;
      this.roverArena.group.visible = false;
      this.projectStage.setProject(this.stageProjectId);
    }
    this.projectStage.group.visible = enabled;
    const showWorkbench = !enabled && !this.roverArenaMode;
    this.arduinoRig.group.visible = showWorkbench;
    this.breadboardRig.group.visible = showWorkbench;
    this.wireManager.group.visible = showWorkbench;
    for (const rig of this.componentRigs.values()) {
      rig.group.visible = showWorkbench;
    }

    if (enabled) {
      this.hoverRing.visible = false;
      this.pendingPinRing.visible = false;
      this.breadboardSnapRing.visible = false;
      this.redProbeRig.group.visible = false;
      this.blackProbeRig.group.visible = false;
      this.breadboardRig.setXrayMode(false);
      this.clearXrayNetHighlight();
      this.codeHighlightGroup.visible = false;
      const offsetX = this.getDesktopDrawerOffsetX();
      const isPortrait = this.camera.aspect < 0.9;
      const stageBoost = isPortrait ? Math.min(11, (0.9 - this.camera.aspect) * 26) : 0;
      this.appliedDrawerOffsetX = offsetX;
      this.startCameraTransition(
        new THREE.Vector3(offsetX, 9.5 + stageBoost, 12.2 + stageBoost),
        new THREE.Vector3(offsetX, 1.4, 0.2),
        0.45
      );
    } else if (!this.roverArenaMode) {
      this.breadboardRig.setXrayMode(this.xrayMode);
      this.refreshCodeHighlights();
      this.refreshProbePositions();
      this.setCameraPreset('iso');
    }
  }

  public getStageTelemetry(): StageTelemetry {
    return this.stageTelemetry;
  }

  public setReactionGameState(state: {
    phase: ReactionPhase;
    lastMs: number | null;
    bestMs: number | null;
    isNewBest: boolean;
  }): void {
    this.projectStage.setReactionGameState(state);
  }

  public getRadarUltrasonicCm(): number {
    const servoAngle =
      this.latestStates['servo_radar']?.servoAngle ??
      this.currentPinStates?.D9?.activeServoAngle ??
      90;
    return this.projectStage.getRadarDistanceCm(servoAngle);
  }

  public setSolarSunAngle(angleDeg: number): void {
    const clamped = Math.max(15, Math.min(165, Math.round(angleDeg)));
    this.projectStage.setSolarSunAngle(clamped);
    const leftLight = Math.max(
      0,
      Math.min(1023, Math.round(180 + 820 * Math.max(0, Math.cos(((clamped - 140) * Math.PI) / 180))))
    );
    const rightLight = Math.max(
      0,
      Math.min(1023, Math.round(180 + 820 * Math.max(0, Math.cos(((clamped - 40) * Math.PI) / 180))))
    );
    this.callbacks.onLightLevelChange('ldr_left', leftLight);
    this.callbacks.onLightLevelChange('ldr_right', rightLight);
  }

  public updatePinStates(pinStates: Record<ArduinoPinId, PinElectricalState>): void {
    this.currentPinStates = pinStates;
  }

  public resetRoverArena(): void {
    this.roverArena.resetRover();
  }

  public setRoverWheelSpeeds(left: number, right: number): void {
    this.roverWheelSpeeds.left = left;
    this.roverWheelSpeeds.right = right;
  }

  public getRoverUltrasonicCm(): number {
    return this.roverArena.getDistanceCm();
  }

  public getRoverTelemetry(): RoverTelemetry {
    return this.roverArena.getTelemetry();
  }

  public setCameraPreset(preset: CameraPreset, selectedComponentId?: string | null): void {
    const offsetX = this.getDesktopDrawerOffsetX();
    const zoom = this.getDesktopDrawerZoom();
    const isMobilePortrait = this.camera.aspect < 0.9;
    const portraitBoost = isMobilePortrait ? Math.min(20, (0.9 - this.camera.aspect) * 42) : 0;
    const mobileTargetZ = isMobilePortrait && this.drawerOpen ? 2.4 : 0.4;
    this.appliedDrawerOffsetX = offsetX;
    this.appliedDrawerZoom = zoom;

    if (preset === 'iso') {
      this.startCameraTransition(
        new THREE.Vector3(offsetX, 13.5 + zoom + portraitBoost, 13.5 + zoom + portraitBoost + (isMobilePortrait ? 2.2 : 0)),
        new THREE.Vector3(offsetX, 0.3, mobileTargetZ),
        0.45
      );
      return;
    }

    if (preset === 'top') {
      // Directly overhead looking straight down at Arduino + Breadboard (tiny +Z avoids OrbitControls pole lock)
      this.startCameraTransition(
        new THREE.Vector3(offsetX, 18.0 + zoom * 1.4 + portraitBoost * 1.35, mobileTargetZ + 0.12),
        new THREE.Vector3(offsetX, 0.0, mobileTargetZ),
        0.45
      );
      return;
    }

    // 'focus': Zoom smoothly onto selected component, or Arduino Uno if none selected
    const rig = selectedComponentId ? this.componentRigs.get(selectedComponentId) : undefined;
    const base = rig ? rig.group.position : this.arduinoRig.group.position;
    const focusOffsetX = offsetX * 0.45;
    this.appliedDrawerOffsetX = focusOffsetX;
    this.appliedDrawerZoom = 0;
    this.startCameraTransition(
      new THREE.Vector3(base.x + focusOffsetX, base.y + 5.0, base.z + 5.6),
      new THREE.Vector3(base.x + focusOffsetX, base.y + 0.35, base.z),
      0.45
    );
  }

  public resetCamera(): void {
    this.setCameraPreset('iso');
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
  }

  public triggerShortCircuitEffect(componentId?: string): void {
    this.addTrauma(0.65);
    const origin = new THREE.Vector3(-4.7, 0.7, 1.4);
    if (componentId) {
      const rig = this.componentRigs.get(componentId);
      if (rig) {
        origin.copy(rig.group.position).add(new THREE.Vector3(0, 0.65, 0));
      }
    }

    // Spawn 16 bright sparks + 8 rising smoke puffs
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfbbf24 : 0x38bdf8,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(origin);
      this.particleGroup.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 3.4;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 2.2 + Math.random() * 2.8, Math.sin(angle) * speed),
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        isSmoke: false,
      });
    }

    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.72,
      });
      const mesh = new THREE.Mesh(this.smokeGeo, mat);
      mesh.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.1, (Math.random() - 0.5) * 0.25));
      this.particleGroup.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.55, 1.1 + Math.random() * 0.9, (Math.random() - 0.5) * 0.55),
        life: 0,
        maxLife: 0.9 + Math.random() * 0.5,
        isSmoke: true,
      });
    }
  }

  private findNearestPinInScreenSpace(
    clientX: number,
    clientY: number,
    maxPx: number
  ): { pinRef: PinRef; pinLabel: string; worldPos: THREE.Vector3 } | null {
    // The circuit is hidden in these views, so its pins must not catch taps.
    if (this.stageMode || this.roverArenaMode) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    let bestDistSq = maxPx * maxPx;
    let best: { pinRef: PinRef; pinLabel: string; worldPos: THREE.Vector3 } | null = null;
    const proj = new THREE.Vector3();

    const checkAnchors = (anchors: Map<string, PinAnchor>, prefixLabel?: string) => {
      for (const anchor of anchors.values()) {
        const wp = new THREE.Vector3();
        anchor.mesh.getWorldPosition(wp);
        proj.copy(wp).project(this.camera);
        if (proj.z > 1 || proj.z < -1) continue;
        const sx = rect.left + ((proj.x + 1) * 0.5) * rect.width;
        const sy = rect.top + ((-proj.y + 1) * 0.5) * rect.height;
        const dSq = (sx - clientX) ** 2 + (sy - clientY) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          const label = (anchor.mesh.userData.pinLabel as string) || (prefixLabel ? `${prefixLabel} ${anchor.label}` : anchor.label);
          best = { pinRef: anchor.pinRef as PinRef, pinLabel: label, worldPos: wp };
        }
      }
    };

    checkAnchors(this.arduinoRig.pinAnchors, 'Arduino');
    checkAnchors(this.breadboardRig.pinAnchors);
    for (const rig of this.componentRigs.values()) {
      checkAnchors(rig.pinAnchors);
    }
    return best;
  }

  public setPendingPin(pinRef: PinRef | null): void {
    this.pendingStartPin = pinRef;
    // Lock 1-finger board rotation while wiring Pin A -> Pin B so tapping Pin B never spins the board
    this.controls.enableRotate = !pinRef;
    if (!pinRef) {
      this.pendingPinRing.visible = false;
      this.wireManager.updatePreview(null, null);
      this.clearXrayNetHighlight();
      return;
    }
    const pos = this.resolvePinWorldPos(pinRef);
    if (pos) {
      this.pendingPinRing.position.set(pos.x, pos.y + 0.08, pos.z);
      this.pendingPinRing.visible = true;
    }
    if (this.xrayMode) {
      this.applyXrayNetHighlight(pinRef);
    }
  }

  public setTutorialGuide(guide: {
    mode: 'none' | 'focus-pin' | 'wire-demo' | 'drag-demo';
    pinA?: PinRef;
    pinB?: PinRef;
    componentId?: string;
  }): void {
    this.tutorialMode = guide.mode;
    this.tutorialTargetCompId = guide.componentId ?? null;

    if (this.tutorialDottedLine) {
      this.tutorialGroup.remove(this.tutorialDottedLine);
      this.tutorialDottedLine.geometry.dispose();
      (this.tutorialDottedLine.material as THREE.Material).dispose();
      this.tutorialDottedLine = null;
    }
    this.tutorialArcCurve = null;

    if (guide.mode === 'none') {
      this.tutorialGroup.visible = false;
      this.tutorialRingA.visible = false;
      this.tutorialRingB.visible = false;
      this.tutorialCompRing.visible = false;
      this.tutorialBead.visible = false;
      return;
    }

    this.scene.updateMatrixWorld(true);
    this.tutorialGroup.visible = true;
    this.tutorialRingA.visible = false;
    this.tutorialRingB.visible = false;
    this.tutorialCompRing.visible = false;
    this.tutorialBead.visible = false;

    if (guide.mode === 'wire-demo' && guide.pinA && guide.pinB) {
      const posA = this.resolvePinWorldPos(guide.pinA);
      const posB = this.resolvePinWorldPos(guide.pinB);
      if (posA && posB) {
        this.tutorialRingA.position.set(posA.x, posA.y + 0.09, posA.z);
        this.tutorialRingA.visible = true;
        this.tutorialRingB.position.set(posB.x, posB.y + 0.09, posB.z);
        this.tutorialRingB.visible = true;

        const dist = posA.distanceTo(posB);
        const archH = Math.min(3.2, Math.max(1.2, dist * 0.4));
        const p1 = posA.clone().lerp(posB, 0.25);
        p1.y = Math.max(posA.y, posB.y) + archH;
        const p2 = posA.clone().lerp(posB, 0.75);
        p2.y = Math.max(posA.y, posB.y) + archH;

        this.tutorialArcCurve = new THREE.CubicBezierCurve3(posA, p1, p2, posB);
        const pts = this.tutorialArcCurve.getPoints(42);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineDashedMaterial({
          color: 0xfbbf24,
          dashSize: 0.22,
          gapSize: 0.14,
          transparent: true,
          opacity: 0.95,
        });
        this.tutorialDottedLine = new THREE.Line(geo, mat);
        this.tutorialDottedLine.computeLineDistances();
        this.tutorialGroup.add(this.tutorialDottedLine);
        this.tutorialBead.visible = true;
      }
      return;
    }

    if (guide.mode === 'focus-pin' && guide.pinA) {
      const posA = this.resolvePinWorldPos(guide.pinA);
      if (posA) {
        this.tutorialRingA.position.set(posA.x, posA.y + 0.09, posA.z);
        this.tutorialRingA.visible = true;
      }
    }

    if (guide.mode === 'drag-demo') {
      if (guide.componentId) {
        const rig = this.componentRigs.get(guide.componentId);
        if (rig) {
          this.tutorialCompRing.position.set(rig.group.position.x, 0.08, rig.group.position.z);
          this.tutorialCompRing.visible = true;
        }
      } else {
        // Highlight Arduino board center
        this.tutorialCompRing.position.set(-4.7, 0.24, 1.4);
        this.tutorialCompRing.visible = true;
      }
    }
  }

  private createProbeRig(isRed: boolean): { group: THREE.Group; ring: THREE.Mesh } {
    const group = new THREE.Group();

    // Glowing contact ring at pin base
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.13, 0.23, 28),
      new THREE.MeshBasicMaterial({
        color: isRed ? 0xff3b3b : 0xe2e8f0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    // Tilted metallic probe assembly so Red & Black probes never collide on adjacent pins
    const body = new THREE.Group();
    body.rotation.z = isRed ? -0.32 : 0.32;
    body.rotation.x = 0.22;

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.16,
    });
    const handleMat = new THREE.MeshStandardMaterial({
      color: isRed ? 0xdc2626 : 0x1e293b,
      emissive: isRed ? 0x7f1d1d : 0x0f172a,
      emissiveIntensity: isRed ? 0.35 : 0.2,
      roughness: 0.42,
      metalness: 0.18,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: isRed ? 0xfca5a5 : 0x94a3b8,
      metalness: 0.6,
      roughness: 0.3,
    });

    // Tapered stainless-steel needle tip (touches pin at y=0)
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.01, 0.62, 14), metalMat);
    tip.position.y = 0.31;
    tip.castShadow = true;
    body.add(tip);

    // Finger guard collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.115, 0.09, 16), handleMat);
    collar.position.y = 0.66;
    collar.castShadow = true;
    body.add(collar);

    // Metallic polarity accent band
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.07, 16), accentMat);
    band.position.y = 0.76;
    body.add(band);

    // Insulated ergonomic probe handle
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 1.28, 16), handleMat);
    handle.position.y = 1.42;
    handle.castShadow = true;
    body.add(handle);

    // Strain-relief boot at top
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 0.26, 12), handleMat);
    boot.position.y = 2.18;
    body.add(boot);

    // Short flexible test lead tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.28, 0),
      new THREE.Vector3(isRed ? 0.22 : -0.22, 2.65, -0.18),
      new THREE.Vector3(isRed ? 0.55 : -0.55, 2.82, -0.45),
    ]);
    const tail = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 12, 0.026, 8, false),
      new THREE.MeshStandardMaterial({
        color: isRed ? 0xef4444 : 0x0f172a,
        roughness: 0.6,
        metalness: 0.1,
      })
    );
    body.add(tail);

    group.add(body);
    return { group, ring };
  }

  public setProbeMode(active: boolean): void {
    this.probeMode = active;
    this.updateHoverRingColor();
  }

  public setProbes(redPin: PinRef | null, blackPin: PinRef | null): void {
    this.redProbePin = redPin;
    this.blackProbePin = blackPin;
    this.refreshProbePositions();
    this.updateHoverRingColor();
  }

  private updateHoverRingColor(): void {
    const mat = this.hoverRing.material as THREE.MeshBasicMaterial;
    if (!this.probeMode) {
      mat.color.setHex(0x38bdf8);
    } else if (!this.redProbePin || (this.redProbePin && this.blackProbePin)) {
      mat.color.setHex(0xf43f5e);
    } else {
      mat.color.setHex(0xe2e8f0);
    }
  }

  private refreshProbePositions(): void {
    if (this.redProbePin) {
      const pos = this.resolvePinWorldPos(this.redProbePin);
      if (pos) {
        this.redProbeRig.group.position.copy(pos);
        this.redProbeRig.group.visible = true;
      } else {
        this.redProbeRig.group.visible = false;
      }
    } else {
      this.redProbeRig.group.visible = false;
    }

    if (this.blackProbePin) {
      const pos = this.resolvePinWorldPos(this.blackProbePin);
      if (pos) {
        this.blackProbeRig.group.position.copy(pos);
        this.blackProbeRig.group.visible = true;
      } else {
        this.blackProbeRig.group.visible = false;
      }
    } else {
      this.blackProbeRig.group.visible = false;
    }
  }

  public setSelectedWire(wireId: string | null): void {
    this.wireManager.setSelectedWire(wireId);
  }

  public flashTxLed(): void {
    this.txFlashUntil = performance.now() + 120;
  }

  public triggerLedBurnEffect(componentId: string): void {
    const rig = this.componentRigs.get(componentId);
    rig?.triggerBurnEffect?.();
  }

  public updateSimulationVisuals(
    componentStates: Record<string, CircuitComponent['state']>,
    activeWireIds: Set<string>,
    pin13Brightness: number,
    isRunning: boolean
  ): void {
    this.latestStates = componentStates;
    this.activeWireIds = activeWireIds;
    this.pin13Brightness = pin13Brightness;
    this.isRunning = isRunning;
  }

  /** Sync 3D component meshes and wires when React state changes */
  public syncCircuit(components: CircuitComponent[], wires: JumperWire[]): void {
    this.currentComponents = components;
    this.currentWires = wires;
    const incomingIds = new Set(components.map((c) => c.id));

    // Remove deleted components
    for (const [id, rig] of this.componentRigs.entries()) {
      if (!incomingIds.has(id)) {
        this.scene.remove(rig.group);
        rig.dispose();
        this.componentRigs.delete(id);
      }
    }

    // Add new components & update positions
    for (const comp of components) {
      let rig = this.componentRigs.get(comp.id);
      if (!rig) {
        rig = createComponent3D(comp);
        rig.group.visible = !this.roverArenaMode;
        this.scene.add(rig.group);
        this.componentRigs.set(comp.id, rig);
      } else {
        if (!(this.isDraggingComponent && this.draggingComponentId === comp.id)) {
          rig.group.position.set(comp.position.x, comp.position.y, comp.position.z);
        }
        rig.group.rotation.y = comp.rotationY ?? 0;
      }
      // The solver sends live values every 50 ms. Saved ones would make motors, LEDs and displays flicker.
      this.latestStates[comp.id] ??= comp.state;
    }

    // Ensure matrices are updated so pin world positions are exact
    this.scene.updateMatrixWorld(true);
    this.wireManager.syncWires(wires, (ref) => this.resolvePinWorldPos(ref));
    this.wireManager.syncGhostWires(this.currentGhostWires, (ref) => this.resolvePinWorldPos(ref));
    this.refreshProbePositions();
    this.refreshCodeHighlights();
    if (this.xrayMode && this.activeNetPinRef) {
      const ref = this.activeNetPinRef;
      this.activeNetPinRef = null;
      this.applyXrayNetHighlight(ref);
    }
  }

  /** Sync translucent 3D ghost wires for Challenge Mode guided wiring */
  public syncGhostWires(ghostWires: JumperWire[]): void {
    this.currentGhostWires = ghostWires;
    this.scene.updateMatrixWorld(true);
    this.wireManager.syncGhostWires(ghostWires, (ref) => this.resolvePinWorldPos(ref));
  }

  /** Compute clamped & snapped XZ/Y placement (0.28 breadboard pitch vs 0.25 workbench grid) */
  private computeSnappedPlacement(
    rawX: number,
    rawZ: number,
    snapOutsideToGrid: boolean
  ): { x: number; y: number; z: number; onBreadboard: boolean } {
    const clampedX = Math.max(-10, Math.min(10, rawX));
    const clampedZ = Math.max(-8, Math.min(7, rawZ));

    const bbPos = this.breadboardRig.group.position;
    const { width, depth, height, cols, colStep, rowStep, startX } = this.breadboardRig.metrics;
    const localX = clampedX - bbPos.x;
    const localZ = clampedZ - bbPos.z;

    const onBreadboard = Math.abs(localX) <= width / 2 && Math.abs(localZ) <= depth / 2;
    if (onBreadboard) {
      const colIdx = Math.max(0, Math.min(cols - 1, Math.round((localX - startX) / colStep)));
      const snappedLocalX = startX + colIdx * colStep;
      const baseRowZ = localZ >= 0 ? 0.24 : -1.36;
      const snappedLocalZ = Math.max(
        -depth / 2 + 0.3,
        Math.min(depth / 2 - 0.3, Math.round((localZ - baseRowZ) / rowStep) * rowStep + baseRowZ)
      );
      return {
        x: Number((bbPos.x + snappedLocalX).toFixed(4)),
        y: height,
        z: Number((bbPos.z + snappedLocalZ).toFixed(4)),
        onBreadboard: true,
      };
    }

    if (snapOutsideToGrid) {
      const gridX = Math.max(-10, Math.min(10, Math.round(clampedX / 0.25) * 0.25));
      const gridZ = Math.max(-8, Math.min(7, Math.round(clampedZ / 0.25) * 0.25));
      return {
        x: Number(gridX.toFixed(4)),
        y: 0,
        z: Number(gridZ.toFixed(4)),
        onBreadboard: false,
      };
    }

    return {
      x: clampedX,
      y: 0,
      z: clampedZ,
      onBreadboard: false,
    };
  }

  private resolvePinWorldPos(pinRef: PinRef): THREE.Vector3 | null {
    const fromAnchor = (anchor: PinAnchor | undefined): THREE.Vector3 | null => {
      if (!anchor) return null;
      const v = new THREE.Vector3();
      anchor.mesh.getWorldPosition(v);
      return v;
    };

    if (pinRef.startsWith('arduino:')) {
      return fromAnchor(this.arduinoRig.pinAnchors.get(pinRef));
    }
    if (pinRef.startsWith('bb:')) {
      return fromAnchor(this.breadboardRig.pinAnchors.get(pinRef));
    }
    if (pinRef.startsWith('comp:')) {
      const parts = pinRef.split(':');
      const rig = this.componentRigs.get(parts[1]);
      return fromAnchor(rig?.pinAnchors.get(pinRef));
    }
    return null;
  }

  private getAllInteractiveMeshes(): THREE.Object3D[] {
    if (this.roverArenaMode) {
      return [...this.roverArena.draggableObstacles];
    }
    if (this.stageMode) {
      return [...this.projectStage.interactiveMeshes];
    }
    const list: THREE.Object3D[] = [
      ...this.arduinoRig.clickableMeshes,
      ...this.breadboardRig.clickableMeshes,
      ...this.wireManager.getClickableMeshes(),
    ];
    for (const rig of this.componentRigs.values()) {
      list.push(...rig.clickableMeshes);
    }
    return list;
  }

  private updatePointerNDC(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.activePointers.add(e.pointerId);
    if (this.activePointers.size >= 2) {
      // 2-finger pinch-zoom / pan gesture: never treat as wire drag or tap!
      this.wasMultiTouch = true;
      this.wireDragActive = false;
      this.wireDownPin = null;
      this.draggingComponentId = null;
      this.isDraggingComponent = false;
      this.controls.enabled = true;
      this.hoverRing.visible = false;
      return;
    }

    this.pointerDownPos.set(e.clientX, e.clientY);
    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.getAllInteractiveMeshes(), false);

    // Prioritize pin touch immediately so OrbitControls NEVER rotates the board while wiring!
    const pinHit = hits.find((h) => h.object.userData.interactType === 'pin');
    const magneticPin = !pinHit
      ? this.findNearestPinInScreenSpace(
          e.clientX,
          e.clientY,
          e.pointerType === 'touch' ? 42 : 22
        )
      : null;

    if (pinHit || (magneticPin && (this.pendingStartPin || hits.length === 0 || e.pointerType === 'touch'))) {
      const targetPinRef = pinHit ? (pinHit.object.userData.pinRef as PinRef) : magneticPin!.pinRef;
      const targetPinLabel = pinHit ? (pinHit.object.userData.pinLabel as string) : magneticPin!.pinLabel;
      const wp = new THREE.Vector3();
      if (pinHit) {
        pinHit.object.getWorldPosition(wp);
      } else {
        wp.copy(magneticPin!.worldPos);
      }

      this.wireDragActive = true;
      this.wireDownPin = { pinRef: targetPinRef, pinLabel: targetPinLabel };
      this.controls.enabled = false;
      this.activePointerId = e.pointerId;
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      this.hoverRing.position.set(wp.x, wp.y + 0.08, wp.z);
      this.hoverRing.visible = true;
      const hint = this.xrayMode ? (getBreadboardStripHint(targetPinRef) ?? undefined) : undefined;
      this.applyXrayNetHighlight(targetPinRef);
      this.emitHoverPin({ label: targetPinLabel, hint, x: e.clientX, y: e.clientY });
      return;
    }

    if (hits.length === 0) return;

    const top = hits[0].object;
    const ud = top.userData;

    if (ud.interactType === 'stage-piano-key') {
      const btnIds = ['btn_c', 'btn_e', 'btn_g'];
      const compId = btnIds[ud.keyIndex as number] ?? 'btn_c';
      this.stageActiveButtonId = compId;
      this.controls.enabled = false;
      this.callbacks.onButtonPressChange(compId, true);
      return;
    }

    if (ud.interactType === 'stage-button') {
      this.stageActiveButtonId = ud.componentId as string;
      this.controls.enabled = false;
      this.callbacks.onButtonPressChange(this.stageActiveButtonId, true);
      return;
    }

    if (ud.interactType === 'stage-counter-btn') {
      this.stageActiveButtonId = 'btn_cnt';
      this.controls.enabled = false;
      this.callbacks.onButtonPressChange('btn_cnt', true);
      return;
    }

    if (ud.interactType === 'stage-reaction-btn' || ud.stageClick === 'reaction-button') {
      this.stageActiveButtonId = 'btn_react';
      this.controls.enabled = false;
      this.callbacks.onButtonPressChange('btn_react', true);
      return;
    }

    if (ud.interactType === 'stage-car') {
      this.stageDraggingType = 'car';
      this.stageDragStartX = e.clientY;
      const compId = STAGE_DISTANCE_SENSOR[this.stageProjectId] ?? 'us1';
      this.stageDragStartVal = this.latestStates[compId]?.distanceCm ?? 45;
      this.controls.enabled = false;
      return;
    }

    if (ud.interactType === 'stage-sun') {
      this.stageDraggingType = 'sun';
      this.stageDragStartX = e.clientY;
      this.stageDragStartVal = this.latestStates['ldr_st']?.lightLevel ?? 512;
      this.controls.enabled = false;
      return;
    }

    if (ud.interactType === 'stage-solar-sun' || ud.stageDrag === 'solar-sun') {
      this.stageDraggingType = 'solar-sun';
      this.stageDragStartX = e.clientX;
      this.stageDragStartVal = this.projectStage.getSolarSunAngle();
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'ew-resize';
      return;
    }

    if (ud.interactType === 'stage-radar-target' || ud.stageDrag === 'radar-target') {
      this.stageDraggingType = 'radar-target';
      this.draggingRadarTargetIdx = typeof ud.targetIndex === 'number' ? ud.targetIndex : 0;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (ud.interactType === 'stage-knob') {
      this.stageDraggingType = 'knob';
      this.stageDragStartX = e.clientX;
      this.stageDragStartVal = this.latestStates['pot1']?.potValue ?? 512;
      this.controls.enabled = false;
      return;
    }

    if (ud.interactType === 'arena-obstacle') {
      this.draggingArenaObstacleIdx = ud.obstacleIndex;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (ud.interactType === 'press-button') {
      this.activeButtonId = ud.componentId;
      this.controls.enabled = false;
      this.callbacks.onButtonPressChange(ud.componentId, true);
      return;
    }

    if (ud.interactType === 'potentiometer-knob') {
      this.draggingPotId = ud.componentId;
      this.draggingPotStartX = e.clientX;
      this.draggingPotStartVal = this.latestStates[ud.componentId]?.potValue ?? 512;
      this.controls.enabled = false;
      return;
    }

    if (ud.interactType === 'ultrasonic-obstacle') {
      this.draggingObstacleId = ud.componentId;
      this.controls.enabled = false;
      return;
    }

    if (ud.interactType === 'ldr-light-orb') {
      this.draggingLightOrbId = ud.componentId;
      this.draggingLightStartY = e.clientY;
      this.draggingLightStartVal = this.latestStates[ud.componentId]?.lightLevel ?? 512;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'ns-resize';
      return;
    }

    if (ud.interactType === 'component') {
      const rig = this.componentRigs.get(ud.componentId);
      if (rig) {
        this.draggingComponentId = ud.componentId;
        this.isDraggingComponent = false;
        this.controls.enabled = false;
        this.activePointerId = e.pointerId;
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore for synthetic pointer events
        }
        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.groundPlane, hitPt)) {
          this.dragOffset.set(rig.group.position.x - hitPt.x, 0, rig.group.position.z - hitPt.z);
        } else {
          this.dragOffset.set(0, 0, 0);
        }
      }
      return;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.wasMultiTouch || this.activePointers.size >= 2) return;
    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // 0s. Interactive 3D Stage controls (Car distance, Sun height, Dimmer knob)
    if (this.stageDraggingType === 'car') {
      const dy = e.clientY - this.stageDragStartX;
      const compId = STAGE_DISTANCE_SENSOR[this.stageProjectId] ?? 'us1';
      const maxCm = compId === 'us_tank' ? TANK_EMPTY_CM : 120;
      const nextCm = Math.max(5, Math.min(maxCm, Math.round(this.stageDragStartVal + dy * (maxCm / 270))));
      this.callbacks.onObstacleDistanceChange(compId, nextCm);
      return;
    }
    if (this.stageDraggingType === 'sun') {
      const dy = this.stageDragStartX - e.clientY;
      const nextLight = Math.max(0, Math.min(1023, Math.round(this.stageDragStartVal + dy * 4.5)));
      this.callbacks.onLightLevelChange('ldr_st', nextLight);
      return;
    }
    if (this.stageDraggingType === 'solar-sun') {
      const dx = e.clientX - this.stageDragStartX;
      const nextAngle = Math.max(15, Math.min(165, Math.round(this.stageDragStartVal - dx * 0.42)));
      this.setSolarSunAngle(nextAngle);
      return;
    }
    if (this.stageDraggingType === 'radar-target' && this.draggingRadarTargetIdx !== null) {
      const deckPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.projectStage.getRadarDeckY());
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(deckPlane, hitPt)) {
        const distCm = this.projectStage.moveRadarTarget(this.draggingRadarTargetIdx, hitPt.x, hitPt.z);
        this.latestStates['us_radar'] = { ...(this.latestStates['us_radar'] ?? {}), distanceCm: distCm };
        this.callbacks.onObstacleDistanceChange('us_radar', distCm);
      }
      return;
    }
    if (this.stageDraggingType === 'knob') {
      const dx = e.clientX - this.stageDragStartX;
      const nextPot = Math.max(0, Math.min(1023, Math.round(this.stageDragStartVal + dx * 4.5)));
      this.callbacks.onPotentiometerChange('pot1', nextPot);
      return;
    }

    // 0a. Dragging an obstacle block on the 3D Rover Arena floor
    if (this.draggingArenaObstacleIdx !== null) {
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hitPt)) {
        this.roverArena.moveObstacle(this.draggingArenaObstacleIdx, hitPt.x, hitPt.z);
      }
      return;
    }

    // 0. Dragging a 3D component across the workbench / breadboard
    if (this.draggingComponentId) {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (!this.isDraggingComponent && dist >= 8) {
        this.isDraggingComponent = true;
        this.renderer.domElement.style.cursor = 'grabbing';
        this.hoverRing.visible = false;
        this.emitHoverPin(null);
      }

      if (this.isDraggingComponent) {
        const rig = this.componentRigs.get(this.draggingComponentId);
        const hitPt = new THREE.Vector3();
        if (rig && this.raycaster.ray.intersectPlane(this.groundPlane, hitPt)) {
          const placement = this.computeSnappedPlacement(
            hitPt.x + this.dragOffset.x,
            hitPt.z + this.dragOffset.z,
            false
          );
          rig.group.position.set(placement.x, placement.y, placement.z);

          if (placement.onBreadboard) {
            this.breadboardSnapRing.position.set(
              placement.x,
              this.breadboardRig.metrics.height + 0.015,
              placement.z
            );
            this.breadboardSnapRing.visible = true;
          } else {
            this.breadboardSnapRing.visible = false;
          }

          // Live-update all attached jumper wires every frame
          this.scene.updateMatrixWorld(true);
          this.wireManager.syncWires(this.currentWires, (ref) => this.resolvePinWorldPos(ref));
          this.wireManager.syncGhostWires(this.currentGhostWires, (ref) => this.resolvePinWorldPos(ref));

          // Keep pending wire ring synced if anchored on dragged component
          if (this.pendingStartPin?.startsWith(`comp:${this.draggingComponentId}:`)) {
            const pPos = this.resolvePinWorldPos(this.pendingStartPin);
            if (pPos) {
              this.pendingPinRing.position.set(pPos.x, pPos.y + 0.08, pPos.z);
            }
          }
        }
      }
      return;
    }

    // 1. Dragging potentiometer rotary knob
    if (this.draggingPotId) {
      const dx = e.clientX - this.draggingPotStartX;
      const nextVal = Math.max(0, Math.min(1023, Math.round(this.draggingPotStartVal + dx * 4.5)));
      this.callbacks.onPotentiometerChange(this.draggingPotId, nextVal);
      return;
    }

    // 2. Dragging ultrasonic obstacle cube
    if (this.draggingObstacleId) {
      const rig = this.componentRigs.get(this.draggingObstacleId);
      if (rig) {
        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.groundPlane, hitPt)) {
          const localPt = rig.group.worldToLocal(hitPt.clone());
          // Distance along -Z axis in local sensor coordinates
          const units = Math.max(0.9, Math.min(5.4, -localPt.z));
          const cm = Math.round(((units - 0.9) / 4.5) * 198 + 2);
          this.callbacks.onObstacleDistanceChange(this.draggingObstacleId, Math.max(2, Math.min(200, cm)));
        }
      }
      return;
    }

    // 2b. Dragging LDR 3D Sun/Flashlight orb closer/farther
    if (this.draggingLightOrbId) {
      const rig = this.componentRigs.get(this.draggingLightOrbId);
      if (rig) {
        const camDir = new THREE.Vector3();
        this.camera.getWorldDirection(camDir);
        camDir.y = 0;
        if (camDir.lengthSq() > 0.01) {
          camDir.normalize();
          const vertPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, rig.group.position);
          const hitPt = new THREE.Vector3();
          if (this.raycaster.ray.intersectPlane(vertPlane, hitPt)) {
            const localY = Math.max(1.05, Math.min(3.85, hitPt.y - rig.group.position.y));
            const nextLevel = Math.round(((3.85 - localY) / 2.8) * 1023);
            this.callbacks.onLightLevelChange(this.draggingLightOrbId, Math.max(0, Math.min(1023, nextLevel)));
            return;
          }
        }
        // Fallback for pure top-down camera angle: vertical screen drag
        const dy = e.clientY - this.draggingLightStartY;
        const nextLevel = Math.max(0, Math.min(1023, Math.round(this.draggingLightStartVal + dy * 4.5)));
        this.callbacks.onLightLevelChange(this.draggingLightOrbId, nextLevel);
      }
      return;
    }

    // 3. Active Drag-to-Wire or Pending Wire preview arch (snaps cleanly to hovered target pin!)
    // On touch devices, skip hover raycasting completely when not actively wiring so orbiting stays 60 FPS.
    if (e.pointerType === 'touch' && !this.wireDragActive && !this.pendingStartPin) {
      if (this.hoverRing.visible) this.hoverRing.visible = false;
      this.emitHoverPin(null);
      return;
    }

    const hits = this.raycaster.intersectObjects(this.getAllInteractiveMeshes(), false);
    const pinHit = hits.find((h) => h.object.userData.interactType === 'pin');
    let snappedPin: { pinRef: PinRef; pinLabel: string; worldPos: THREE.Vector3 } | null = null;
    if (pinHit) {
      pinHit.object.getWorldPosition(this.scratchVecA);
      snappedPin = {
        pinRef: pinHit.object.userData.pinRef as PinRef,
        pinLabel: pinHit.object.userData.pinLabel as string,
        worldPos: this.scratchVecA,
      };
    } else if (this.wireDragActive || this.pendingStartPin || e.pointerType === 'touch') {
      snappedPin = this.findNearestPinInScreenSpace(
        e.clientX,
        e.clientY,
        e.pointerType === 'touch' ? 42 : 24
      );
    }

    const activeWireStart = this.pendingStartPin ?? (this.wireDragActive ? this.wireDownPin?.pinRef ?? null : null);
    if (activeWireStart) {
      const startPos = this.resolvePinWorldPos(activeWireStart);
      if (startPos) {
        if (snappedPin && snappedPin.pinRef !== activeWireStart) {
          this.wireManager.updatePreview(startPos, snappedPin.worldPos);
        } else if (this.raycaster.ray.intersectPlane(this.groundPlane, this.scratchVecA)) {
          this.scratchVecA.y = 0.5;
          this.wireManager.updatePreview(startPos, this.scratchVecA);
        }
      }
    }

    // 4. Pin hover feedback
    if (snappedPin) {
      this.hoverRing.position.set(snappedPin.worldPos.x, snappedPin.worldPos.y + 0.08, snappedPin.worldPos.z);
      this.hoverRing.visible = true;
      this.renderer.domElement.style.cursor = 'crosshair';
      const hint = this.xrayMode ? (getBreadboardStripHint(snappedPin.pinRef) ?? undefined) : undefined;
      this.applyXrayNetHighlight(snappedPin.pinRef);
      this.emitHoverPin({
        label: snappedPin.pinLabel,
        hint,
        x: e.clientX,
        y: e.clientY,
      });
    } else {
      this.hoverRing.visible = false;
      if (this.pendingStartPin) {
        this.applyXrayNetHighlight(this.pendingStartPin);
      } else {
        this.clearXrayNetHighlight();
      }
      const interactiveHit = hits[0]?.object.userData.interactType;
      this.renderer.domElement.style.cursor =
        interactiveHit === 'component' ? 'grab' : interactiveHit ? 'pointer' : 'grab';
      this.emitHoverPin(null);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.wasMultiTouch) {
      this.wireDragActive = false;
      this.wireDownPin = null;
      this.draggingComponentId = null;
      this.isDraggingComponent = false;
      this.controls.enabled = true;
      if (this.activePointers.size === 0) {
        this.wasMultiTouch = false;
      }
      return;
    }

    if (this.stageActiveButtonId) {
      this.callbacks.onButtonPressChange(this.stageActiveButtonId, false);
      this.stageActiveButtonId = null;
      this.controls.enabled = true;
      return;
    }
    if (this.stageDraggingType) {
      this.stageDraggingType = null;
      this.draggingRadarTargetIdx = null;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }

    if (this.draggingArenaObstacleIdx !== null) {
      this.draggingArenaObstacleIdx = null;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }

    // Release active push button
    if (this.activeButtonId) {
      this.callbacks.onButtonPressChange(this.activeButtonId, false);
      this.activeButtonId = null;
      this.controls.enabled = true;
      return;
    }

    if (this.draggingPotId) {
      this.draggingPotId = null;
      this.controls.enabled = true;
      return;
    }

    if (this.draggingObstacleId) {
      this.draggingObstacleId = null;
      this.controls.enabled = true;
      return;
    }

    if (this.draggingLightOrbId) {
      this.draggingLightOrbId = null;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }

    if (this.draggingComponentId) {
      const compId = this.draggingComponentId;
      const wasDragging = this.isDraggingComponent;
      const rig = this.componentRigs.get(compId);

      if (this.activePointerId !== null) {
        try {
          this.renderer.domElement.releasePointerCapture(this.activePointerId);
        } catch {
          // ignore
        }
        this.activePointerId = null;
      }

      this.draggingComponentId = null;
      this.isDraggingComponent = false;
      this.breadboardSnapRing.visible = false;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';

      if (wasDragging && rig) {
        const finalPlacement = this.computeSnappedPlacement(
          rig.group.position.x,
          rig.group.position.z,
          true
        );
        rig.group.position.set(finalPlacement.x, finalPlacement.y, finalPlacement.z);
        this.scene.updateMatrixWorld(true);
        this.wireManager.syncWires(this.currentWires, (ref) => this.resolvePinWorldPos(ref));
        this.wireManager.syncGhostWires(this.currentGhostWires, (ref) => this.resolvePinWorldPos(ref));
        this.callbacks.onComponentMove(
          compId,
          { x: finalPlacement.x, y: finalPlacement.y, z: finalPlacement.z },
          finalPlacement.onBreadboard
        );
      } else {
        // Quick tap (< 8px) selects the component
        this.callbacks.onComponentTap(compId);
      }
      return;
    }

    if (this.wireDragActive && this.wireDownPin) {
      const downPin = this.wireDownPin;
      this.wireDragActive = false;
      this.wireDownPin = null;
      this.controls.enabled = true;
      if (this.activePointerId !== null) {
        try {
          this.renderer.domElement.releasePointerCapture(this.activePointerId);
        } catch {
          // ignore
        }
        this.activePointerId = null;
      }
      this.hoverRing.visible = false;
      this.emitHoverPin(null);

      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      const tapThreshold = e.pointerType === 'touch' ? 18 : 10;
      if (dist < tapThreshold) {
        // Effortless Tap-to-Tap: Tap Pin A -> Tap Pin B
        this.callbacks.onPinTap(downPin.pinRef, downPin.pinLabel);
      } else {
        // Fluid 1-Gesture Drag-to-Wire: Drag Pin A -> Release on Pin B
        this.updatePointerNDC(e);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const dropHits = this.raycaster.intersectObjects(this.getAllInteractiveMeshes(), false);
        const dropPinHit = dropHits.find((h) => h.object.userData.interactType === 'pin');
        const dropMagnetic = !dropPinHit
          ? this.findNearestPinInScreenSpace(e.clientX, e.clientY, e.pointerType === 'touch' ? 44 : 26)
          : null;

        const targetRef = dropPinHit
          ? (dropPinHit.object.userData.pinRef as PinRef)
          : dropMagnetic?.pinRef;
        const targetLabel = dropPinHit
          ? (dropPinHit.object.userData.pinLabel as string)
          : dropMagnetic?.pinLabel;

        if (targetRef && targetLabel && targetRef !== downPin.pinRef) {
          if (!this.pendingStartPin) {
            this.callbacks.onPinTap(downPin.pinRef, downPin.pinLabel);
          }
          this.callbacks.onPinTap(targetRef, targetLabel);
        } else if (!this.pendingStartPin) {
          this.wireManager.updatePreview(null, null);
        }
      }
      return;
    }

    // Distinguish tap from orbit drag (generous threshold for touch)
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist >= (e.pointerType === 'touch' ? 18 : 10)) return;

    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getAllInteractiveMeshes(), false);

    // Prioritize pin hits, with fat-finger magnetic screen-space snap fallback for touch/wiring
    const pinHit = hits.find((h) => h.object.userData.interactType === 'pin');
    if (pinHit) {
      this.callbacks.onPinTap(pinHit.object.userData.pinRef, pinHit.object.userData.pinLabel);
      return;
    }

    const magnetic = this.findNearestPinInScreenSpace(
      e.clientX,
      e.clientY,
      e.pointerType === 'touch' ? 36 : 20
    );
    if (magnetic && (this.pendingStartPin || hits.length === 0 || e.pointerType === 'touch')) {
      this.callbacks.onPinTap(magnetic.pinRef, magnetic.pinLabel);
      return;
    }

    if (hits.length === 0) return;

    const top = hits[0].object;
    const ud = top.userData;

    if (ud.interactType === 'toggle-switch') {
      this.callbacks.onSwitchToggle(ud.componentId);
    } else if (ud.interactType === 'wire') {
      this.callbacks.onWireTap(ud.wireId);
    } else if (ud.interactType === 'component') {
      this.callbacks.onComponentTap(ud.componentId);
    } else if (ud.interactType === 'reset-board') {
      this.callbacks.onBoardResetTap();
    }
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Smooth 0.45s cubic ease-out camera transition
    if (this.cameraTransition) {
      const tr = this.cameraTransition;
      tr.elapsed += dt;
      const t = Math.min(1, tr.elapsed / tr.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(tr.startPos, tr.endPos, ease);
      this.controls.target.lerpVectors(tr.startTarget, tr.endTarget, ease);
      if (t >= 1) {
        this.cameraTransition = null;
      }
    }

    this.controls.update();

    // Pulse hover magnetic snap ring
    if (this.hoverRing.visible) {
      const hs = 1 + Math.sin(elapsed * 9) * 0.14;
      this.hoverRing.scale.set(hs, hs, 1);
    }

    // Pulse pending pin ring
    if (this.pendingPinRing.visible) {
      const s = 1 + Math.sin(elapsed * 7) * 0.2;
      this.pendingPinRing.scale.set(s, s, 1);
    }

    // Pulse attached multimeter probe rings
    if (this.redProbeRig.group.visible) {
      const s = 1 + Math.sin(elapsed * 5.5) * 0.16;
      this.redProbeRig.ring.scale.set(s, s, 1);
    }
    if (this.blackProbeRig.group.visible) {
      const s = 1 + Math.sin(elapsed * 5.5 + Math.PI) * 0.16;
      this.blackProbeRig.ring.scale.set(s, s, 1);
    }

    // Pulse breadboard snap ring while dragging over breadboard
    if (this.breadboardSnapRing.visible) {
      const s = 1 + Math.sin(elapsed * 8) * 0.06;
      this.breadboardSnapRing.scale.set(s, 1, s);
    }

    // Update Arduino board LEDs
    const txFlash = performance.now() < this.txFlashUntil;
    this.arduinoRig.updateVisuals(this.pin13Brightness, this.isRunning, txFlash);

    // Update all 3D components
    for (const [id, rig] of this.componentRigs.entries()) {
      const state = this.latestStates[id] ?? {};
      rig.update(state, dt, elapsed, this.labelsVisible);
    }

    // Update 3D Rover Arena physics, wheels, and real-time ultrasonic raycast
    if (this.roverArenaMode) {
      this.roverArena.update(
        this.roverWheelSpeeds.left,
        this.roverWheelSpeeds.right,
        this.isRunning,
        dt,
        elapsed
      );
    }

    // Update 3D Project Visual Stage Diorama
    if (this.stageMode && this.currentPinStates) {
      if (this.stageProjectId === 'ultrasonic-radar-scanner') {
        const servoAngle =
          this.latestStates['servo_radar']?.servoAngle ??
          this.currentPinStates.D9?.activeServoAngle ??
          90;
        const liveDistCm = this.projectStage.getRadarDistanceCm(servoAngle);
        this.latestStates['us_radar'] = {
          ...(this.latestStates['us_radar'] ?? {}),
          distanceCm: liveDistCm,
        };
      }
      this.stageTelemetry = this.projectStage.update(
        this.currentComponents,
        this.latestStates,
        this.currentPinStates,
        this.isRunning,
        dt,
        elapsed
      );
    }

    // Update animated current pulses along active wires & X-Ray strip glow
    this.wireManager.updatePulses(this.activeWireIds, elapsed);
    this.breadboardRig.updateXrayPulse(elapsed);

    // Animate Code <-> 3D Sync Highlight Beacons
    if (this.codeHighlightGroup.visible) {
      const pinPulse = 1 + Math.sin(elapsed * 7.5) * 0.24;
      for (let i = 0; i < this.codePinRingPool.length; i++) {
        const ring = this.codePinRingPool[i];
        if (!ring.visible) continue;
        ring.scale.set(pinPulse, pinPulse, 1);
      }
      const compPulse = 1 + Math.sin(elapsed * 5.2) * 0.14;
      for (let i = 0; i < this.codeHighlightedCompIds.length; i++) {
        const ring = this.codeCompRingPool[i];
        if (!ring || !ring.visible) continue;
        const rig = this.componentRigs.get(this.codeHighlightedCompIds[i]);
        if (rig) {
          ring.position.set(rig.group.position.x, rig.group.position.y + 0.08, rig.group.position.z);
        }
        ring.scale.set(compPulse, compPulse, 1);
        ring.rotation.z = elapsed * 0.85;
      }
    }

    // Animate 3D Game-Style Tutorial Rings & Dotted Arc
    if (this.tutorialGroup.visible) {
      const pulse = 1 + Math.sin(elapsed * 6.5) * 0.25;
      if (this.tutorialRingA.visible) {
        this.tutorialRingA.scale.set(pulse, pulse, 1);
      }
      if (this.tutorialRingB.visible) {
        const pulseB = 1 + Math.sin(elapsed * 6.5 + Math.PI * 0.5) * 0.25;
        this.tutorialRingB.scale.set(pulseB, pulseB, 1);
      }
      if (this.tutorialCompRing.visible) {
        if (this.tutorialTargetCompId) {
          const rig = this.componentRigs.get(this.tutorialTargetCompId);
          if (rig) {
            this.tutorialCompRing.position.set(rig.group.position.x, 0.08, rig.group.position.z);
          }
        }
        const compPulse = 1 + Math.sin(elapsed * 5) * 0.14;
        this.tutorialCompRing.scale.set(compPulse, compPulse, 1);
        this.tutorialCompRing.rotation.z = elapsed * 0.9;
      }
      if (this.tutorialArcCurve && this.tutorialBead.visible) {
        const t = (elapsed * 0.65) % 1;
        this.tutorialArcCurve.getPoint(t, this.tutorialBead.position);
      }
    }

    // Update short-circuit spark & smoke particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particleGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const progress = p.life / p.maxLife;
      if (!p.isSmoke) {
        p.vel.y -= 9.5 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - progress;
      } else {
        p.mesh.position.addScaledVector(p.vel, dt);
        const s = 1 + progress * 2.2;
        p.mesh.scale.setScalar(s);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.65;
      }
    }

    // Trauma-based camera shake (visual offset only; restored immediately after render)
    let didShake = false;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - 1.35 * dt);
      this.shakeTime += dt * 36;
      const shake = this.trauma * this.trauma;
      this.scratchShake.set(
        0.28 * shake * Math.sin(this.shakeTime * 1.7),
        0.18 * shake * Math.sin(this.shakeTime * 2.3),
        0.22 * shake * Math.sin(this.shakeTime * 1.3)
      );
      this.camera.position.add(this.scratchShake);
      didShake = true;
    }

    this.renderer.render(this.scene, this.camera);

    if (didShake) {
      this.camera.position.sub(this.scratchShake);
    }
  };

  /**
   * Renders a fresh frame immediately before capturing so preserveDrawingBuffer
   * can stay false for optimal 60 FPS performance without blank snapshots.
   */
  public captureSnapshotDataUrl(): string {
    if (this.disposed) return '';
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public dispose(): void {
    this.disposed = true;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = 0;
    }
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);

    this.controls.removeEventListener('start', this.onControlsStart);
    for (const p of this.particles) {
      this.particleGroup.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    this.sparkGeo.dispose();
    this.smokeGeo.dispose();
    this.codePinRingGeo.dispose();
    this.codePinRingMat.dispose();
    this.codeCompRingGeo.dispose();
    this.codeCompRingMat.dispose();
    this.envTexture?.dispose();
    this.projectStage.dispose();
    this.roverArena.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
