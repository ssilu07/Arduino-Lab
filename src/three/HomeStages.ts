/** 3D scenes for the home-automation projects: water tank, automatic fan and door lock. */

import * as THREE from 'three';
import { CircuitComponent } from '../types/circuit';
import type { StageTelemetry } from './ProjectStage3D';
import { tankLevelPercent } from '../engine/waterTank';

export interface HomeStageFrame {
  state: (componentId: string) => CircuitComponent['state'];
  isRunning: boolean;
  dt: number;
  elapsed: number;
}

export interface HomeStage {
  update: (frame: HomeStageFrame) => Omit<StageTelemetry, 'projectId'>;
  dispose?: () => void;
}

type HomeStageBuilder = (root: THREE.Group, interactive: THREE.Object3D[]) => HomeStage;

const standard = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

const glow = (color: number, emissiveIntensity = 0.1) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity });

function add(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cylinder = (r: number, h: number, segments = 32) => new THREE.CylinderGeometry(r, r, h, segments);

/** Moves smoothly towards a target, whatever the frame rate. */
const ease = (from: number, to: number, speed: number, dt: number) =>
  THREE.MathUtils.lerp(from, to, Math.min(1, dt * speed));

/** A text sign that is redrawn only when its text changes. */
function createSign(parent: THREE.Object3D, width: number, height: number, x: number, y: number, z: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  add(parent, box(width + 0.24, height + 0.24, 0.18), standard(0x0f172a), x, y, z - 0.1);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture }));
  screen.position.set(x, y, z);
  parent.add(screen);

  let shown = '';
  return {
    draw(lines: string[], color: string) {
      const key = `${color}|${lines.join('|')}`;
      if (!ctx || key === shown) return;
      shown = key;
      ctx.fillStyle = '#04121f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      const row = canvas.height / lines.length;
      ctx.font = `bold ${Math.min(50, Math.floor(row * 0.62))}px monospace`;
      lines.forEach((line, i) => ctx.fillText(line, 22, row * (i + 0.5), canvas.width - 44));
      texture.needsUpdate = true;
    },
    dispose: () => texture.dispose(),
  };
}

// ─── WATER TANK ─────────────────────────────────────────────────────────────

const buildWaterTank: HomeStageBuilder = (root, interactive) => {
  const TANK = { x: -1.1, z: -0.6, bottom: 1.95, height: 3, radius: 1.45 };

  // Roof stand
  const steel = standard(0x64748b, { metalness: 0.6, roughness: 0.35 });
  for (const lx of [-1, 1]) {
    for (const lz of [-1, 1]) add(root, box(0.16, 1.5, 0.16), steel, TANK.x + lx, 1.05, TANK.z + lz);
  }
  add(root, box(3, 0.14, 3), steel, TANK.x, 1.86, TANK.z);

  // Water sits inside a see-through tank; both can be dragged up and down
  const water = add(
    root,
    cylinder(TANK.radius - 0.08, TANK.height),
    standard(0x0ea5e9, { transparent: true, opacity: 0.78, emissive: 0x0369a1, emissiveIntensity: 0.45 }),
    TANK.x,
    TANK.bottom,
    TANK.z
  );
  const glass = add(
    root,
    cylinder(TANK.radius, TANK.height),
    standard(0x94a3b8, { transparent: true, opacity: 0.2, depthWrite: false }),
    TANK.x,
    TANK.bottom + TANK.height / 2,
    TANK.z
  );
  glass.castShadow = false;
  for (const mesh of [water, glass]) {
    mesh.userData = { interactType: 'stage-car' };
    interactive.push(mesh);
  }

  // 30% and 90% marks
  for (const [percent, color] of [[30, 0xf59e0b], [90, 0x22c55e]]) {
    const ring = add(root, new THREE.TorusGeometry(TANK.radius + 0.02, 0.035, 8, 48), glow(color, 0.8), TANK.x, TANK.bottom + (percent / 100) * TANK.height, TANK.z);
    ring.rotation.x = Math.PI / 2;
  }

  // Lid with the ultrasonic sensor looking down
  const lidY = TANK.bottom + TANK.height + 0.12;
  add(root, box(3, 0.1, 0.55), standard(0x1e293b), TANK.x, lidY, TANK.z);
  add(root, box(0.95, 0.12, 0.42), standard(0x0369a1), TANK.x, lidY - 0.1, TANK.z);
  for (const ex of [-0.24, 0.24]) add(root, cylinder(0.15, 0.2, 18), steel, TANK.x + ex, lidY - 0.24, TANK.z);

  // Ground pump and the pipe that feeds the tank
  const pump = add(root, cylinder(0.48, 1.05, 24), standard(0x2563eb, { metalness: 0.4 }), 3.3, 0.85, 0.3);
  pump.rotation.z = Math.PI / 2;
  const impeller = new THREE.Group();
  impeller.position.set(2.7, 0.85, 0.3);
  for (let i = 0; i < 3; i++) {
    const blade = add(impeller, box(0.07, 0.78, 0.14), standard(0xfacc15), 0, 0, 0);
    blade.rotation.x = (i * Math.PI) / 3;
  }
  root.add(impeller);
  const pipe = glow(0x38bdf8, 0.05);
  add(root, cylinder(0.13, 4.6, 16), pipe, 3.3, 3.1, -0.6);
  add(root, box(3.6, 0.24, 0.24), pipe, 1.6, 5.4, -0.6);
  const stream = add(root, cylinder(0.11, 1, 14), glow(0x7dd3fc, 0.7), -0.1, 4, -0.6);

  const alarm = glow(0xef4444, 0.1);
  add(root, new THREE.SphereGeometry(0.28, 20, 20), alarm, 3.7, 2.1, 1.6);
  add(root, cylinder(0.08, 1.6, 12), steel, 3.7, 1.1, 1.6);

  const sign = createSign(root, 3.6, 1, -1.1, 1.05, 2.4);
  let level = 0;
  let spin = 0;

  return {
    update({ state, isRunning, dt, elapsed }) {
      const percent = tankLevelPercent(state('us_tank').distanceCm ?? 25);
      const speed = isRunning ? Math.abs(state('motor_pump').motorSpeed ?? 0) : 0;
      const beeping = isRunning && (state('buz_tank').buzzerFreq ?? 0) > 0;
      const pumping = speed > 0.05;

      level = ease(level, percent, 6, dt);
      const height = Math.max(0.02, level / 100);
      water.scale.y = height;
      water.position.y = TANK.bottom + (height * TANK.height) / 2;

      spin += speed * dt * 14;
      impeller.rotation.x = spin;
      pipe.emissiveIntensity = pumping ? 0.7 + 0.3 * Math.sin(elapsed * 10) : 0.05;

      const surface = TANK.bottom + height * TANK.height;
      stream.visible = pumping;
      stream.scale.y = Math.max(0.05, 5.4 - surface);
      stream.position.y = (5.4 + surface) / 2;
      alarm.emissiveIntensity = beeping ? 3 : 0.1;

      sign.draw([`WATER  ${percent}%`, pumping ? 'PUMP: ON' : 'PUMP: OFF'], percent <= 15 || percent >= 95 ? '#f87171' : '#67e8f9');
      return {
        primaryLabel: 'Water Level',
        primaryValue: `${percent}%`,
        secondaryLabel: 'Pump',
        secondaryValue: pumping ? 'ON (FILLING)' : 'OFF',
      };
    },
    dispose: sign.dispose,
  };
};

// ─── AUTOMATIC FAN ──────────────────────────────────────────────────────────

const buildAutomaticFan: HomeStageBuilder = (root) => {
  // Room corner
  add(root, box(9.6, 5.2, 0.2), standard(0x334155, { roughness: 0.9 }), 0, 2.9, -3.6);
  add(root, box(9.6, 0.05, 6.8), standard(0x78503a, { roughness: 0.85 }), 0, 0.33, -0.2);

  // Window: the sky outside turns from cool blue to hot orange
  const sky = glow(0x38bdf8, 0.6);
  add(root, box(2.3, 1.9, 0.06), sky, 2.9, 3.4, -3.46);
  const frame = standard(0xe2e8f0);
  add(root, box(2.5, 0.12, 0.14), frame, 2.9, 3.4, -3.4);
  add(root, box(0.12, 2.1, 0.14), frame, 2.9, 3.4, -3.4);

  // Pedestal fan
  const FAN = { x: -1.3, y: 3.1, z: -0.4 };
  const metal = standard(0xcbd5e1, { metalness: 0.7, roughness: 0.3 });
  add(root, cylinder(0.95, 0.16), standard(0x1e293b), FAN.x, 0.43, FAN.z);
  add(root, cylinder(0.1, 2.6, 16), metal, FAN.x, 1.75, FAN.z);
  const motor = add(root, cylinder(0.38, 0.75, 24), standard(0x0f172a), FAN.x, FAN.y, FAN.z - 0.2);
  motor.rotation.x = Math.PI / 2;

  const blades = new THREE.Group();
  blades.position.set(FAN.x, FAN.y, FAN.z + 0.35);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    const blade = add(arm, box(0.62, 1.15, 0.05), standard(0x06b6d4, { roughness: 0.3 }), 0, 0.75, 0);
    blade.rotation.y = 0.35;
    blades.add(arm);
  }
  root.add(blades);
  const hub = add(root, cylinder(0.24, 0.2, 24), metal, FAN.x, FAN.y, FAN.z + 0.4);
  hub.rotation.x = Math.PI / 2;
  add(root, new THREE.TorusGeometry(1.5, 0.05, 10, 56), metal, FAN.x, FAN.y, FAN.z + 0.35);

  // Streamers that lift in the wind
  const ribbons: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const ribbon = new THREE.Group();
    ribbon.position.set(FAN.x - 0.7 + i * 0.7, FAN.y - 1.5, FAN.z + 0.45);
    add(ribbon, box(0.12, 1, 0.03), glow([0xf472b6, 0xfacc15, 0x4ade80][i], 0.4), 0, -0.5, 0);
    root.add(ribbon);
    ribbons.push(ribbon);
  }

  // Wall thermometer
  add(root, box(0.62, 2.5, 0.1), standard(0xf8fafc), -4, 3.3, -3.44);
  const mercury = glow(0xef4444, 0.8);
  const bar = add(root, cylinder(0.12, 1, 16), mercury, -4, 2.4, -3.3);
  add(root, new THREE.SphereGeometry(0.21, 18, 18), mercury, -4, 2.3, -3.3);

  const sign = createSign(root, 3.2, 1.1, 2.6, 1.15, 1.8);
  const cool = new THREE.Color(0x38bdf8);
  const hot = new THREE.Color(0xf97316);
  let turning = 0;

  return {
    update({ state, isRunning, dt, elapsed }) {
      const temp = Math.round(state('dht_fan').temperature ?? 24);
      const target = isRunning ? (state('motor_fan').motorSpeed ?? 0) : 0;
      // A real fan takes a moment to speed up and slow down
      turning = ease(turning, target, 2, dt);
      blades.rotation.z -= turning * dt * 16;
      ribbons.forEach((ribbon, i) => {
        ribbon.rotation.x = -Math.abs(turning) * (1.15 + 0.16 * Math.sin(elapsed * 13 + i * 2));
      });

      const heat = THREE.MathUtils.clamp((temp - 18) / 27, 0, 1);
      sky.color.copy(cool).lerp(hot, heat);
      sky.emissive.copy(sky.color);
      const height = 0.15 + 1.75 * THREE.MathUtils.clamp(temp / 50, 0, 1);
      bar.scale.y = height;
      bar.position.y = 2.35 + height / 2;

      const percent = Math.round(Math.abs(target) * 100);
      const fan = percent > 0 ? `${percent}%` : 'OFF';
      sign.draw([`TEMP ${temp} C`, `FAN  ${fan}`], percent > 0 ? '#67e8f9' : '#94a3b8');
      return { primaryLabel: 'Room Temp', primaryValue: `${temp}°C`, secondaryLabel: 'Fan Speed', secondaryValue: fan };
    },
    dispose: sign.dispose,
  };
};

// ─── DOOR LOCK ──────────────────────────────────────────────────────────────

const DOOR_KEYS = ['btn_k1', 'btn_k2', 'btn_k3'];

const buildDoorLock: HomeStageBuilder = (root, interactive) => {
  const DOOR = { x: -2, z: -1.6, width: 2.5, height: 4.4 };

  // House front around the door opening
  const wall = standard(0x475569, { roughness: 0.9 });
  const top = DOOR.height + 0.3;
  add(root, box(2.05, 5.4, 0.35), wall, -4.35, 3, DOOR.z);
  add(root, box(6.1, 5.4, 0.35), wall, 2.3, 3, DOOR.z);
  add(root, box(DOOR.width + 0.1, 5.7 - top, 0.35), wall, DOOR.x, (5.7 + top) / 2, DOOR.z);
  // Warm light inside, seen when the door opens
  const inside = glow(0xfbbf24, 0.25);
  add(root, box(DOOR.width, DOOR.height, 0.05), inside, DOOR.x, 0.3 + DOOR.height / 2, DOOR.z - 0.6);
  add(root, box(DOOR.width, 0.06, 1), standard(0x7f1d1d), DOOR.x, 0.34, DOOR.z + 0.9);

  // The door turns on its left edge
  const hinge = new THREE.Group();
  hinge.position.set(DOOR.x - DOOR.width / 2, 0.3 + DOOR.height / 2, DOOR.z);
  add(hinge, box(DOOR.width, DOOR.height, 0.16), standard(0x92400e), DOOR.width / 2, 0, 0);
  for (const py of [-1.05, 1.05]) add(hinge, box(1.7, 1.6, 0.05), standard(0xb45309), DOOR.width / 2, py, 0.1);
  add(hinge, new THREE.SphereGeometry(0.13, 18, 18), standard(0xfacc15, { metalness: 0.8, roughness: 0.25 }), DOOR.width - 0.28, 0, 0.2);
  root.add(hinge);

  // Large keypad
  add(root, box(4.5, 3.9, 0.3), standard(0x0f172a, { metalness: 0.4 }), 2.3, 2.75, -1.2);
  const sign = createSign(root, 3.8, 1.15, 2.3, 3.75, -0.92);
  const lamp = glow(0xef4444, 1.2);
  add(root, new THREE.SphereGeometry(0.16, 18, 18), lamp, 2.3, 2.85, -0.98);

  const labels: THREE.Texture[] = [];
  const keys = DOOR_KEYS.map((id, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 92px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 64, 70);
    }
    const map = new THREE.CanvasTexture(canvas);
    labels.push(map);
    const mesh = add(root, box(1.1, 1.1, 0.35), new THREE.MeshStandardMaterial({ map, roughness: 0.4 }), 2.3 + (i - 1) * 1.35, 1.75, -0.9);
    mesh.userData = { interactType: 'stage-button', componentId: id };
    interactive.push(mesh);
    return mesh;
  });
  let angle = 0;

  return {
    update({ state, isRunning, dt }) {
      const servo = state('servo_door').servoAngle ?? 0;
      angle = ease(angle, servo, 5, dt);
      hinge.rotation.y = -THREE.MathUtils.degToRad(angle);
      const open = servo > 45;
      lamp.color.setHex(open ? 0x22c55e : 0xef4444);
      lamp.emissive.copy(lamp.color);
      inside.emissiveIntensity = 0.25 + angle / 90;

      keys.forEach((key, i) => {
        key.position.z = ease(key.position.z, state(DOOR_KEYS[i]).pressed ? -1.05 : -0.9, 20, dt);
      });
      const lines = isRunning ? state('lcd_door').lcdLines : undefined;
      sign.draw(lines ? [...lines] : ['PRESS RUN', ''], open ? '#4ade80' : '#67e8f9');
      return {
        primaryLabel: 'Door',
        primaryValue: open ? 'OPEN (90°)' : 'LOCKED (0°)',
        secondaryLabel: 'Secret Code',
        secondaryValue: '1 - 3 - 2 - 1',
      };
    },
    dispose() {
      sign.dispose();
      labels.forEach((texture) => texture.dispose());
    },
  };
};

export const HOME_STAGES: Record<string, HomeStageBuilder | undefined> = {
  'water-tank-alarm': buildWaterTank,
  'automatic-temperature-fan': buildAutomaticFan,
  'password-door-lock': buildDoorLock,
};
