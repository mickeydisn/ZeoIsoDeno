/** The small things a second town draws itself (fields, gardens, fences, well, stacks, scaffolds): coloured boxes. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { PlanProp } from "@iso-engine/game/townPlan.ts";

/** A box: middle of its foot (x east, y up, z south), size, colour. */
export type Block = [number, number, number, number, number, number, string];

const unit = new THREE.BoxGeometry(1, 1, 1);

/** All the boxes as one geometry, with the attributes of the buildings (so it merges with them). */
export function blocksGeometry(list: Block[]): THREE.BufferGeometry {
  const per = unit.attributes.position.count, from = unit.index!.array;
  const pos = new Float32Array(list.length * per * 3), nor = new Float32Array(list.length * per * 3);
  const col = new Float32Array(list.length * per * 3), index = new Uint32Array(list.length * from.length);
  const c = new THREE.Color();
  list.forEach(([x, y, z, w, h, d, hex], k) => {
    c.set(hex);
    for (let i = 0; i < per; i++) {
      const at = (k * per + i) * 3, p = unit.attributes.position;
      pos.set([x + p.getX(i) * w, y + h / 2 + p.getY(i) * h, z + p.getZ(i) * d], at);
      nor.set([unit.attributes.normal.getX(i), unit.attributes.normal.getY(i), unit.attributes.normal.getZ(i)], at);
      col.set([c.r, c.g, c.b], at);
    }
    for (let i = 0; i < from.length; i++) index[k * from.length + i] = from[i] + k * per;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(new Float32Array(list.length * per * 4), 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/** The boxes of a prop; `height` gives the ground under a point. */
export function propBlocks(p: PlanProp, height: (x: number, z: number) => number): Block[] {
  const out: Block[] = [];
  const box = (x: number, z: number, w: number, h: number, d: number, color: string, up = 0) => out.push([x, height(x, z) + up, z, w, h, d, color]);
  const { x, y, w, h } = p;
  if (p.type === "field" || p.type === "garden") {
    const field = p.type === "field";
    for (let j = 0; j < h * 2; j++) {
      const z = y + j / 2 + 0.25;
      for (let i = 0; i < w; i++) {
        box(x + i + 0.5, z, 0.98, 0.05, 0.46, "#7a5c3e");
        for (let k = 0; k < 3; k++) {
          const at = x + i + 0.18 + k * 0.32;
          if (field) box(at, z, 0.2, 0.28, 0.2, (i + j + k) % 3 ? "#cdb368" : "#b89c52", 0.04);
          else if ((i + k) % 3 !== 2) box(at, z, 0.18, 0.13, 0.18, j % 2 ? "#6f9a42" : "#8cb052", 0.04);
        }
      }
    }
  } else if (p.type === "fence") {
    const post = (px: number, pz: number) => box(px, pz, 0.1, 0.45, 0.1, "#6b4a2c");
    for (let i = 0; i <= w; i++) for (const pz of [y, y + h]) {
      post(x + i, pz);
      if (i < w) box(x + i + 0.5, pz, 1, 0.06, 0.05, "#8a6238", 0.3);
    }
    for (let j = 1; j < h; j++) post(x + w, y + j);
    for (let j = 0; j < h; j++) box(x + w, y + j + 0.5, 0.05, 0.06, 1, "#8a6238", 0.3);
  } else if (p.type === "well") {
    const cx = x + 0.5, cz = y + 0.5;
    for (const [dx, dz, bw, bd] of [[0, -0.36, 0.9, 0.18], [0, 0.36, 0.9, 0.18], [-0.36, 0, 0.18, 0.54], [0.36, 0, 0.18, 0.54]]) box(cx + dx, cz + dz, bw, 0.42, bd, "#9a958a");
    box(cx, cz, 0.54, 0.25, 0.54, "#2f5d73");
    for (const dx of [-0.38, 0.38]) box(cx + dx, cz, 0.09, 1.2, 0.09, "#6b4a2c");
    box(cx, cz, 0.86, 0.07, 0.07, "#6b4a2c", 0.95);
    box(cx, cz, 1.15, 0.12, 0.8, "#9c4a34", 1.2);
  } else {
    for (let i = 0; i < w; i++) for (let k = 0; k < 3; k++) box(x + i + 0.5, y + 0.3 + k * 0.28, 0.85, 0.22, 0.24, k % 2 ? "#8a6238" : "#7a5430");
  }
  return out;
}

/** The scaffold of a house being built: four poles and two floors of planks. */
export function scaffoldBlocks(x: number, y: number, w: number, h: number, ground: number): Block[] {
  const out: Block[] = [];
  for (const px of [x + 0.15, x + w / 2, x + w - 0.15]) for (const pz of [y + 0.15, y + h - 0.15]) out.push([px, ground, pz, 0.12, 1.7, 0.12, "#8a6238"]);
  for (const up of [0.75, 1.55]) for (const pz of [y + 0.15, y + h - 0.15]) out.push([x + w / 2, ground + up, pz, w - 0.1, 0.08, 0.3, "#c29a62"]);
  out.push([x + w / 2, ground, y + h / 2, w * 0.6, 0.4, h * 0.6, "#b9a789"]);
  return out;
}
