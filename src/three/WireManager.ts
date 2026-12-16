/**
 * WireManager.ts
 * Manages smooth 3D arched Bezier THREE.TubeGeometry jumper wires with metallic
 * connector tips, hover/selection highlights, and live animated glowing current
 * pulses traveling along active powered wires.
 */

import * as THREE from 'three';
import { JumperWire, PinRef } from '../types/circuit';

interface WireVisual {
  wire: JumperWire;
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  tubeMat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  curve: THREE.CubicBezierCurve3;
  pulseMesh: THREE.Mesh;
  pulseMesh2: THREE.Mesh;
  pulseOffset: number;
}

interface GhostWireVisual {
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  tubeMat: THREE.MeshStandardMaterial;
  dashLine: THREE.Line;
  dashMat: THREE.LineDashedMaterial;
  tipA: THREE.Mesh;
  tipB: THREE.Mesh;
  tipMat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

export class WireManager {
  public readonly group = new THREE.Group();
  private visuals = new Map<string, WireVisual>();
  private ghostVisuals: GhostWireVisual[] = [];
  private ghostGroup = new THREE.Group();
  private selectedWireId: string | null = null;
  private netHighlightWireIds = new Set<string>();
  private previewLine: THREE.Line | null = null;

  // Shared geometries & materials to avoid GPU leaks during 60 FPS live drag sync
  private readonly tipGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.22, 12);
  private readonly tipMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.32,
    metalness: 0.35,
  });
  private readonly needleGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.12, 8);
  private readonly needleMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.9,
  });
  private readonly ghostTipGeo = new THREE.SphereGeometry(0.075, 12, 12);
  private readonly pulseGeo = new THREE.SphereGeometry(0.075, 10, 10);
  private readonly pulseMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.95,
  });

  constructor() {
    this.group.name = 'JumperWires';
    this.ghostGroup.name = 'GhostJumperWires';
    this.group.add(this.ghostGroup);
  }

  public getClickableMeshes(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    for (const v of this.visuals.values()) {
      list.push(v.tubeMesh);
    }
    return list;
  }

  public setSelectedWire(wireId: string | null): void {
    this.selectedWireId = wireId;
    for (const [id, v] of this.visuals.entries()) {
      const selected = id === wireId;
      v.tubeMat.emissive.copy(selected ? new THREE.Color(0x38bdf8) : v.baseColor);
      v.tubeMat.emissiveIntensity = selected ? 0.95 : 0.12;
    }
  }

  public setNetHighlightWires(wireIds: Set<string>): void {
    this.netHighlightWireIds = wireIds;
    for (const [id, v] of this.visuals.entries()) {
      if (id === this.selectedWireId) continue;
      if (wireIds.has(id)) {
        v.tubeMat.emissive.setHex(0x22d3ee);
        v.tubeMat.emissiveIntensity = 1.1;
      } else {
        v.tubeMat.emissive.copy(v.baseColor);
        v.tubeMat.emissiveIntensity = 0.12;
      }
    }
  }

  /** Rebuild all wires whenever the wire list or component positions change */
  public syncWires(
    wires: JumperWire[],
    resolvePinWorldPos: (pinRef: PinRef) => THREE.Vector3 | null
  ): void {
    // Clear previous meshes
    for (const v of this.visuals.values()) {
      this.group.remove(v.group);
      v.tubeMesh.geometry.dispose();
      v.tubeMat.dispose();
    }
    this.visuals.clear();

    wires.forEach((wire, idx) => {
      const start = resolvePinWorldPos(wire.from);
      const end = resolvePinWorldPos(wire.to);
      if (!start || !end) return;

      const wireGroup = new THREE.Group();
      const dist = start.distanceTo(end);
      const archH = Math.min(3.4, Math.max(0.95, dist * 0.36 + (idx % 3) * 0.18));

      const p0 = start.clone();
      const p3 = end.clone();
      const p1 = start.clone().lerp(end, 0.25);
      p1.y = Math.max(start.y, end.y) + archH;
      const p2 = start.clone().lerp(end, 0.75);
      p2.y = Math.max(start.y, end.y) + archH;

      const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
      const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.042, 8, false);
      const baseColor = new THREE.Color(wire.color);
      const isNetHi = this.netHighlightWireIds.has(wire.id);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: isNetHi ? new THREE.Color(0x22d3ee) : baseColor.clone(),
        emissiveIntensity: wire.id === this.selectedWireId ? 0.95 : isNetHi ? 1.1 : 0.12,
        roughness: 0.38,
        metalness: 0.15,
      });

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.castShadow = true;
      tubeMesh.userData = { interactType: 'wire', wireId: wire.id };
      wireGroup.add(tubeMesh);

      // Black insulated connector boots + gold contact pins seated cleanly into socket
      const tipA = new THREE.Mesh(this.tipGeo, this.tipMat);
      tipA.position.copy(start).add(new THREE.Vector3(0, 0.11, 0));
      wireGroup.add(tipA);
      const pinA = new THREE.Mesh(this.needleGeo, this.needleMat);
      pinA.position.copy(start).add(new THREE.Vector3(0, 0.02, 0));
      wireGroup.add(pinA);

      const tipB = new THREE.Mesh(this.tipGeo, this.tipMat);
      tipB.position.copy(end).add(new THREE.Vector3(0, 0.11, 0));
      wireGroup.add(tipB);
      const pinB = new THREE.Mesh(this.needleGeo, this.needleMat);
      pinB.position.copy(end).add(new THREE.Vector3(0, 0.02, 0));
      wireGroup.add(pinB);

      // Animated current pulse beads (2 staggered beads per wire for clear flow)
      const pulseMesh = new THREE.Mesh(this.pulseGeo, this.pulseMat);
      pulseMesh.visible = false;
      wireGroup.add(pulseMesh);

      const pulseMesh2 = new THREE.Mesh(this.pulseGeo, this.pulseMat);
      pulseMesh2.visible = false;
      wireGroup.add(pulseMesh2);

      this.group.add(wireGroup);
      this.visuals.set(wire.id, {
        wire,
        group: wireGroup,
        tubeMesh,
        tubeMat,
        baseColor,
        curve,
        pulseMesh,
        pulseMesh2,
        pulseOffset: (idx * 0.27) % 1,
      });
    });
  }

  /** Show live preview arch while user is connecting Pin A -> Pin B */
  public updatePreview(start: THREE.Vector3 | null, cursor: THREE.Vector3 | null): void {
    if (!start || !cursor) {
      if (this.previewLine) {
        this.group.remove(this.previewLine);
        this.previewLine.geometry.dispose();
        this.previewLine = null;
      }
      return;
    }

    const dist = start.distanceTo(cursor);
    const archH = Math.min(2.8, Math.max(0.8, dist * 0.32));
    const p1 = start.clone().lerp(cursor, 0.25);
    p1.y = Math.max(start.y, cursor.y) + archH;
    const p2 = start.clone().lerp(cursor, 0.75);
    p2.y = Math.max(start.y, cursor.y) + archH;

    const curve = new THREE.CubicBezierCurve3(start, p1, p2, cursor);
    const pts = curve.getPoints(24);

    if (!this.previewLine) {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: 0x06b6d4, linewidth: 2 });
      this.previewLine = new THREE.Line(geo, mat);
      this.group.add(this.previewLine);
    } else {
      this.previewLine.geometry.setFromPoints(pts);
    }
  }

  /** Animate glowing current pulses along active powered wires */
  public updatePulses(activeWireIds: Set<string>, elapsed: number): void {
    for (const [id, v] of this.visuals.entries()) {
      const active = activeWireIds.has(id);
      v.pulseMesh.visible = active;
      v.pulseMesh2.visible = active;
      if (id !== this.selectedWireId) {
        if (this.netHighlightWireIds.has(id)) {
          v.tubeMat.emissive.setHex(0x22d3ee);
          v.tubeMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 7.5) * 0.3;
        } else {
          v.tubeMat.emissive.copy(v.baseColor);
          v.tubeMat.emissiveIntensity = active ? 0.38 : 0.12;
        }
      }
      if (active) {
        const t1 = (elapsed * 0.72 + v.pulseOffset) % 1;
        const t2 = (t1 + 0.5) % 1;
        v.curve.getPoint(t1, v.pulseMesh.position);
        v.curve.getPoint(t2, v.pulseMesh2.position);
        const s = 0.9 + Math.sin(elapsed * 8 + v.pulseOffset * 6) * 0.22;
        v.pulseMesh.scale.setScalar(s);
        v.pulseMesh2.scale.setScalar(s);
      }
    }
    this.updateGhostPulses(elapsed);
  }

  /** Render pulsing translucent cyan dashed/glowing Bezier tubes for unconnected ghost wires */
  public syncGhostWires(
    ghostWires: JumperWire[],
    resolvePinWorldPos: (pinRef: PinRef) => THREE.Vector3 | null
  ): void {
    for (const gv of this.ghostVisuals) {
      this.ghostGroup.remove(gv.group);
      gv.tubeMesh.geometry.dispose();
      gv.tubeMat.dispose();
      gv.dashLine.geometry.dispose();
      gv.dashMat.dispose();
      gv.tipMat.dispose();
    }
    this.ghostVisuals = [];

    ghostWires.forEach((wire, idx) => {
      const start = resolvePinWorldPos(wire.from);
      const end = resolvePinWorldPos(wire.to);
      if (!start || !end) return;

      const gGroup = new THREE.Group();
      const dist = start.distanceTo(end);
      const archH = Math.min(3.4, Math.max(0.95, dist * 0.36 + (idx % 3) * 0.18));

      const p0 = start.clone();
      const p3 = end.clone();
      const p1 = start.clone().lerp(end, 0.25);
      p1.y = Math.max(start.y, end.y) + archH;
      const p2 = start.clone().lerp(end, 0.75);
      p2.y = Math.max(start.y, end.y) + archH;

      const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.038, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.34,
        roughness: 0.2,
        metalness: 0.05,
        depthWrite: false,
      });

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.renderOrder = 2;
      gGroup.add(tubeMesh);

      const pts = curve.getPoints(36);
      const dashGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const dashMat = new THREE.LineDashedMaterial({
        color: 0x67e8f9,
        dashSize: 0.2,
        gapSize: 0.14,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const dashLine = new THREE.Line(dashGeo, dashMat);
      dashLine.computeLineDistances();
      dashLine.renderOrder = 3;
      gGroup.add(dashLine);

      const tipMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      });
      const tipA = new THREE.Mesh(this.ghostTipGeo, tipMat);
      tipA.position.copy(start).add(new THREE.Vector3(0, 0.06, 0));
      tipA.renderOrder = 3;
      gGroup.add(tipA);

      const tipB = new THREE.Mesh(this.ghostTipGeo, tipMat);
      tipB.position.copy(end).add(new THREE.Vector3(0, 0.06, 0));
      tipB.renderOrder = 3;
      gGroup.add(tipB);

      this.ghostGroup.add(gGroup);
      this.ghostVisuals.push({
        group: gGroup,
        tubeMesh,
        tubeMat,
        dashLine,
        dashMat,
        tipA,
        tipB,
        tipMat,
        phaseOffset: idx * 0.45,
      });
    });
  }

  /** Smoothly pulse translucent ghost wires at 60 FPS */
  public updateGhostPulses(elapsed: number): void {
    for (const gv of this.ghostVisuals) {
      const wave = 0.5 + 0.5 * Math.sin(elapsed * 4.2 + gv.phaseOffset);
      gv.tubeMat.opacity = 0.2 + wave * 0.26;
      gv.tubeMat.emissiveIntensity = 0.65 + wave * 0.65;
      gv.dashMat.opacity = 0.5 + wave * 0.45;
      gv.tipMat.opacity = 0.45 + wave * 0.45;
      const tipScale = 0.85 + wave * 0.35;
      gv.tipA.scale.setScalar(tipScale);
      gv.tipB.scale.setScalar(tipScale);
    }
  }
}
