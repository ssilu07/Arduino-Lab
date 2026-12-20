/**
 * Components3D.ts
 * Procedural 3D PBR models for all 8 interactive electronic component families:
 * 1. LEDs (Red, Green, Blue, Yellow, RGB) + Overcurrent smoke burst & charred state
 * 2. Resistors (220Ω, 1kΩ, 10kΩ) with accurate IEC color bands
 * 3. Push Button & Slide Switch (animated physical depress / toggle)
 * 4. Potentiometer (rotatable 3D knob 0..1023)
 * 5. Micro Servo Motor SG90 (translucent blue housing + smooth 0..180° rotating horn)
 * 6. Ultrasonic Sensor HC-SR04 (dual metallic transducers + sonar rings + draggable 3D Obstacle Cube)
 * 7. Piezo Buzzer (pulsing acoustic ring when active)
 * 8. 16x2 Character LCD (LCD1602 with live dynamic THREE.CanvasTexture)
 */

import * as THREE from 'three';
import { CircuitComponent, OledDrawCommand, SevenSegSegments } from '../types/circuit';
import { PIN_HIT_LAYER, PinAnchor } from './ArduinoBoardMesh';

export interface Component3DRig {
  id: string;
  type: CircuitComponent['type'];
  group: THREE.Group;
  pinAnchors: Map<string, PinAnchor>;
  clickableMeshes: THREE.Object3D[];
  /** Optional draggable obstacle mesh (for HC-SR04) */
  obstacleMesh?: THREE.Object3D;
  /** Update visuals each frame */
  update: (state: CircuitComponent['state'], dt: number, elapsed: number, showLabels?: boolean) => void;
  /** Trigger dramatic LED overcurrent flash + smoke burst */
  triggerBurnEffect?: () => void;
  dispose: () => void;
}

const PIN_METAL_MAT = new THREE.MeshStandardMaterial({
  color: 0xd1d5db,
  roughness: 0.25,
  metalness: 0.9,
});

const PIN_HIT_GEO = new THREE.CylinderGeometry(0.14, 0.14, 0.28, 10);

function addComponentPin(
  parent: THREE.Group,
  compId: string,
  pinName: string,
  label: string,
  x: number,
  y: number,
  z: number,
  colorHex: number,
  pinAnchors: Map<string, PinAnchor>,
  clickableMeshes: THREE.Object3D[]
): void {
  const pinRef = `comp:${compId}:${pinName}`;

  // Metallic pin header post
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8),
    PIN_METAL_MAT
  );
  post.position.set(x, y, z);
  parent.add(post);

  // Colored collar ring at base of pin
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    })
  );
  collar.position.set(x, y + 0.16, z);
  parent.add(collar);

  // Touch/click hit target
  const hitMesh = new THREE.Mesh(
    PIN_HIT_GEO,
    new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.set(x, y + 0.16, z);
  hitMesh.layers.set(PIN_HIT_LAYER);
  hitMesh.userData = {
    interactType: 'pin',
    pinRef,
    pinLabel: label,
    socketMesh: collar,
  };
  parent.add(hitMesh);
  clickableMeshes.push(hitMesh);

  pinAnchors.set(pinRef, {
    pinRef,
    label,
    mesh: hitMesh,
    worldPos: new THREE.Vector3(), // Computed dynamically via getWorldPosition
  });
}

// ─── Reusable Offscreen-Canvas 3D Telemetry Sprite Badge ───────────────────

interface TelemetryBadge {
  sprite: THREE.Sprite;
  updateText: (text: string, accentHex: string) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createTelemetryBadge(
  initialText: string,
  initialAccent = '#06b6d4',
  scaleX = 1.65,
  scaleY = 0.44
): TelemetryBadge {
  const canvas = document.createElement('canvas');
  canvas.width = 288;
  canvas.height = 76;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scaleX, scaleY, 1);
  sprite.renderOrder = 20;

  let lastKey = '';

  const updateText = (text: string, accentHex: string) => {
    const key = `${text}|${accentHex}`;
    if (key === lastKey) return;
    lastKey = key;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Pill background
    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 24);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fill();

    // Accent border
    ctx.lineWidth = 4;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    // Accent status dot on left
    ctx.beginPath();
    ctx.arc(32, h / 2, 7, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();

    // Crisp monospace telemetry text
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 30px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2 + 12, h / 2 + 1);

    texture.needsUpdate = true;
  };

  if (initialText) {
    updateText(initialText, initialAccent);
  }

  return {
    sprite,
    updateText,
    setVisible: (visible: boolean) => {
      sprite.visible = visible;
    },
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

// ─── Smoke Particle Burst for Burnt LED ─────────────────────────────────────

interface SmokeParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

// ─── Factory ────────────────────────────────────────────────────────────────

export function createComponent3D(comp: CircuitComponent): Component3DRig {
  const group = new THREE.Group();
  group.name = `comp-${comp.id}`;
  group.position.set(comp.position.x, comp.position.y, comp.position.z);
  group.rotation.y = comp.rotationY ?? 0;

  const pinAnchors = new Map<string, PinAnchor>();
  const clickableMeshes: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  // Shared dark mounting base pad for clean workbench look & easy selection
  const addMountBase = (w: number, d: number, labelColor = 0x1e293b) => {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.14, d),
      new THREE.MeshStandardMaterial({ color: labelColor, roughness: 0.65, metalness: 0.15 })
    );
    base.position.y = 0.07;
    base.castShadow = true;
    base.receiveShadow = true;
    base.userData = { interactType: 'component', componentId: comp.id };
    group.add(base);
    clickableMeshes.push(base);
    return base;
  };

  // 1. LEDs (Red, Green, Blue, Yellow, RGB)
  if (comp.type.startsWith('led-')) {
    const isRgb = comp.type === 'led-rgb';
    const colorMap: Record<string, number> = {
      'led-red': 0xef4444,
      'led-green': 0x22c55e,
      'led-blue': 0x3b82f6,
      'led-yellow': 0xfacc15,
      'led-rgb': 0xffffff,
    };
    const baseHex = colorMap[comp.type] ?? 0xef4444;

    addMountBase(isRgb ? 1.55 : 0.95, 0.85, 0x0f172a);

    const domeMat = new THREE.MeshStandardMaterial({
      color: baseHex,
      emissive: baseHex,
      emissiveIntensity: 0.08,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });

    const domeCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.42, 20), domeMat);
    domeCyl.position.y = 0.56;
    domeCyl.castShadow = true;
    domeCyl.userData = { interactType: 'component', componentId: comp.id };
    group.add(domeCyl);
    clickableMeshes.push(domeCyl);

    const domeTop = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    domeTop.position.y = 0.77;
    domeTop.userData = { interactType: 'component', componentId: comp.id };
    group.add(domeTop);
    clickableMeshes.push(domeTop);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.29, 0.08, 20),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    rim.position.y = 0.34;
    group.add(rim);

    const light = new THREE.PointLight(baseHex, 0, 4.2);
    light.position.set(0, 0.95, 0);
    group.add(light);

    const badgeHexMap: Record<string, string> = {
      'led-red': '#ef4444',
      'led-green': '#22c55e',
      'led-blue': '#3b82f6',
      'led-yellow': '#facc15',
      'led-rgb': '#e879f9',
    };
    const ledBadgeAccent = badgeHexMap[comp.type] ?? '#ef4444';
    const ledBadge = createTelemetryBadge('', ledBadgeAccent, 1.9, 0.44);
    ledBadge.sprite.position.set(0, 1.42, 0);
    ledBadge.setVisible(false);
    group.add(ledBadge.sprite);
    disposables.push(ledBadge);

    // Pins
    if (isRgb) {
      addComponentPin(group, comp.id, 'r', `${comp.label} R`, -0.54, 0.14, 0.24, 0xef4444, pinAnchors, clickableMeshes);
      addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, -0.18, 0.14, 0.24, 0x475569, pinAnchors, clickableMeshes);
      addComponentPin(group, comp.id, 'g', `${comp.label} G`, 0.18, 0.14, 0.24, 0x22c55e, pinAnchors, clickableMeshes);
      addComponentPin(group, comp.id, 'b', `${comp.label} B`, 0.54, 0.14, 0.24, 0x3b82f6, pinAnchors, clickableMeshes);
    } else {
      addComponentPin(group, comp.id, 'anode', `${comp.label} (+)`, -0.26, 0.14, 0.24, 0xef4444, pinAnchors, clickableMeshes);
      addComponentPin(group, comp.id, 'cathode', `${comp.label} (-)`, 0.26, 0.14, 0.24, 0x475569, pinAnchors, clickableMeshes);
    }

    // Burnout smoke particle system
    const smokeParticles: SmokeParticle[] = [];
    let flashTimer = 0;

    const triggerBurnEffect = () => {
      flashTimer = 0.28;
      light.color.setHex(0xffffff);
      light.intensity = 6;

      for (let i = 0; i < 16; i++) {
        const sMat = new THREE.MeshBasicMaterial({
          color: i < 5 ? 0xfbbf24 : 0x334155,
          transparent: true,
          opacity: 0.9,
        });
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.08 + Math.random() * 0.08, 8, 8), sMat);
        p.position.set(
          (Math.random() - 0.5) * 0.25,
          0.75 + Math.random() * 0.15,
          (Math.random() - 0.5) * 0.25
        );
        group.add(p);
        smokeParticles.push({
          mesh: p,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 1.4,
            1.4 + Math.random() * 1.6,
            (Math.random() - 0.5) * 1.4
          ),
          life: 1.0,
        });
      }
    };

    const update = (state: CircuitComponent['state'], dt: number, _elapsed: number, showLabels = true) => {
      // Animate smoke particles
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const sp = smokeParticles[i];
        sp.life -= dt * 0.85;
        if (sp.life <= 0) {
          group.remove(sp.mesh);
          sp.mesh.geometry.dispose();
          (sp.mesh.material as THREE.Material).dispose();
          smokeParticles.splice(i, 1);
        } else {
          sp.mesh.position.addScaledVector(sp.vel, dt);
          sp.mesh.scale.setScalar(1 + (1 - sp.life) * 2.2);
          (sp.mesh.material as THREE.MeshBasicMaterial).opacity = sp.life * 0.85;
        }
      }

      if (flashTimer > 0) {
        flashTimer -= dt;
        domeMat.color.setHex(0xffffff);
        domeMat.emissive.setHex(0xffffff);
        domeMat.emissiveIntensity = 8.0 * (flashTimer / 0.28);
        light.intensity = 5.0 * (flashTimer / 0.28);
        ledBadge.setVisible(false);
        return;
      }

      if (state.burnt) {
        domeMat.color.setHex(0x111827);
        domeMat.emissive.setHex(0x000000);
        domeMat.emissiveIntensity = 0;
        domeMat.opacity = 0.96;
        light.intensity = 0;
        ledBadge.setVisible(false);
        return;
      }

      if (isRgb) {
        const rgb = state.rgb ?? { r: 0, g: 0, b: 0 };
        const maxCh = Math.max(rgb.r, rgb.g, rgb.b);
        const col = new THREE.Color(
          0.18 + rgb.r * 0.82,
          0.18 + rgb.g * 0.82,
          0.18 + rgb.b * 0.82
        );
        domeMat.color.copy(col);
        domeMat.emissive.setRGB(rgb.r, rgb.g, rgb.b);
        domeMat.emissiveIntensity = maxCh * 3.8;
        light.color.setRGB(rgb.r, rgb.g, rgb.b);
        light.intensity = maxCh * 2.4;

        const isLit = maxCh > 0.02;
        ledBadge.setVisible(showLabels && isLit);
        if (showLabels && isLit) {
          const v = state.voltage ?? maxCh * 5;
          const ma = state.currentMa ?? Math.max(1, Math.round(maxCh * 14));
          const hexAccent = `#${new THREE.Color(
            Math.max(0.25, rgb.r),
            Math.max(0.25, rgb.g),
            Math.max(0.25, rgb.b)
          ).getHexString()}`;
          ledBadge.updateText(`${v.toFixed(1)}V · ${ma}mA`, hexAccent);
        }
      } else {
        const b = state.brightness ?? 0;
        domeMat.color.setHex(baseHex);
        domeMat.emissive.setHex(baseHex);
        domeMat.emissiveIntensity = 0.08 + b * 4.2;
        light.color.setHex(baseHex);
        light.intensity = b * 2.2;

        const isLit = b > 0.02;
        ledBadge.setVisible(showLabels && isLit);
        if (showLabels && isLit) {
          const v = state.voltage ?? b * 5;
          const ma = state.currentMa ?? Math.max(1, Math.round(b * 14));
          ledBadge.updateText(`${v.toFixed(1)}V · ${ma}mA`, ledBadgeAccent);
        }
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      triggerBurnEffect,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // 2. Resistors (220Ω, 1kΩ, 10kΩ)
  if (comp.type.startsWith('resistor-')) {
    addMountBase(1.4, 0.55, 0x0f172a);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.68, 16),
      new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.55 })
    );
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.34;
    body.castShadow = true;
    body.userData = { interactType: 'component', componentId: comp.id };
    group.add(body);
    clickableMeshes.push(body);

    // IEC Color Bands
    const bands =
      comp.type === 'resistor-220'
        ? [0xef4444, 0xef4444, 0x92400e, 0xeab308] // Red Red Brown Gold
        : comp.type === 'resistor-1k'
        ? [0x92400e, 0x0f172a, 0xef4444, 0xeab308] // Brown Black Red Gold
        : [0x92400e, 0x0f172a, 0xf97316, 0xeab308]; // Brown Black Orange Gold

    bands.forEach((hex, idx) => {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.156, 0.156, 0.065, 16),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4 })
      );
      band.rotation.z = Math.PI / 2;
      band.position.set(-0.2 + idx * 0.13, 0.34, 0);
      group.add(band);
    });

    // Horizontal leads to pins
    const wireLead = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8), PIN_METAL_MAT);
    wireLead.rotation.z = Math.PI / 2;
    wireLead.position.y = 0.34;
    group.add(wireLead);

    addComponentPin(group, comp.id, 'p1', `${comp.label} Pin 1`, -0.55, 0.16, 0, 0xf59e0b, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'p2', `${comp.label} Pin 2`, 0.55, 0.16, 0, 0xf59e0b, pinAnchors, clickableMeshes);

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update: () => {},
      dispose: () => {},
    };
  }

  // 3. Push Button & Slide Switch
  if (comp.type === 'button' || comp.type === 'switch') {
    const isSwitch = comp.type === 'switch';
    addMountBase(1.05, 0.95, 0x0f172a);

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.24, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.2 })
    );
    housing.position.y = 0.26;
    housing.castShadow = true;
    housing.userData = { interactType: 'component', componentId: comp.id };
    group.add(housing);
    clickableMeshes.push(housing);

    const capMat = new THREE.MeshStandardMaterial({
      color: isSwitch ? 0x06b6d4 : 0xef4444,
      emissive: isSwitch ? 0x06b6d4 : 0xef4444,
      emissiveIntensity: 0.15,
      roughness: 0.3,
    });

    const cap = new THREE.Mesh(
      isSwitch ? new THREE.BoxGeometry(0.24, 0.28, 0.32) : new THREE.CylinderGeometry(0.24, 0.26, 0.22, 20),
      capMat
    );
    cap.position.set(isSwitch ? -0.14 : 0, 0.48, 0);
    cap.castShadow = true;
    cap.userData = {
      interactType: isSwitch ? 'toggle-switch' : 'press-button',
      componentId: comp.id,
    };
    group.add(cap);
    clickableMeshes.push(cap);

    addComponentPin(group, comp.id, 'p1', `${comp.label} Pin 1`, -0.34, 0.14, 0.34, 0x38bdf8, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'p2', `${comp.label} Pin 2`, 0.34, 0.14, 0.34, 0x475569, pinAnchors, clickableMeshes);

    const update = (state: CircuitComponent['state'], dt: number) => {
      const active = Boolean(state.pressed);
      if (isSwitch) {
        const targetX = active ? 0.14 : -0.14;
        cap.position.x = THREE.MathUtils.lerp(cap.position.x, targetX, Math.min(1, dt * 18));
        capMat.emissiveIntensity = active ? 0.9 : 0.1;
      } else {
        const targetY = active ? 0.38 : 0.48;
        cap.position.y = THREE.MathUtils.lerp(cap.position.y, targetY, Math.min(1, dt * 24));
        capMat.emissiveIntensity = active ? 1.1 : 0.15;
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => {},
    };
  }

  // 4. Potentiometer (Rotary Knob)
  if (comp.type === 'potentiometer') {
    addMountBase(1.25, 1.15, 0x0f172a);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.44, 0.32, 24),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.2 })
    );
    body.position.y = 0.3;
    body.castShadow = true;
    body.userData = { interactType: 'component', componentId: comp.id };
    group.add(body);
    clickableMeshes.push(body);

    // Rotatable knob group
    const knobGroup = new THREE.Group();
    knobGroup.position.y = 0.56;

    const knobMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.31, 0.38, 24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.3 })
    );
    knobMesh.castShadow = true;
    knobMesh.userData = { interactType: 'potentiometer-knob', componentId: comp.id };
    knobGroup.add(knobMesh);
    clickableMeshes.push(knobMesh);

    // Bright cyan pointer stripe on top of knob
    const pointer = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 1.5 })
    );
    pointer.position.set(0, 0.195, -0.08);
    knobGroup.add(pointer);

    group.add(knobGroup);

    addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.36, 0.14, 0.44, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'wiper', `${comp.label} SIG`, 0, 0.14, 0.44, 0x22c55e, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, 0.36, 0.14, 0.44, 0x475569, pinAnchors, clickableMeshes);

    const potBadge = createTelemetryBadge(`${Math.round(comp.state.potValue ?? 512)}`, '#06b6d4', 1.35, 0.42);
    potBadge.sprite.position.set(0, 1.34, 0);
    group.add(potBadge.sprite);
    disposables.push(potBadge);

    const update = (state: CircuitComponent['state'], dt: number, _elapsed: number, showLabels = true) => {
      const val = state.potValue ?? 512;
      // Map 0..1023 to +135° .. -135°
      const targetRot = THREE.MathUtils.degToRad(135 - (val / 1023) * 270);
      knobGroup.rotation.y = THREE.MathUtils.lerp(knobGroup.rotation.y, targetRot, Math.min(1, dt * 14));
      potBadge.setVisible(showLabels);
      if (showLabels) {
        potBadge.updateText(`${Math.round(val)}`, '#06b6d4');
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // 5. Micro Servo Motor (SG90)
  if (comp.type === 'servo') {
    addMountBase(1.7, 1.15, 0x0f172a);

    // Translucent blue SG90 housing
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 0.65), bodyMat);
    body.position.y = 0.62;
    body.castShadow = true;
    body.userData = { interactType: 'component', componentId: comp.id };
    group.add(body);
    clickableMeshes.push(body);

    // Mounting ears
    const ears = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 0.65), bodyMat);
    ears.position.y = 0.85;
    group.add(ears);

    // Gear dome
    const gearDome = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.24, 18), bodyMat);
    gearDome.position.set(0.28, 1.18, 0);
    group.add(gearDome);

    // Rotating white horn pivot
    const hornPivot = new THREE.Group();
    hornPivot.position.set(0.28, 1.34, 0);

    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16), whiteMat);
    hornPivot.add(hub);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 0.22), whiteMat);
    arm.position.set(0.55, 0.02, 0);
    arm.castShadow = true;
    hornPivot.add(arm);

    // Tip accent marker (amber) so rotation angle is super clear
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.5 })
    );
    tip.position.set(1.1, 0.02, 0);
    hornPivot.add(tip);

    group.add(hornPivot);

    addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.45, 0.14, 0.44, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'sig', `${comp.label} SIG`, 0, 0.14, 0.44, 0xf59e0b, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, 0.45, 0.14, 0.44, 0x475569, pinAnchors, clickableMeshes);

    let currentAngle = comp.state.servoAngle ?? 0;

    const servoBadge = createTelemetryBadge(`${Math.round(currentAngle)}°`, '#38bdf8', 1.32, 0.42);
    servoBadge.sprite.position.set(0.28, 1.92, 0);
    group.add(servoBadge.sprite);
    disposables.push(servoBadge);

    const update = (state: CircuitComponent['state'], dt: number, _elapsed: number, showLabels = true) => {
      const target = Math.max(0, Math.min(180, state.servoAngle ?? 0));
      currentAngle = THREE.MathUtils.lerp(currentAngle, target, Math.min(1, dt * 9));
      hornPivot.rotation.y = THREE.MathUtils.degToRad(currentAngle);
      servoBadge.setVisible(showLabels);
      if (showLabels) {
        servoBadge.updateText(`${Math.round(currentAngle)}°`, '#38bdf8');
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // 6. Ultrasonic Distance Sensor (HC-SR04) + Draggable 3D Obstacle Cube + Sonar Waves
  if (comp.type === 'ultrasonic') {
    addMountBase(2.15, 0.95, 0x0f172a);

    // Blue PCB upright
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 0.92, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.15 })
    );
    pcb.position.set(0, 0.62, -0.1);
    pcb.castShadow = true;
    pcb.userData = { interactType: 'component', componentId: comp.id };
    group.add(pcb);
    clickableMeshes.push(pcb);

    // Dual metallic transducers
    const transGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.42, 24);
    const transMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.88 });
    const meshDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

    [-0.54, 0.54].forEach((tx) => {
      const t = new THREE.Mesh(transGeo, transMat);
      t.rotation.x = Math.PI / 2;
      t.position.set(tx, 0.64, -0.32);
      t.castShadow = true;
      group.add(t);

      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 18), meshDark);
      inner.rotation.x = Math.PI / 2;
      inner.position.set(tx, 0.64, -0.52);
      group.add(inner);
    });

    // Animated cyan sonar wave rings
    const sonarRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.27, 28), ringMat);
      ring.position.set(0, 0.64, -0.6);
      group.add(ring);
      sonarRings.push(ring);
    }

    // Draggable 3D Obstacle Cube in front of the sensor (-Z local direction)
    const distCmInit = comp.state.distanceCm ?? 35;
    const cmToUnits = (cm: number) => 0.9 + (Math.max(2, Math.min(200, cm)) / 200) * 4.5;

    const obstacleGroup = new THREE.Group();
    const obsMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.22,
        roughness: 0.35,
        metalness: 0.2,
      })
    );
    obsMesh.position.y = 0.5;
    obsMesh.castShadow = true;
    obsMesh.userData = {
      interactType: 'ultrasonic-obstacle',
      componentId: comp.id,
    };
    obstacleGroup.add(obsMesh);
    clickableMeshes.push(obsMesh);

    // Subtle distance guide line from sensor to obstacle
    const guideGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.6, -0.55),
      new THREE.Vector3(0, 0.6, -cmToUnits(distCmInit)),
    ]);
    const guideLine = new THREE.Line(
      guideGeo,
      new THREE.LineDashedMaterial({ color: 0x06b6d4, dashSize: 0.15, gapSize: 0.1, transparent: true, opacity: 0.6 })
    );
    guideLine.computeLineDistances();
    group.add(guideLine);

    obstacleGroup.position.set(0, 0, -cmToUnits(distCmInit));
    group.add(obstacleGroup);

    const getDistAccent = (cm: number) => (cm < 15 ? '#ef4444' : cm < 40 ? '#f59e0b' : '#06b6d4');
    const distBadge = createTelemetryBadge(`${Math.round(distCmInit)} cm`, getDistAccent(distCmInit), 1.55, 0.44);
    distBadge.sprite.position.set(0, 1.42, 0);
    obstacleGroup.add(distBadge.sprite);
    disposables.push(distBadge);

    // 4 Pins: VCC, TRIG, ECHO, GND
    addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.54, 0.14, 0.34, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'trig', `${comp.label} TRIG`, -0.18, 0.14, 0.34, 0x06b6d4, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'echo', `${comp.label} ECHO`, 0.18, 0.14, 0.34, 0xfacc15, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, 0.54, 0.14, 0.34, 0x475569, pinAnchors, clickableMeshes);

    const update = (state: CircuitComponent['state'], _dt: number, elapsed: number, showLabels = true) => {
      const distCm = state.distanceCm ?? 35;
      const targetZ = -cmToUnits(distCm);
      obstacleGroup.position.z = targetZ;

      distBadge.setVisible(showLabels);
      if (showLabels) {
        distBadge.updateText(`${Math.round(distCm)} cm`, getDistAccent(distCm));
      }

      const posAttr = guideLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(1, 0, 0.6, targetZ + 0.48);
      posAttr.needsUpdate = true;

      // Animate cyan sonar waves expanding toward the obstacle
      const maxSpan = Math.abs(targetZ) - 0.55;
      sonarRings.forEach((ring, i) => {
        const phase = (elapsed * 1.15 + i * 0.33) % 1;
        ring.position.z = -0.58 - phase * Math.max(0.4, maxSpan);
        const s = 0.6 + phase * 1.8;
        ring.scale.set(s, s, 1);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.65;
      });
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      obstacleMesh: obsMesh,
      update,
      dispose: () => {
        guideGeo.dispose();
        disposables.forEach((d) => d.dispose());
      },
    };
  }

  // 7. Piezo Buzzer
  if (comp.type === 'buzzer') {
    addMountBase(1.15, 1.05, 0x0f172a);

    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.42, 24),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.15 })
    );
    cyl.position.y = 0.35;
    cyl.castShadow = true;
    cyl.userData = { interactType: 'component', componentId: comp.id };
    group.add(cyl);
    clickableMeshes.push(cyl);

    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 })
    );
    hole.position.y = 0.56;
    group.add(hole);

    // Animated sound ring
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const waveRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 28), waveMat);
    waveRing.rotation.x = -Math.PI / 2;
    waveRing.position.y = 0.6;
    group.add(waveRing);

    addComponentPin(group, comp.id, 'pos', `${comp.label} (+)`, -0.28, 0.14, 0.4, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'neg', `${comp.label} (-)`, 0.28, 0.14, 0.4, 0x475569, pinAnchors, clickableMeshes);

    const update = (state: CircuitComponent['state'], _dt: number, elapsed: number) => {
      const freq = state.buzzerFreq ?? 0;
      if (freq > 0) {
        const phase = (elapsed * 4.2) % 1;
        const s = 1 + phase * 1.9;
        waveRing.scale.set(s, s, 1);
        waveRing.position.y = 0.6 + phase * 0.65;
        waveMat.opacity = (1 - phase) * 0.85;
      } else {
        waveMat.opacity = 0;
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => {},
    };
  }

  // 8. DC Gear Motor (Yellow TT Gearbox + Spinning Black & Yellow Spoked Wheel)
  if (comp.type === 'dc-motor') {
    addMountBase(2.1, 1.35, 0x0f172a);

    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.38,
      metalness: 0.08,
    });
    const metalCanMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.85,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
      metalness: 0.05,
    });

    // Yellow TT Gearbox Housing
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 0.56), yellowMat);
    gearbox.position.set(-0.22, 0.42, -0.06);
    gearbox.castShadow = true;
    gearbox.userData = { interactType: 'component', componentId: comp.id };
    group.add(gearbox);
    clickableMeshes.push(gearbox);

    // Cylindrical DC motor can attached to gearbox
    const motorCan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.58, 18), metalCanMat);
    motorCan.rotation.z = Math.PI / 2;
    motorCan.position.set(-0.98, 0.42, -0.06);
    motorCan.castShadow = true;
    motorCan.userData = { interactType: 'component', componentId: comp.id };
    group.add(motorCan);
    clickableMeshes.push(motorCan);

    // Motor rear end-cap (white nylon)
    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.23, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    );
    endCap.rotation.z = Math.PI / 2;
    endCap.position.set(-1.28, 0.42, -0.06);
    group.add(endCap);

    // White output shaft
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.52, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0.12, 0.42, -0.45);
    group.add(shaft);

    // Spinning Black & Yellow Spoked Wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0.12, 0.58, -0.72);

    // Black rubber tire rim
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.24, 24), tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    tire.userData = { interactType: 'component', componentId: comp.id };
    wheelGroup.add(tire);
    clickableMeshes.push(tire);

    // Yellow inner wheel dish
    const innerRim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.255, 20), yellowMat);
    innerRim.rotation.x = Math.PI / 2;
    wheelGroup.add(innerRim);

    // Dark recessed wheel cutouts + 6 yellow spokes for unmistakable spin visibility
    const cutoutMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const recess = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.265, 18), cutoutMat);
    recess.rotation.x = Math.PI / 2;
    wheelGroup.add(recess);

    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.09, 0.275), yellowMat);
      spoke.rotation.z = (i * Math.PI) / 3;
      wheelGroup.add(spoke);
    }

    // Center hub + high-contrast directional marker dot
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.29, 14), yellowMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);

    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.29),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 0.7 })
    );
    marker.position.set(0, 0.28, 0);
    wheelGroup.add(marker);

    group.add(wheelGroup);

    // Pins: in1, in2
    addComponentPin(group, comp.id, 'in1', `${comp.label} IN1 (+)`, -0.35, 0.14, 0.48, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'in2', `${comp.label} IN2 (-)`, 0.35, 0.14, 0.48, 0x38bdf8, pinAnchors, clickableMeshes);

    const update = (state: CircuitComponent['state'], dt: number) => {
      const speed = state.motorSpeed ?? 0; // -1..1 (>0 CW, <0 CCW)
      if (Math.abs(speed) > 0.01) {
        // Negative Z rotation = Clockwise when facing the wheel
        wheelGroup.rotation.z -= speed * 14.0 * dt;
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => {},
    };
  }

  // 9. L298N Dual H-Bridge Motor Driver
  if (comp.type === 'l298n') {
    addMountBase(2.85, 2.35, 0x0f172a);

    // Authentic Red L298N PCB
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.12, 2.1),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.18 })
    );
    pcb.position.set(0, 0.2, 0);
    pcb.castShadow = true;
    pcb.userData = { interactType: 'component', componentId: comp.id };
    group.add(pcb);
    clickableMeshes.push(pcb);

    // Black Aluminum Finned Heatsink
    const sinkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.78 });
    const sinkBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.75, 0.14), sinkMat);
    sinkBase.position.set(0, 0.62, -0.35);
    sinkBase.castShadow = true;
    sinkBase.userData = { interactType: 'component', componentId: comp.id };
    group.add(sinkBase);
    clickableMeshes.push(sinkBase);

    for (let f = -2; f <= 2; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.75, 0.42), sinkMat);
      fin.position.set(f * 0.22, 0.62, -0.54);
      fin.castShadow = true;
      group.add(fin);
    }

    // L298N Multiwatt IC Chip mounted against heatsink
    const icChip = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.48, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.25 })
    );
    icChip.position.set(0, 0.5, -0.2);
    group.add(icChip);

    // Dual Blue Screw Terminal Blocks (Left: OUT1/OUT2, Right: OUT3/OUT4, Top: VCC/GND)
    const termMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.15 });
    const leftTerm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.78), termMat);
    leftTerm.position.set(-1.05, 0.44, 0.05);
    leftTerm.castShadow = true;
    group.add(leftTerm);

    const rightTerm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.78), termMat);
    rightTerm.position.set(1.05, 0.44, 0.05);
    rightTerm.castShadow = true;
    group.add(rightTerm);

    const pwrTerm = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.4), termMat);
    pwrTerm.position.set(-0.52, 0.44, -0.82);
    pwrTerm.castShadow = true;
    group.add(pwrTerm);

    // Two electrolytic filter capacitors
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 });
    [-0.65, 0.65].forEach((cx) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 14), capMat);
      cap.position.set(cx, 0.42, 0.35);
      group.add(cap);
    });

    // Onboard Red Power Indicator LED
    const pwrLedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.1,
      roughness: 0.25,
    });
    const pwrLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), pwrLedMat);
    pwrLed.position.set(0.68, 0.3, -0.78);
    group.add(pwrLed);

    // Power Pins (top): vcc, gnd
    addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.72, 0.2, -0.86, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, -0.32, 0.2, -0.86, 0x475569, pinAnchors, clickableMeshes);

    // Motor A Output Pins (left): out1, out2
    addComponentPin(group, comp.id, 'out1', `${comp.label} OUT1`, -1.08, 0.24, -0.18, 0xf59e0b, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'out2', `${comp.label} OUT2`, -1.08, 0.24, 0.28, 0xfacc15, pinAnchors, clickableMeshes);

    // Motor B Output Pins (right): out3, out4
    addComponentPin(group, comp.id, 'out3', `${comp.label} OUT3`, 1.08, 0.24, -0.18, 0x22c55e, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'out4', `${comp.label} OUT4`, 1.08, 0.24, 0.28, 0x38bdf8, pinAnchors, clickableMeshes);

    // Logic Control Header (front): ena, in1, in2, in3, in4, enb
    const ctrlPins: [string, string, number, number][] = [
      ['ena', 'ENA', -0.9, 0x06b6d4],
      ['in1', 'IN1', -0.54, 0xf97316],
      ['in2', 'IN2', -0.18, 0xfacc15],
      ['in3', 'IN3', 0.18, 0x22c55e],
      ['in4', 'IN4', 0.54, 0x3b82f6],
      ['enb', 'ENB', 0.9, 0xa855f7],
    ];
    for (const [pKey, pLbl, px, pCol] of ctrlPins) {
      addComponentPin(group, comp.id, pKey, `${comp.label} ${pLbl}`, px, 0.2, 0.88, pCol, pinAnchors, clickableMeshes);
    }

    const update = (state: CircuitComponent['state']) => {
      pwrLedMat.emissiveIntensity = state.l298nPowered ? 3.2 : 0.08;
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => {},
    };
  }

  // 10. OLED 128x64 I2C Display (SSD1306) with crisp 256x128 CanvasTexture
  if (comp.type === 'oled128x64') {
    addMountBase(2.65, 1.95, 0x0f172a);

    // Dark navy/black SSD1306 breakout PCB
    const oledPcb = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.12, 1.72),
      new THREE.MeshStandardMaterial({ color: 0x0b1224, roughness: 0.42, metalness: 0.22 })
    );
    oledPcb.position.set(0, 0.2, 0);
    oledPcb.castShadow = true;
    oledPcb.userData = { interactType: 'component', componentId: comp.id };
    group.add(oledPcb);
    clickableMeshes.push(oledPcb);

    // 4 Corner mounting rings
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.3, metalness: 0.85 });
    [
      [-1.06, -0.72],
      [1.06, -0.72],
      [-1.06, 0.72],
      [1.06, 0.72],
    ].forEach(([rx, rz]) => {
      const mRing = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), ringMat);
      mRing.position.set(rx, 0.2, rz);
      group.add(mRing);
    });

    // Glossy black OLED glass module housing
    const oledGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.12, 0.16, 1.18),
      new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.15, metalness: 0.35 })
    );
    oledGlass.position.set(0, 0.34, -0.08);
    oledGlass.castShadow = true;
    oledGlass.userData = { interactType: 'component', componentId: comp.id };
    group.add(oledGlass);
    clickableMeshes.push(oledGlass);

    // Crisp 256x128 CanvasTexture (2x scale for logical 128x64 OLED coordinates)
    const oledCanvas = document.createElement('canvas');
    oledCanvas.width = 256;
    oledCanvas.height = 128;
    const octx = oledCanvas.getContext('2d')!;
    const oledTex = new THREE.CanvasTexture(oledCanvas);
    oledTex.anisotropy = 4;
    oledTex.minFilter = THREE.LinearFilter;
    oledTex.magFilter = THREE.NearestFilter;
    disposables.push(oledTex);

    const oledScreenMat = new THREE.MeshStandardMaterial({
      map: oledTex,
      emissive: 0x22d3ee,
      emissiveMap: oledTex,
      emissiveIntensity: 0.05,
      roughness: 0.15,
      metalness: 0.1,
    });
    const oledScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.97), oledScreenMat);
    oledScreen.rotation.x = -Math.PI / 2;
    oledScreen.position.set(0, 0.425, -0.08);
    group.add(oledScreen);

    let lastOledKey = '';
    const renderOled = (powered: boolean, version: number, commands: OledDrawCommand[]) => {
      const key = `${powered}|${version}|${commands.length}`;
      if (key === lastOledKey) return;
      lastOledKey = key;

      if (!powered) {
        octx.fillStyle = '#030712';
        octx.fillRect(0, 0, 256, 128);
        oledScreenMat.emissiveIntensity = 0.04;
      } else {
        octx.fillStyle = '#020617';
        octx.fillRect(0, 0, 256, 128);

        // Subtle pixel-grid sheen
        octx.strokeStyle = 'rgba(34, 211, 238, 0.06)';
        octx.lineWidth = 1;
        octx.strokeRect(1, 1, 254, 126);

        octx.strokeStyle = '#22d3ee';
        octx.fillStyle = '#67e8f9';
        octx.lineWidth = 2;
        octx.font = 'bold 16px "JetBrains Mono", monospace';
        octx.textBaseline = 'top';
        octx.textAlign = 'left';

        for (const cmd of commands) {
          if (cmd.op === 'text') {
            octx.fillText(cmd.text, cmd.x * 2, cmd.y * 2);
          } else if (cmd.op === 'rect') {
            octx.strokeRect(cmd.x * 2, cmd.y * 2, cmd.w * 2, cmd.h * 2);
          } else if (cmd.op === 'circle') {
            octx.beginPath();
            octx.arc(cmd.x * 2, cmd.y * 2, Math.max(1, cmd.r * 2), 0, Math.PI * 2);
            octx.stroke();
          } else if (cmd.op === 'line') {
            octx.beginPath();
            octx.moveTo(cmd.x1 * 2, cmd.y1 * 2);
            octx.lineTo(cmd.x2 * 2, cmd.y2 * 2);
            octx.stroke();
          }
        }
        oledScreenMat.emissiveIntensity = 1.25;
      }
      oledTex.needsUpdate = true;
    };

    renderOled(false, -1, []);

    // I2C 4-Pin Header: VCC, GND, SDA, SCL
    addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.6, 0.2, 0.72, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, -0.2, 0.2, 0.72, 0x475569, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'sda', `${comp.label} SDA`, 0.2, 0.2, 0.72, 0x06b6d4, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'scl', `${comp.label} SCL`, 0.6, 0.2, 0.72, 0xfacc15, pinAnchors, clickableMeshes);

    const update = (state: CircuitComponent['state']) => {
      renderOled(Boolean(state.oledPowered), state.oledVersion ?? 0, state.oledCommands ?? []);
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // 11. DHT11 Temperature & Humidity Sensor (Perforated Blue Housing)
  if (comp.type === 'dht11') {
    addMountBase(1.55, 1.25, 0x0f172a);

    // Small dark breakout PCB
    const dhtPcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.12, 0.96),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.2 })
    );
    dhtPcb.position.set(0, 0.2, 0);
    dhtPcb.castShadow = true;
    dhtPcb.userData = { interactType: 'component', componentId: comp.id };
    group.add(dhtPcb);
    clickableMeshes.push(dhtPcb);

    // Iconic perforated sky-blue DHT11 housing
    const dhtMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.12,
      roughness: 0.35,
      metalness: 0.1,
    });
    const dhtBody = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.92, 0.52), dhtMat);
    dhtBody.position.set(0, 0.72, -0.06);
    dhtBody.castShadow = true;
    dhtBody.userData = { interactType: 'component', componentId: comp.id };
    group.add(dhtBody);
    clickableMeshes.push(dhtBody);

    // Perforated ventilation grid (4x5 dark recessed slots on front face)
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x082f49, roughness: 0.85 });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.04), slotMat);
        slot.position.set(-0.34 + c * 0.17, 0.46 + r * 0.18, 0.21);
        group.add(slot);
      }
    }

    // Floating 3D telemetry badge (Temp & Humidity)
    const initTemp = Math.round(comp.state.temperature ?? 24);
    const initHum = Math.round(comp.state.humidity ?? 55);
    const dhtBadge = createTelemetryBadge(`${initTemp}°C · ${initHum}%`, '#38bdf8', 1.8, 0.44);
    dhtBadge.sprite.position.set(0, 1.52, -0.06);
    group.add(dhtBadge.sprite);
    disposables.push(dhtBadge);

    // 3 Pins: VCC, DATA, GND
    addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.36, 0.18, 0.4, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'data', `${comp.label} DATA`, 0, 0.18, 0.4, 0x06b6d4, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, 0.36, 0.18, 0.4, 0x475569, pinAnchors, clickableMeshes);

    const update = (state: CircuitComponent['state'], _dt: number, _elapsed: number, showLabels = true) => {
      const temp = Math.round(state.temperature ?? 24);
      const hum = Math.round(state.humidity ?? 55);
      dhtBadge.setVisible(showLabels);
      if (showLabels) {
        const accent = temp >= 35 ? '#f97316' : temp <= 12 ? '#60a5fa' : '#38bdf8';
        dhtBadge.updateText(`${temp}°C · ${hum}%`, accent);
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // 12. LDR Photoresistor + Draggable 3D Sun/Flashlight Orb
  if (comp.type === 'ldr') {
    addMountBase(1.4, 1.25, 0x0f172a);

    // Compact sensor breakout PCB
    const ldrPcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.12, 0.96),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.45, metalness: 0.2 })
    );
    ldrPcb.position.set(0, 0.2, 0);
    ldrPcb.castShadow = true;
    ldrPcb.userData = { interactType: 'component', componentId: comp.id };
    group.add(ldrPcb);
    clickableMeshes.push(ldrPcb);

    // Procedural serpentine CdS photoresistor disc texture
    const ldrCanvas = document.createElement('canvas');
    ldrCanvas.width = 128;
    ldrCanvas.height = 128;
    const lctx = ldrCanvas.getContext('2d')!;
    lctx.fillStyle = '#e7dcc8';
    lctx.fillRect(0, 0, 128, 128);
    // Serpentine cadmium-sulfide track
    lctx.strokeStyle = '#c2410c';
    lctx.lineWidth = 7;
    lctx.lineCap = 'round';
    lctx.lineJoin = 'round';
    lctx.beginPath();
    lctx.moveTo(22, 26);
    lctx.lineTo(106, 26);
    lctx.lineTo(106, 44);
    lctx.lineTo(22, 44);
    lctx.lineTo(22, 64);
    lctx.lineTo(106, 64);
    lctx.lineTo(106, 84);
    lctx.lineTo(22, 84);
    lctx.lineTo(22, 102);
    lctx.lineTo(106, 102);
    lctx.stroke();
    // Subtle metallic rim
    lctx.strokeStyle = '#94a3b8';
    lctx.lineWidth = 6;
    lctx.beginPath();
    lctx.arc(64, 64, 58, 0, Math.PI * 2);
    lctx.stroke();

    const ldrTex = new THREE.CanvasTexture(ldrCanvas);
    disposables.push(ldrTex);

    const ldrDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.14, 24),
      [
        new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.55 }),
        new THREE.MeshStandardMaterial({ map: ldrTex, roughness: 0.35 }),
        new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.55 }),
      ]
    );
    ldrDisc.position.set(0, 0.44, -0.06);
    ldrDisc.castShadow = true;
    ldrDisc.userData = { interactType: 'component', componentId: comp.id };
    group.add(ldrDisc);
    clickableMeshes.push(ldrDisc);

    // Vertical metallic leads under disc
    [-0.12, 0.12].forEach((lx) => {
      const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), PIN_METAL_MAT);
      lead.position.set(lx, 0.3, -0.06);
      group.add(lead);
    });

    // Draggable 3D Sun / Flashlight Orb above the LDR
    const lightToOrbY = (lvl: number) => 3.85 - (Math.max(0, Math.min(1023, lvl)) / 1023) * 2.8;
    const initLight = comp.state.lightLevel ?? 512;

    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, lightToOrbY(initLight), -0.06);

    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    const orbCore = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), orbMat);
    orbCore.userData = {
      interactType: 'ldr-light-orb',
      componentId: comp.id,
    };
    orbGroup.add(orbCore);
    clickableMeshes.push(orbCore);

    const orbHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const orbHalo = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), orbHaloMat);
    orbGroup.add(orbHalo);

    const orbLight = new THREE.PointLight(0xfde047, 1.8, 5.5);
    orbGroup.add(orbLight);

    const ldrBadge = createTelemetryBadge(`☀ ${Math.round(initLight)}`, '#facc15', 1.45, 0.42);
    ldrBadge.sprite.position.set(0, 0.68, 0);
    orbGroup.add(ldrBadge.sprite);
    disposables.push(ldrBadge);

    group.add(orbGroup);

    // Vertical dashed light-beam guide line from orb to LDR disc
    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.52, -0.06),
      new THREE.Vector3(0, lightToOrbY(initLight) - 0.3, -0.06),
    ]);
    const rayLine = new THREE.Line(
      rayGeo,
      new THREE.LineDashedMaterial({ color: 0xfacc15, dashSize: 0.14, gapSize: 0.1, transparent: true, opacity: 0.65 })
    );
    rayLine.computeLineDistances();
    group.add(rayLine);
    disposables.push(rayGeo);

    // 3 Pins: VCC, SIG, GND
    addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.36, 0.18, 0.4, 0xef4444, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'sig', `${comp.label} SIG`, 0, 0.18, 0.4, 0xfacc15, pinAnchors, clickableMeshes);
    addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, 0.36, 0.18, 0.4, 0x475569, pinAnchors, clickableMeshes);

    const update = (state: CircuitComponent['state'], _dt: number, elapsed: number, showLabels = true) => {
      const lvl = Math.max(0, Math.min(1023, state.lightLevel ?? 512));
      const targetY = lightToOrbY(lvl);
      orbGroup.position.y = targetY;

      const norm = lvl / 1023;
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.06;
      orbHalo.scale.setScalar((0.85 + norm * 0.45) * pulse);
      orbMat.emissiveIntensity = 1.0 + norm * 2.6;
      orbLight.intensity = 0.5 + norm * 2.5;

      const posAttr = rayLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(1, 0, Math.max(0.55, targetY - 0.3), -0.06);
      posAttr.needsUpdate = true;

      ldrBadge.setVisible(showLabels);
      if (showLabels) {
        ldrBadge.updateText(`☀ ${Math.round(lvl)}`, norm > 0.65 ? '#fde047' : norm > 0.3 ? '#f59e0b' : '#94a3b8');
      }
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // 13. 7-Segment LED Display (Common Cathode: a..g, dp, gnd)
  if (comp.type === 'seven-seg') {
    addMountBase(2.15, 2.55, 0x0f172a);

    // Authentic dark housing
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.32, 1.96),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.2 })
    );
    housing.position.set(0, 0.3, 0);
    housing.castShadow = true;
    housing.userData = { interactType: 'component', componentId: comp.id };
    group.add(housing);
    clickableMeshes.push(housing);

    // Jet-black display face
    const face = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.04, 1.78),
      new THREE.MeshStandardMaterial({ color: 0x060911, roughness: 0.25, metalness: 0.15 })
    );
    face.position.set(0, 0.465, 0);
    face.userData = { interactType: 'component', componentId: comp.id };
    group.add(face);
    clickableMeshes.push(face);

    const makeSegMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0x3b1218,
        emissive: 0xff1e2d,
        emissiveIntensity: 0.04,
        roughness: 0.25,
      });

    const segMats: Record<keyof SevenSegSegments, THREE.MeshStandardMaterial> = {
      a: makeSegMat(),
      b: makeSegMat(),
      c: makeSegMat(),
      d: makeSegMat(),
      e: makeSegMat(),
      f: makeSegMat(),
      g: makeSegMat(),
      dp: makeSegMat(),
    };

    const hGeo = new THREE.BoxGeometry(0.64, 0.045, 0.13);
    const vGeo = new THREE.BoxGeometry(0.13, 0.045, 0.58);
    const dpGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.045, 16);
    disposables.push(hGeo, vGeo, dpGeo);

    const addSeg = (key: keyof SevenSegSegments, geo: THREE.BufferGeometry, x: number, z: number) => {
      const m = new THREE.Mesh(geo, segMats[key]);
      m.position.set(x, 0.49, z);
      group.add(m);
    };

    // Classic 7-segment figure-8 geometry (shifted slightly left so DP fits on bottom-right)
    const ox = -0.08;
    addSeg('a', hGeo, ox, -0.68);
    addSeg('g', hGeo, ox, 0.0);
    addSeg('d', hGeo, ox, 0.68);
    addSeg('f', vGeo, ox - 0.36, -0.34);
    addSeg('b', vGeo, ox + 0.36, -0.34);
    addSeg('e', vGeo, ox - 0.36, 0.34);
    addSeg('c', vGeo, ox + 0.36, 0.34);
    addSeg('dp', dpGeo, ox + 0.58, 0.68);

    const segLight = new THREE.PointLight(0xff1e2d, 0, 3.6);
    segLight.position.set(0, 0.95, 0);
    group.add(segLight);

    // Top row pins: a, b, c, d, e
    const topPins: [string, string, number, number][] = [
      ['a', 'A', -0.72, 0xef4444],
      ['b', 'B', -0.36, 0xf97316],
      ['c', 'C', 0.0, 0xfacc15],
      ['d', 'D', 0.36, 0x22c55e],
      ['e', 'E', 0.72, 0x06b6d4],
    ];
    for (const [k, lbl, px, col] of topPins) {
      addComponentPin(group, comp.id, k, `${comp.label} ${lbl}`, px, 0.16, -1.12, col, pinAnchors, clickableMeshes);
    }

    // Bottom row pins: f, g, dp, gnd
    const botPins: [string, string, number, number][] = [
      ['f', 'F', -0.54, 0x3b82f6],
      ['g', 'G', -0.18, 0xa855f7],
      ['dp', 'DP', 0.18, 0xec4899],
      ['gnd', 'GND', 0.54, 0x475569],
    ];
    for (const [k, lbl, px, col] of botPins) {
      addComponentPin(group, comp.id, k, `${comp.label} ${lbl}`, px, 0.16, 1.12, col, pinAnchors, clickableMeshes);
    }

    const keys: (keyof SevenSegSegments)[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];
    const update = (state: CircuitComponent['state']) => {
      const segs = state.segments;
      let totalLit = 0;
      for (const k of keys) {
        const v = segs ? Math.max(0, Math.min(1, segs[k] ?? 0)) : 0;
        totalLit += v;
        const mat = segMats[k];
        if (v > 0.05) {
          mat.color.setHex(0xff3b4b);
          mat.emissiveIntensity = 0.6 + v * 3.0;
        } else {
          mat.color.setHex(0x3b1218);
          mat.emissiveIntensity = 0.04;
        }
      }
      segLight.intensity = Math.min(2.2, totalLit * 0.32);
    };

    return {
      id: comp.id,
      type: comp.type,
      group,
      pinAnchors,
      clickableMeshes,
      update,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // 14. 16x2 Character LCD Display (LCD1602) with dynamic CanvasTexture
  addMountBase(3.6, 1.85, 0x0f172a);

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(3.45, 0.12, 1.65),
    new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.45, metalness: 0.15 })
  );
  pcb.position.set(0, 0.2, 0);
  pcb.castShadow = true;
  pcb.userData = { interactType: 'component', componentId: comp.id };
  group.add(pcb);
  clickableMeshes.push(pcb);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(2.95, 0.28, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.25 })
  );
  bezel.position.set(0, 0.36, -0.05);
  bezel.castShadow = true;
  bezel.userData = { interactType: 'component', componentId: comp.id };
  group.add(bezel);
  clickableMeshes.push(bezel);

  // Dynamic 512x192 CanvasTexture for crisp 16x2 monospace display
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const lcdTex = new THREE.CanvasTexture(canvas);
  lcdTex.anisotropy = 4;
  disposables.push(lcdTex);

  const screenMat = new THREE.MeshStandardMaterial({
    map: lcdTex,
    emissive: 0x22c55e,
    emissiveMap: lcdTex,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 0.92), screenMat);
  screenMesh.rotation.x = -Math.PI / 2;
  screenMesh.position.set(0, 0.505, -0.05);
  group.add(screenMesh);

  let lastRenderedKey = '';
  const renderLcdCanvas = (powered: boolean, lines: [string, string]) => {
    const key = `${powered}|${lines[0]}|${lines[1]}`;
    if (key === lastRenderedKey) return;
    lastRenderedKey = key;

    if (!powered) {
      ctx.fillStyle = '#0f291e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      screenMat.emissiveIntensity = 0.08;
    } else {
      // Classic bright backlit green-cyan LCD1602 glow
      const grad = ctx.createLinearGradient(0, 0, 512, 192);
      grad.addColorStop(0, '#4ade80');
      grad.addColorStop(1, '#22d3ee');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle 16x2 character cell grid
      ctx.fillStyle = 'rgba(0, 30, 20, 0.08)';
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 16; c++) {
          ctx.fillRect(16 + c * 30, 24 + r * 78, 25, 62);
        }
      }

      ctx.fillStyle = '#052e16';
      ctx.font = 'bold 42px "JetBrains Mono", monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      const l0 = (lines[0] ?? '').slice(0, 16);
      const l1 = (lines[1] ?? '').slice(0, 16);
      for (let i = 0; i < l0.length; i++) {
        ctx.fillText(l0[i], 18 + i * 30, 56);
      }
      for (let i = 0; i < l1.length; i++) {
        ctx.fillText(l1[i], 18 + i * 30, 134);
      }
      screenMat.emissiveIntensity = 0.9;
    }
    lcdTex.needsUpdate = true;
  };

  renderLcdCanvas(false, ['                ', '                ']);

  // Simplified I2C-style 4-pin header on LCD1602 (VCC, GND, SDA/DATA, SCL/CLK)
  addComponentPin(group, comp.id, 'vcc', `${comp.label} VCC`, -0.9, 0.2, 0.72, 0xef4444, pinAnchors, clickableMeshes);
  addComponentPin(group, comp.id, 'gnd', `${comp.label} GND`, -0.3, 0.2, 0.72, 0x475569, pinAnchors, clickableMeshes);
  addComponentPin(group, comp.id, 'sda', `${comp.label} SDA`, 0.3, 0.2, 0.72, 0x06b6d4, pinAnchors, clickableMeshes);
  addComponentPin(group, comp.id, 'scl', `${comp.label} SCL`, 0.9, 0.2, 0.72, 0xfacc15, pinAnchors, clickableMeshes);

  const update = (state: CircuitComponent['state']) => {
    renderLcdCanvas(Boolean(state.lcdPowered), state.lcdLines ?? ['                ', '                ']);
  };

  return {
    id: comp.id,
    type: comp.type,
    group,
    pinAnchors,
    clickableMeshes,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
