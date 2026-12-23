/**
 * Fields and gardens of the towns: furrows, wheat that moves in the wind, cabbages, beans on poles,
 * a worn path. Plain triangles with vertex colours, one mesh for all. Only the drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { CropStage } from "@iso-engine/game/crops.ts";

type P = [number, number, number];
export interface CropRect { x: number; y: number; w: number; h: number; garden?: boolean; stage: CropStage }

/** A small hash of two whole numbers, 0 to 1. */
export const hash = (a: number, b: number): number => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Triangles gathered one by one, with a colour and how much each corner bends in the wind. */
export class Tris {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  sway: number[] = [];
  private c = new THREE.Color();
  tri(a: P, b: P, c: P, hex: string, shade: number | P = 1, s: P = [0, 0, 0], alpha?: P): void {
    [a, b, c].forEach((p, i) => {
      this.c.set(hex).multiplyScalar(typeof shade === "number" ? shade : shade[i]);
      this.pos.push(...p);
      this.nor.push(0, 1, 0);
      this.col.push(this.c.r, this.c.g, this.c.b);
      if (alpha) this.col.push(alpha[i]);
      this.sway.push(s[i]);
    });
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, n ? this.col.length / n : 3));
    g.setAttribute("aSway", new THREE.Float32BufferAttribute(this.sway, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** A blade or leaf from its foot to its tip. */
function blade(t: Tris, at: P, dx: number, dz: number, h: number, wide: number, hex: string, shade: number, sway: number): void {
  const a = Math.atan2(dz, dx) + Math.PI / 2, wx = Math.cos(a) * wide, wz = Math.sin(a) * wide;
  t.tri([at[0] - wx, at[1], at[2] - wz], [at[0] + wx, at[1], at[2] + wz], [at[0] + dx, at[1] + h, at[2] + dz], hex, shade, [0, 0, sway]);
}

function ear(t: Tris, at: P, hex: string, shade: number): void {
  const [x, y, z] = at;
  t.tri([x - 0.045, y, z], [x, y + 0.12, z + 0.02], [x, y - 0.01, z + 0.035], hex, shade, [1, 1, 1]);
  t.tri([x + 0.045, y, z], [x, y + 0.12, z + 0.02], [x, y - 0.01, z + 0.035], hex, shade * 0.86, [1, 1, 1]);
}

/** A tuft of wheat at its stage. */
function wheat(t: Tris, x: number, y: number, z: number, stage: CropStage, k: number): void {
  if (stage === "bare") return;
  const n = stage === "sprout" ? 3 : stage === "stubble" ? 4 : 5;
  for (let i = 0; i < n; i++) {
    const r = hash(k, i), q = hash(i, k + 7), px = x + (r - 0.5) * 0.14, pz = z + (q - 0.5) * 0.13, shade = 0.85 + 0.3 * hash(k + i, 3);
    const dx = (q - 0.5) * 0.09, dz = (r - 0.5) * 0.09;
    if (stage === "sprout") blade(t, [px, y, pz], dx, dz, 0.1 + 0.05 * r, 0.026, "#a6d45a", shade, 0.2);
    else if (stage === "stubble") blade(t, [px, y, pz], dx * 0.4, dz * 0.4, 0.08 + 0.03 * r, 0.028, "#e0c47e", shade, 0);
    else {
      const h = (stage === "green" ? 0.24 : 0.34) + 0.08 * r;
      blade(t, [px, y, pz], dx, dz, h, 0.038, stage === "green" ? "#8fc24a" : "#e3b94a", shade, 0.7);
      if (stage === "ripe") ear(t, [px + dx, y + h - 0.04, pz + dz], "#ffdc78", shade);
    }
  }
}

function cabbage(t: Tris, x: number, y: number, z: number, size: number, k: number): void {
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + hash(k, i) * 0.5, r = size * (i < 5 ? 1 : 0.45);
    const tip: P = [x + Math.cos(a) * r, y + (i < 5 ? size * 0.55 : size * 1.1), z + Math.sin(a) * r];
    const l: P = [x + Math.cos(a - 0.7) * r * 0.6, y + size * 0.2, z + Math.sin(a - 0.7) * r * 0.6];
    const rr: P = [x + Math.cos(a + 0.7) * r * 0.6, y + size * 0.2, z + Math.sin(a + 0.7) * r * 0.6];
    t.tri([x, y, z], l, tip, i < 5 ? "#77b06a" : "#c9e694", 0.85 + 0.25 * hash(i, k));
    t.tri([x, y, z], tip, rr, i < 5 ? "#8cc47c" : "#daf0a8", 0.85 + 0.25 * hash(k, i + 2));
  }
}

/** Beans climbing three tied stakes. */
function beans(t: Tris, x: number, y: number, z: number, grown: number, k: number): void {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + k;
    blade(t, [x + Math.cos(a) * 0.12, y, z + Math.sin(a) * 0.12], -Math.cos(a) * 0.14, -Math.sin(a) * 0.14, 0.55, 0.014, "#8a6a44", 1, 0);
  }
  for (let i = 0; i < 22 * grown; i++) {
    const h = 0.05 + 0.42 * hash(k, i), a = hash(i, k) * 6.28, r = 0.13 * (1 - h) + 0.03;
    blade(t, [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.03, 0.035, hash(i, 5) > 0.5 ? "#64ac48" : "#86cc58", 1, 0.25);
  }
}

/** The earth of a plot: a border, ridges and furrows along x. */
function soil(t: Tris, p: CropRect, height: (x: number, z: number) => number): void {
  const rows = p.h * 3, step = (p.h - 0.16) / rows, cut = p.w * 2;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cut; i++) {
      const x0 = p.x + i / 2, x1 = x0 + 0.5, z0 = p.y + 0.08 + j * step, zm = z0 + step * 0.5, z1 = z0 + step;
      const at = (x: number, z: number, up: number): P => [x, height(x, z) + up, z];
      const shade = 0.9 + 0.2 * hash(i + p.x, j + p.y);
      const wet = p.stage === "stubble" ? "#a58a58" : "#7d5c3a", dry = p.stage === "stubble" ? "#c0a56c" : "#a07c4e";
      t.tri(at(x0, z0, 0.03), at(x1, z0, 0.03), at(x1, zm, 0.1), wet, shade);
      t.tri(at(x0, z0, 0.03), at(x1, zm, 0.1), at(x0, zm, 0.1), wet, shade);
      t.tri(at(x0, zm, 0.1), at(x1, zm, 0.1), at(x1, z1, 0.03), dry, shade);
      t.tri(at(x0, zm, 0.1), at(x1, z1, 0.03), at(x0, z1, 0.03), dry, shade);
    }
  }
  // the worn path along the south edge
  for (let i = 0; i < cut; i++) {
    const x0 = p.x + i / 2, x1 = x0 + 0.5, z = p.y + p.h, wob = 0.07 * hash(i, p.y);
    const a: P = [x0, height(x0, z) + 0.05, z - 0.04 + wob], b: P = [x1, height(x1, z) + 0.05, z - 0.04];
    const c: P = [x1, height(x1, z) + 0.05, z + 0.3], d: P = [x0, height(x0, z) + 0.05, z + 0.3 - wob];
    t.tri(a, b, c, "#94774e", 0.9 + 0.2 * hash(i, 9));
    t.tri(a, c, d, "#94774e", 0.9 + 0.2 * hash(i, 4));
  }
}

export function cropGeometry(list: CropRect[], height: (x: number, z: number) => number): THREE.BufferGeometry {
  const t = new Tris();
  for (const p of list) {
    soil(t, p, height);
    const rows = p.h * 3, step = (p.h - 0.16) / rows;
    for (let j = 0; j < rows; j++) {
      const z = p.y + 0.08 + j * step + step * 0.5;
      for (let i = 0; i < p.w * (p.garden ? 3 : 5); i++) {
        const k = (p.x + i) * 31 + p.y * 17 + j * 101;
        const x = p.x + (i + 0.5) / (p.garden ? 3 : 5), y = height(x, z) + 0.08;
        if (!p.garden) wheat(t, x, y, z, p.stage, k);
        else {
          // three kinds of vegetables, one kind to a row
          const kind = (j + p.x) % 3, grown = 0.5 + 0.5 * hash(p.x, p.y);
          if (kind === 0) cabbage(t, x, y, z, 0.13 + 0.06 * grown * hash(k, 2), k);
          else if (kind === 1 && i % 2 === 0) beans(t, x, y, z, grown, k);
          else if (kind === 2) for (let n = 0; n < 4; n++) blade(t, [x, y, z], (hash(k, n) - 0.5) * 0.16, (hash(n, k) - 0.5) * 0.12, 0.12 + 0.06 * hash(n, 1), 0.016, "#78bc62", 1, 0.3);
        }
      }
    }
    // stooks on the harvested field
    if (p.stage === "stubble" && !p.garden) {
      for (let s = 0; s < p.w; s += 2) {
        const x = p.x + s + 0.7, z = p.y + p.h / 2 + (hash(s, p.y) - 0.5), y = height(x, z) + 0.08;
        for (let n = 0; n < 14; n++) {
          const a = n * 0.45;
          blade(t, [x + Math.cos(a) * 0.16, y, z + Math.sin(a) * 0.16], -Math.cos(a) * 0.13, -Math.sin(a) * 0.13, 0.4, 0.05, "#eccb72", 0.8 + 0.4 * hash(n, s), 0);
        }
      }
    }
  }
  return t.geometry();
}

/** The material of the plants: `userData.time.value` in seconds moves them in the wind. */
export function cropMaterial(): THREE.MeshLambertMaterial {
  const time = { value: 0 };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.userData.time = time;
  // deno-lint-ignore no-explicit-any
  m.onBeforeCompile = (shader: any) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\nattribute float aSway;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float ph = uTime * 1.9 + position.x * 1.7 + position.z * 1.1;
      transformed.x += aSway * 0.055 * (sin(ph) + 0.4 * sin(ph * 2.3));
      transformed.z += aSway * 0.025 * cos(ph * 0.8);`,
    );
  };
  return m;
}
