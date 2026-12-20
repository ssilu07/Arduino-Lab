/**
 * BreadboardMesh.ts
 * 3D Half-Size Breadboard (30 columns × rows a–j + top/bottom Red '+' and Blue '-' power rails)
 * with clickable 3D sockets mapped to `bb:<col>-<row>` and `bb:rail-<side>-<pol>-<idx>`.
 */

import * as THREE from 'three';
import { PIN_HIT_LAYER, PinAnchor } from './ArduinoBoardMesh';

export interface BreadboardMetrics {
  width: number;
  depth: number;
  height: number;
  cols: number;
  colStep: number;
  rowStep: number;
  startX: number;
}

export interface BreadboardRig {
  group: THREE.Group;
  xrayGroup: THREE.Group;
  pinAnchors: Map<string, PinAnchor>;
  clickableMeshes: THREE.Object3D[];
  metrics: BreadboardMetrics;
  setXrayMode: (enabled: boolean) => void;
  highlightStrip: (stripId: string | null, colorHex?: number) => void;
  highlightStrips: (stripIds: Set<string>, colorHex?: number) => void;
  updateXrayPulse: (elapsed: number) => void;
}

export function createBreadboardMesh(): BreadboardRig {
  const group = new THREE.Group();
  group.name = 'HalfSizeBreadboard';

  const pinAnchors = new Map<string, PinAnchor>();
  const clickableMeshes: THREE.Object3D[] = [];

  const cols = 30;
  const colStep = 0.28;
  const rowStep = 0.28;

  const boardW = cols * colStep + 0.9; // ~9.3
  const boardD = 4.9;
  const boardH = 0.36;

  // 1. White perforated breadboard body
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.55,
    metalness: 0.05,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, boardD), bodyMat);
  body.position.y = boardH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Center IC trench channel
  const trenchMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
  const trench = new THREE.Mesh(
    new THREE.BoxGeometry(boardW - 0.3, 0.06, 0.26),
    trenchMat
  );
  trench.position.set(0, boardH - 0.01, 0);
  group.add(trench);

  // Red (+) and Blue (-) printed rail stripes
  const redStripeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const blueStripeMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const stripeLen = boardW - 0.7;

  const addStripe = (z: number, mat: THREE.Material) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(stripeLen, 0.012, 0.05), mat);
    s.position.set(0, boardH + 0.006, z);
    group.add(s);
  };

  addStripe(-2.24, redStripeMat);
  addStripe(-1.66, blueStripeMat);
  addStripe(1.66, redStripeMat);
  addStripe(2.24, blueStripeMat);

  // Instanced visual holes for 60 FPS mobile performance!
  const holePositions: THREE.Vector3[] = [];
  const startX = -((cols - 1) * colStep) / 2;

  // Helper to add a clickable breadboard pin (generous touch radius)
  const hitGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.26, 8);
  const hitMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const registerHole = (pinRef: string, label: string, x: number, z: number) => {
    holePositions.push(new THREE.Vector3(x, boardH + 0.005, z));

    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(x, boardH + 0.09, z);
    hitMesh.layers.set(PIN_HIT_LAYER);
    hitMesh.userData = {
      interactType: 'pin',
      pinRef,
      pinLabel: label,
    };
    group.add(hitMesh);
    clickableMeshes.push(hitMesh);

    pinAnchors.set(pinRef, {
      pinRef,
      label,
      mesh: hitMesh,
      worldPos: new THREE.Vector3(x, boardH + 0.04, z),
    });
  };

  // Top & Bottom Power Rails (every 2nd column for crisp tap targets, 15 holes per rail)
  for (let i = 0; i < 15; i++) {
    const x = startX + (i * 2 + 0.5) * colStep;
    registerHole(`bb:rail-top-pos-${i + 1}`, `BB +Rail Top #${i + 1}`, x, -2.08);
    registerHole(`bb:rail-top-neg-${i + 1}`, `BB -Rail Top #${i + 1}`, x, -1.82);
    registerHole(`bb:rail-bot-pos-${i + 1}`, `BB +Rail Bot #${i + 1}`, x, 1.82);
    registerHole(`bb:rail-bot-neg-${i + 1}`, `BB -Rail Bot #${i + 1}`, x, 2.08);
  }

  // Main terminal strips: rows a–e (top half) and f–j (bottom half)
  const topRows = ['a', 'b', 'c', 'd', 'e'];
  const botRows = ['f', 'g', 'h', 'i', 'j'];

  for (let col = 1; col <= cols; col++) {
    const x = startX + (col - 1) * colStep;

    // Top half (a..e)
    topRows.forEach((row, rIdx) => {
      const z = -1.36 + rIdx * rowStep;
      // Register clickable targets on key rows (a, c, e) or all rows for full fidelity
      if (rIdx === 0 || rIdx === 2 || rIdx === 4) {
        registerHole(`bb:${col}-${row}`, `BB ${col}${row.toUpperCase()}`, x, z);
      } else {
        holePositions.push(new THREE.Vector3(x, boardH + 0.005, z));
      }
    });

    // Bottom half (f..j)
    botRows.forEach((row, rIdx) => {
      const z = 0.24 + rIdx * rowStep;
      if (rIdx === 0 || rIdx === 2 || rIdx === 4) {
        registerHole(`bb:${col}-${row}`, `BB ${col}${row.toUpperCase()}`, x, z);
      } else {
        holePositions.push(new THREE.Vector3(x, boardH + 0.005, z));
      }
    });
  }

  // Render all breadboard holes in a SINGLE InstancedMesh draw call!
  const holeGeo = new THREE.BoxGeometry(0.11, 0.02, 0.11);
  const holeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.9,
    metalness: 0.2,
  });
  const instancedHoles = new THREE.InstancedMesh(holeGeo, holeMat, holePositions.length);
  const dummy = new THREE.Object3D();
  holePositions.forEach((pos, idx) => {
    dummy.position.copy(pos);
    dummy.updateMatrix();
    instancedHoles.setMatrixAt(idx, dummy.matrix);
  });
  instancedHoles.instanceMatrix.needsUpdate = true;
  group.add(instancedHoles);

  // ─── X-RAY INTERNAL CONDUCTIVE BUSBARS OVERLAY ────────────────────────────
  const xrayGroup = new THREE.Group();
  xrayGroup.name = 'BreadboardXrayBusbars';
  xrayGroup.visible = false;
  group.add(xrayGroup);

  interface StripEntry {
    mat: THREE.MeshStandardMaterial;
    baseColor: number;
    baseEmissive: number;
    baseEmissiveIntensity: number;
  }

  const stripEntries = new Map<string, StripEntry>();
  const highlightedStripIds = new Set<string>();
  let xrayEnabled = false;

  const stripY = boardH - 0.075;
  const railSpanLen = 28 * colStep + 0.34;
  const railBarGeo = new THREE.BoxGeometry(railSpanLen, 0.055, 0.14);
  const termBarGeo = new THREE.BoxGeometry(0.14, 0.055, 4 * rowStep + 0.2);

  const registerStripMesh = (
    stripId: string,
    geo: THREE.BufferGeometry,
    x: number,
    z: number,
    baseColor: number,
    baseEmissive: number,
    baseEmissiveIntensity: number
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseEmissive,
      emissiveIntensity: baseEmissiveIntensity,
      metalness: 0.8,
      roughness: 0.24,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, stripY, z);
    mesh.renderOrder = 1;
    xrayGroup.add(mesh);
    stripEntries.set(stripId, {
      mat,
      baseColor,
      baseEmissive,
      baseEmissiveIntensity,
    });
  };

  // 4 Horizontal Power Rail Strips (+ Red, - Blue/Cyan)
  registerStripMesh('bb-strip:rail-top-pos', railBarGeo, 0, -2.08, 0xf87171, 0xef4444, 0.48);
  registerStripMesh('bb-strip:rail-top-neg', railBarGeo, 0, -1.82, 0x38bdf8, 0x0ea5e9, 0.48);
  registerStripMesh('bb-strip:rail-bot-pos', railBarGeo, 0, 1.82, 0xf87171, 0xef4444, 0.48);
  registerStripMesh('bb-strip:rail-bot-neg', railBarGeo, 0, 2.08, 0x38bdf8, 0x0ea5e9, 0.48);

  // 60 Vertical 5-Hole Terminal Strips (Cols 1..30, Top a-e & Bottom f-j)
  const topCenterZ = -1.36 + 2 * rowStep; // -0.80
  const botCenterZ = 0.24 + 2 * rowStep;  // +0.80
  for (let col = 1; col <= cols; col++) {
    const x = startX + (col - 1) * colStep;
    registerStripMesh(`bb-strip:col-${col}-top`, termBarGeo, x, topCenterZ, 0xd97706, 0xb45309, 0.24);
    registerStripMesh(`bb-strip:col-${col}-bot`, termBarGeo, x, botCenterZ, 0xd97706, 0xb45309, 0.24);
  }

  const clearHighlightedStrips = () => {
    for (const id of highlightedStripIds) {
      const entry = stripEntries.get(id);
      if (!entry) continue;
      entry.mat.color.setHex(entry.baseColor);
      entry.mat.emissive.setHex(entry.baseEmissive);
      entry.mat.emissiveIntensity = entry.baseEmissiveIntensity;
    }
    highlightedStripIds.clear();
  };

  const highlightStrips = (stripIds: Set<string>, colorHex = 0x22d3ee) => {
    clearHighlightedStrips();
    if (!xrayEnabled) return;
    for (const id of stripIds) {
      const entry = stripEntries.get(id);
      if (!entry) continue;
      entry.mat.color.setHex(colorHex);
      entry.mat.emissive.setHex(colorHex);
      entry.mat.emissiveIntensity = 1.25;
      highlightedStripIds.add(id);
    }
  };

  const highlightStrip = (stripId: string | null, colorHex = 0x22d3ee) => {
    if (!stripId) {
      clearHighlightedStrips();
      return;
    }
    highlightStrips(new Set([stripId]), colorHex);
  };

  const setXrayMode = (enabled: boolean) => {
    xrayEnabled = enabled;
    xrayGroup.visible = enabled;
    bodyMat.transparent = enabled;
    bodyMat.opacity = enabled ? 0.42 : 1.0;
    bodyMat.depthWrite = !enabled;
    bodyMat.needsUpdate = true;
    trenchMat.transparent = enabled;
    trenchMat.opacity = enabled ? 0.35 : 1.0;
    trenchMat.depthWrite = !enabled;
    trenchMat.needsUpdate = true;
    if (!enabled) {
      clearHighlightedStrips();
    }
  };

  const updateXrayPulse = (elapsed: number) => {
    if (!xrayEnabled || highlightedStripIds.size === 0) return;
    const intensity = 1.15 + Math.sin(elapsed * 7.5) * 0.38;
    for (const id of highlightedStripIds) {
      const entry = stripEntries.get(id);
      if (entry) {
        entry.mat.emissiveIntensity = intensity;
      }
    }
  };

  return {
    group,
    xrayGroup,
    pinAnchors,
    clickableMeshes,
    metrics: {
      width: boardW,
      depth: boardD,
      height: boardH,
      cols,
      colStep,
      rowStep,
      startX,
    },
    setXrayMode,
    highlightStrip,
    highlightStrips,
    updateXrayPulse,
  };
}
