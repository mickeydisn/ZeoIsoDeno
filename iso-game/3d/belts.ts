/// <reference lib="dom" />
/**
 * Belts, rails and the wires between poles, from plain lines of points. Each
 * kind is one instanced mesh of small boxes (segments, sleepers, posts); the
 * wires are one set of lines that sag between the poles.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type Point, pathLength, pointAt } from "./path.ts";

export interface Line {
  kind: "belt" | "rail" | "wire";
  points: Point[];
}

/** Height of the poles, and how much a wire sags per unit between two of them. */
const POLE = 1.6, SAG = 0.06, WIRE_STEPS = 8;

/** A box stretched from `a` to `b` (its length along x), `side` units beside the line, `lift` above. */
interface Piece {
  a: Point;
  b: Point;
  side: number;
  lift: number;
  h: number;
  w: number;
  color: number;
}

/** The points of a wire from pole to pole, sagging in the middle. */
export function wirePoints(a: Point, b: Point): Point[] {
  const drop = Math.hypot(b.x - a.x, b.z - a.z) * SAG;
  return Array.from({ length: WIRE_STEPS + 1 }, (_, i) => {
    const t = i / WIRE_STEPS;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + POLE - 4 * drop * t * (1 - t), z: a.z + (b.z - a.z) * t };
  });
}

/** The boxes of the belts and rails, and the poles of the wires. */
function pieces(lines: Line[]): Piece[] {
  const out: Piece[] = [];
  const up = (p: Point, y: number): Point => ({ x: p.x, y: p.y + y, z: p.z });
  for (const l of lines) {
    for (let i = 1; i < l.points.length; i++) {
      const a = l.points[i - 1], b = l.points[i];
      if (l.kind === "belt") {
        out.push({ a, b, side: 0, lift: 0.08, h: 0.08, w: 0.34, color: 0x3b3b40 });
        for (const side of [-0.2, 0.2]) out.push({ a, b, side, lift: 0.14, h: 0.08, w: 0.05, color: 0xb8894a });
      } else if (l.kind === "rail") {
        for (const side of [-0.22, 0.22]) out.push({ a, b, side, lift: 0.09, h: 0.06, w: 0.05, color: 0x8d9299 });
      }
    }
    if (l.kind === "rail") {
      const n = Math.floor(pathLength(l.points) / 0.4), len = pathLength(l.points);
      for (let i = 0; i <= n; i++) {
        const p = pointAt(l.points, len ? (i * 0.4) / len : 0), dx = Math.cos(p.yaw) * 0.06, dz = -Math.sin(p.yaw) * 0.06;
        out.push({ a: { x: p.x - dx, y: p.y, z: p.z - dz }, b: { x: p.x + dx, y: p.y, z: p.z + dz }, side: 0, lift: 0.03, h: 0.05, w: 0.66, color: 0x6b4a2e });
      }
    }
    if (l.kind === "wire") {
      for (const p of l.points) out.push({ a: up(p, 0), b: { x: p.x + 0.08, y: p.y, z: p.z }, side: 0, lift: POLE / 2, h: POLE, w: 0.08, color: 0x5d452f });
    }
  }
  return out;
}

export class Belts {
  readonly group = new THREE.Group();
  private box = new THREE.BoxGeometry(1, 1, 1);
  private material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private wireMat = new THREE.LineBasicMaterial({ color: 0x222226 });

  /** Replaces everything drawn by these lines. */
  set(lines: Line[]): void {
    this.clear();
    const list = pieces(lines);
    if (list.length) {
      const mesh = new THREE.InstancedMesh(this.box, this.material, list.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), from = new THREE.Vector3(1, 0, 0), d = new THREE.Vector3();
      const at = new THREE.Vector3(), size = new THREE.Vector3(), color = new THREE.Color();
      list.forEach((p, i) => {
        d.set(p.b.x - p.a.x, p.b.y - p.a.y, p.b.z - p.a.z);
        const len = d.length(), flat = Math.hypot(d.x, d.z) || 1;
        q.setFromUnitVectors(from, d.normalize());
        at.set((p.a.x + p.b.x) / 2 - (p.b.z - p.a.z) / flat * p.side, (p.a.y + p.b.y) / 2 + p.lift, (p.a.z + p.b.z) / 2 + (p.b.x - p.a.x) / flat * p.side);
        mesh.setMatrixAt(i, m.compose(at, q, size.set(len, p.h, p.w)));
        mesh.setColorAt(i, color.setHex(p.color));
      });
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    const pos: number[] = [];
    for (const l of lines) {
      if (l.kind !== "wire") continue;
      for (let i = 1; i < l.points.length; i++) {
        const w = wirePoints(l.points[i - 1], l.points[i]);
        for (let k = 1; k < w.length; k++) pos.push(w[k - 1].x, w[k - 1].y, w[k - 1].z, w[k].x, w[k].y, w[k].z);
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.group.add(new THREE.LineSegments(g, this.wireMat));
  }

  private clear(): void {
    for (const o of [...this.group.children]) {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else (o as THREE.LineSegments).geometry.dispose();
      this.group.remove(o);
    }
  }
}
