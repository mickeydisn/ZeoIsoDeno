/**
 * The life at the foot of a block of flats on a paved street: a lit shop window under a striped awning,
 * and a terrace with two people at a table. Only the drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { GameState, Placed } from "@iso-engine/game/types.ts";
import { Crowd } from "./crowd.ts";

const BLOCKS = new Set(["townblock", "cornerblock", "tower"]);
const AWNINGS = [0xc0392b, 0x2e7d52, 0x2b5f9e];

export interface Front {
  id: number;
  /** Middle of the front, on its edge toward the street. */
  x: number;
  z: number;
  /** Unit step toward the street, and the width of the front. */
  out: [number, number];
  wide: number;
}

/** The side of a block that runs along the street (the first found), or null. Pure. */
export function frontOf(p: Placed, street: Set<string>): Front | null {
  const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (const out of [[0, 1], [0, -1], [1, 0], [-1, 0]] as [number, number][]) {
    if (!p.cells.some((c) => street.has(tileKey(c.x + out[0], c.y + out[1])))) continue;
    const x = out[0] ? (out[0] > 0 ? x1 + 1 : x0) : (x0 + x1 + 1) / 2;
    const z = out[1] ? (out[1] > 0 ? y1 + 1 : y0) : (y0 + y1 + 1) / 2;
    return { id: p.id, x, z, out, wide: out[0] ? y1 - y0 + 1 : x1 - x0 + 1 };
  }
  return null;
}

const lit = new THREE.MeshBasicMaterial({ color: 0xffd98a });
const awnings = AWNINGS.map((color) => new THREE.MeshLambertMaterial({ color }));
const wood = new THREE.MeshLambertMaterial({ color: 0x7a5230 });

export function shopMeshes(s: GameState, street: Set<string>, block: { x: number; y: number; size: number }, height: (x: number, z: number) => number): THREE.Mesh[] {
  const fronts = (s.placed ?? [])
    .filter((p) => p.built && BLOCKS.has(p.build) && p.x >= block.x && p.y >= block.y && p.x < block.x + block.size && p.y < block.y + block.size)
    .flatMap((p) => frontOf(p, street) ?? []);
  if (!fronts.length) return [];
  const out: THREE.Mesh[] = [], crowd = new Crowd(fronts.length * 2), at = new THREE.Vector3();
  let sitting = 0;
  for (const f of fronts) {
    const y = height(f.x, f.z), [ox, oz] = f.out, along: [number, number] = [Math.abs(oz), Math.abs(ox)];
    const box = (material: THREE.Material, long: number, high: number, deep: number, side: number, forward: number, up: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(along[0] ? long : deep, high, along[1] ? long : deep), material);
      mesh.position.set(f.x + along[0] * side + ox * forward, y + up, f.z + along[1] * side + oz * forward);
      out.push(mesh);
    };
    const half = f.wide / 4;
    for (const side of [-half, half]) box(lit, f.wide * 0.36, 0.5, 0.06, side, 0.03, 0.42);
    box(awnings[f.id % awnings.length], f.wide * 0.9, 0.07, 0.55, 0, 0.3, 0.82);
    // the table of the terrace, one tile in front, and two who sit at it
    box(wood, 0.34, 0.05, 0.34, half, 0.75, 0.34);
    box(wood, 0.06, 0.26, 0.06, half, 0.75, 0.21);
    for (const side of [-1, 1]) {
      const x = f.x + along[0] * (half + side * 0.34) + ox * 0.75, z = f.z + along[1] * (half + side * 0.34) + oz * 0.75;
      crowd.put(sitting++, at.set(x, y - 0.02, z), Math.atan2(-side * along[0], -side * along[1]), 0.72, side > 0 ? "cook" : "scholar", f.id * 2 + side, false);
    }
  }
  crowd.done(sitting, 0);
  return [...out, ...crowd.meshes];
}
