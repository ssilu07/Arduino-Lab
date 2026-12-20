/**
 * ArduinoBoardMesh.ts
 * Procedural 3D Arduino Uno R3 board with authentic Teal-Blue PCB (#00878F),
 * silver USB-B port, black DC barrel jack, ATmega328P DIP IC, metallic Reset button,
 * glowing Green ON LED, Yellow L (Pin 13) LED, and clickable female header pins.
 */

import * as THREE from 'three';
import { ArduinoPinId, PWM_PINS } from '../types/circuit';

export const PIN_HIT_LAYER = 1;

export interface PinAnchor {
  pinRef: string;
  label: string;
  mesh: THREE.Mesh;
  worldPos: THREE.Vector3;
}

export interface ArduinoBoardRig {
  group: THREE.Group;
  pinAnchors: Map<string, PinAnchor>;
  clickableMeshes: THREE.Object3D[];
  onLedMat: THREE.MeshStandardMaterial;
  pin13LedMat: THREE.MeshStandardMaterial;
  pin13Light: THREE.PointLight;
  txLedMat: THREE.MeshStandardMaterial;
  resetButtonMesh: THREE.Mesh;
  updateVisuals: (pin13Brightness: number, isRunning: boolean, txFlash: boolean) => void;
}

function makeLabelTexture(text: string, bg = '#0f172a', fg = '#e2e8f0'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fg;
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

export function createArduinoBoardMesh(): ArduinoBoardRig {
  const group = new THREE.Group();
  group.name = 'ArduinoUnoR3';

  const pinAnchors = new Map<string, PinAnchor>();
  const clickableMeshes: THREE.Object3D[] = [];

  // Board dimensions (scaled cleanly: ~6.8 x 5.3 units)
  const boardW = 6.8;
  const boardD = 5.3;
  const boardH = 0.18;

  // 1. Main Teal-Blue PCB (#00878F)
  const pcbGeo = new THREE.BoxGeometry(boardW, boardH, boardD);
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x00878f,
    roughness: 0.35,
    metalness: 0.12,
  });
  const pcbMesh = new THREE.Mesh(pcbGeo, pcbMat);
  pcbMesh.position.y = boardH / 2;
  pcbMesh.castShadow = true;
  pcbMesh.receiveShadow = true;
  group.add(pcbMesh);

  // Subtle white silkscreen border
  const silkMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const borderTop = new THREE.Mesh(new THREE.BoxGeometry(boardW - 0.18, 0.01, 0.03), silkMat);
  borderTop.position.set(0, boardH + 0.006, -boardD / 2 + 0.12);
  group.add(borderTop);
  const borderBot = borderTop.clone();
  borderBot.position.z = boardD / 2 - 0.12;
  group.add(borderBot);

  // "ARDUINO UNO" Silkscreen Plate
  const logoTex = makeLabelTexture('ARDUINO UNO R3', '#00878F', '#f8fafc');
  const logoMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.65),
    new THREE.MeshBasicMaterial({ map: logoTex, transparent: true })
  );
  logoMesh.rotation.x = -Math.PI / 2;
  logoMesh.position.set(-0.3, boardH + 0.012, -0.55);
  group.add(logoMesh);

  // 2. Silver USB-B Port (top-left)
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.25,
    metalness: 0.88,
  });
  const usbMesh = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 1.2), metalMat);
  usbMesh.position.set(-boardW / 2 + 0.45, boardH + 0.52, -1.25);
  usbMesh.castShadow = true;
  group.add(usbMesh);

  const usbInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.65, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
  );
  usbInner.position.set(-boardW / 2 - 0.31, boardH + 0.52, -1.25);
  group.add(usbInner);

  // 3. Black DC Barrel Jack (bottom-left)
  const blackPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.6,
    metalness: 0.08,
  });
  const barrelMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 0.9), blackPlasticMat);
  barrelMesh.position.set(-boardW / 2 + 0.55, boardH + 0.47, 1.75);
  barrelMesh.castShadow = true;
  group.add(barrelMesh);

  const barrelHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0x020617 })
  );
  barrelHole.rotation.z = Math.PI / 2;
  barrelHole.position.set(-boardW / 2 - 0.14, boardH + 0.47, 1.75);
  group.add(barrelHole);

  // 4. ATmega328P DIP-28 Microcontroller Chip
  const icGroup = new THREE.Group();
  const icBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 0.34, 0.76),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.15 })
  );
  icBody.position.y = 0.22;
  icBody.castShadow = true;
  icGroup.add(icBody);

  // Silver DIP pins (14 per side)
  const legGeo = new THREE.BoxGeometry(0.06, 0.22, 0.08);
  for (let i = 0; i < 14; i++) {
    const x = -1.43 + i * 0.22;
    const legTop = new THREE.Mesh(legGeo, metalMat);
    legTop.position.set(x, 0.11, -0.42);
    icGroup.add(legTop);
    const legBot = new THREE.Mesh(legGeo, metalMat);
    legBot.position.set(x, 0.11, 0.42);
    icGroup.add(legBot);
  }
  icGroup.position.set(1.15, boardH, 0.95);
  group.add(icGroup);

  // 5. Metallic Reset Button (top-left near USB)
  const resetBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), metalMat);
  resetBase.position.set(-2.35, boardH + 0.08, -2.05);
  group.add(resetBase);

  const resetButtonMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.2 })
  );
  resetButtonMesh.position.set(-2.35, boardH + 0.21, -2.05);
  resetButtonMesh.userData = { interactType: 'reset-board' };
  clickableMeshes.push(resetButtonMesh);
  group.add(resetButtonMesh);

  // 6. Silver 16MHz Crystal Oscillator + Voltage Regulator
  const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.26), metalMat);
  crystal.position.set(-0.9, boardH + 0.09, 0.65);
  group.add(crystal);

  const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 16), metalMat);
  cap1.position.set(-1.55, boardH + 0.21, 1.35);
  group.add(cap1);

  // 7. Onboard Status LEDs: Green ON, Yellow L (Pin 13), Amber TX
  const onLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const onLed = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.14), onLedMat);
  onLed.position.set(2.3, boardH + 0.06, -0.5);
  group.add(onLed);

  const pin13LedMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xfacc15,
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  const pin13Led = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.14), pin13LedMat);
  pin13Led.position.set(-0.4, boardH + 0.06, -1.45);
  group.add(pin13Led);

  const pin13Light = new THREE.PointLight(0xfacc15, 0, 2.5);
  pin13Light.position.set(-0.4, boardH + 0.4, -1.45);
  group.add(pin13Light);

  const txLedMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf97316,
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });
  const txLed = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), txLedMat);
  txLed.position.set(-0.85, boardH + 0.05, -1.1);
  group.add(txLed);

  // 8. Female Header Strips + Clickable 3D Pins
  const headerMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.1,
  });

  const pinHitGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.34, 10);
  const pinSocketGeo = new THREE.BoxGeometry(0.14, 0.06, 0.14);

  const addHeaderRow = (
    pins: { id: ArduinoPinId; label: string; color?: number }[],
    startX: number,
    z: number,
    stepX: number
  ) => {
    const stripLen = pins.length * stepX + 0.22;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(stripLen, 0.46, 0.34), headerMat);
    strip.position.set(startX + ((pins.length - 1) * stepX) / 2, boardH + 0.23, z);
    strip.castShadow = true;
    group.add(strip);

    pins.forEach((p, idx) => {
      const x = startX + idx * stepX;
      const pinRef = `arduino:${p.id}`;
      const isPwm = PWM_PINS.has(p.id);
      const displayLabel = isPwm ? `${p.label}~` : p.label;

      // Crisp metallic gold/color-coded socket rim
      const socketMat = new THREE.MeshStandardMaterial({
        color: p.color ?? (isPwm ? 0x38bdf8 : 0xfbbf24),
        emissive: p.color ?? (isPwm ? 0x0ea5e9 : 0x78350f),
        emissiveIntensity: 0.28,
        roughness: 0.22,
        metalness: 0.85,
      });
      const socketMesh = new THREE.Mesh(pinSocketGeo, socketMat);
      socketMesh.position.set(x, boardH + 0.47, z);
      group.add(socketMesh);

      // Invisible-ish larger touch/click target cylinder for mobile ergonomics
      const hitMat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const hitMesh = new THREE.Mesh(pinHitGeo, hitMat);
      hitMesh.position.set(x, boardH + 0.52, z);
      hitMesh.layers.set(PIN_HIT_LAYER);
      hitMesh.userData = {
        interactType: 'pin',
        pinRef,
        pinLabel: `Arduino ${displayLabel}`,
        socketMesh,
      };
      group.add(hitMesh);
      clickableMeshes.push(hitMesh);

      pinAnchors.set(pinRef, {
        pinRef,
        label: displayLabel,
        mesh: hitMesh,
        worldPos: new THREE.Vector3(x, boardH + 0.5, z),
      });
    });
  };

  // Top row: Digital Pins D13 down to D0 (right-to-left like real Uno, or left-to-right cleanly spaced)
  const digitalPinsHigh: { id: ArduinoPinId; label: string }[] = [
    { id: 'D13', label: 'D13' },
    { id: 'D12', label: 'D12' },
    { id: 'D11', label: 'D11' },
    { id: 'D10', label: 'D10' },
    { id: 'D9', label: 'D9' },
    { id: 'D8', label: 'D8' },
  ];
  const digitalPinsLow: { id: ArduinoPinId; label: string }[] = [
    { id: 'D7', label: 'D7' },
    { id: 'D6', label: 'D6' },
    { id: 'D5', label: 'D5' },
    { id: 'D4', label: 'D4' },
    { id: 'D3', label: 'D3' },
    { id: 'D2', label: 'D2' },
    { id: 'D1', label: 'D1' },
    { id: 'D0', label: 'D0' },
  ];

  addHeaderRow(digitalPinsHigh, -1.55, -2.35, 0.34);
  addHeaderRow(digitalPinsLow, 0.72, -2.35, 0.34);

  // Bottom row: Power pins (3.3V, 5V, GND1, GND2, VIN) + Analog pins (A0..A5)
  const powerPins: { id: ArduinoPinId; label: string; color: number }[] = [
    { id: '3.3V', label: '3.3V', color: 0xf97316 },
    { id: '5V', label: '5V', color: 0xef4444 },
    { id: 'GND1', label: 'GND', color: 0x475569 },
    { id: 'GND2', label: 'GND', color: 0x475569 },
    { id: 'VIN', label: 'VIN', color: 0xeab308 },
  ];
  const analogPins: { id: ArduinoPinId; label: string; color: number }[] = [
    { id: 'A0', label: 'A0', color: 0x22c55e },
    { id: 'A1', label: 'A1', color: 0x22c55e },
    { id: 'A2', label: 'A2', color: 0x22c55e },
    { id: 'A3', label: 'A3', color: 0x22c55e },
    { id: 'A4', label: 'A4', color: 0x22c55e },
    { id: 'A5', label: 'A5', color: 0x22c55e },
  ];

  addHeaderRow(powerPins, -1.15, 2.35, 0.34);
  addHeaderRow(analogPins, 1.05, 2.35, 0.34);

  // Subtle header group labels on PCB
  const digLbl = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.28),
    new THREE.MeshBasicMaterial({ map: makeLabelTexture('DIGITAL (PWM~)', '#00878F', '#cbd5e1') })
  );
  digLbl.rotation.x = -Math.PI / 2;
  digLbl.position.set(0.8, boardH + 0.011, -1.96);
  group.add(digLbl);

  const pwrLbl = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.26),
    new THREE.MeshBasicMaterial({ map: makeLabelTexture('POWER', '#00878F', '#fca5a5') })
  );
  pwrLbl.rotation.x = -Math.PI / 2;
  pwrLbl.position.set(-0.45, boardH + 0.011, 1.96);
  group.add(pwrLbl);

  const anaLbl = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.26),
    new THREE.MeshBasicMaterial({ map: makeLabelTexture('ANALOG IN', '#00878F', '#86efac') })
  );
  anaLbl.rotation.x = -Math.PI / 2;
  anaLbl.position.set(1.9, boardH + 0.011, 1.96);
  group.add(anaLbl);

  const updateVisuals = (pin13Brightness: number, isRunning: boolean, txFlash: boolean) => {
    onLedMat.emissiveIntensity = isRunning ? 2.8 : 1.0;
    pin13LedMat.emissiveIntensity = 0.08 + pin13Brightness * 3.5;
    pin13Light.intensity = pin13Brightness * 1.4;
    txLedMat.emissiveIntensity = txFlash ? 3.0 : 0.05;
  };

  return {
    group,
    pinAnchors,
    clickableMeshes,
    onLedMat,
    pin13LedMat,
    pin13Light,
    txLedMat,
    resetButtonMesh,
    updateVisuals,
  };
}
