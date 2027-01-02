/**
 * A town facade: floors x bays of windows along a wall from `a` to `b` (tile frame, x east, y south),
 * the outside on the right of a -> b turned south (a west, b east: it looks south). Shop on the ground floor,
 * shutters, iron balconies on the chosen floors, cornices. Any town kit can use it.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { box } from "./hameauOutils.ts";

export interface Facade {
  a: [number, number];
  b: [number, number];
  /** Height of the ground floor and of each floor above it, number of floors above. */
  ground: number;
  step: number;
  floors: number;
  bays: number;
  shutter?: string;
  /** Floors with a balcony (1 = first above the shops). */
  balconies?: number[];
  /** Awning colour of each shop; none: plain ground floor windows (the courtyard side). */
  shops?: string[];
}

export function facade(f: Facade): Primitive[] {
  const dx = f.b[0] - f.a[0], dy = f.b[1] - f.a[1], len = Math.hypot(dx, dy), turn = Math.atan2(dy, dx);
  const ux = dx / len, uy = dy / len;
  /** A box at `u` along the wall, `out` in front of it, its base at z. */
  const at = (role: string, w: number, d: number, h: number, u: number, out: number, z: number) =>
    box(role, w, d, h, f.a[0] + ux * u - uy * out, f.a[1] + uy * u + ux * out, z, turn);
  const out: Primitive[] = [], bay = len / f.bays, win = Math.min(0.23, bay * 0.42);
  for (let k = 0; k < f.floors; k++) {
    const z = f.ground + k * f.step, tall = f.step * (k === f.floors - 1 ? 0.6 : 0.7);
    for (let i = 0; i < f.bays; i++) {
      const u = (i + 0.5) * bay;
      out.push(at("sill", win + 0.06, 0.02, tall + 0.06, u, 0.006, z + 0.05), at("glass", win, 0.012, tall, u, 0.022, z + 0.08));
      out.push(at("sill", win + 0.09, 0.05, 0.03, u, 0.025, z + 0.11 + tall));
      if (f.shutter) for (const s of [-1, 1]) out.push(at(f.shutter, win * 0.42, 0.018, tall, u + s * (win * 0.5 + win * 0.24), 0.02, z + 0.08));
    }
    if (f.balconies?.includes(k + 1)) {
      out.push(at("cut", len, 0.13, 0.045, len / 2, 0.065, z + 0.02), at("iron", len, 0.018, 0.022, len / 2, 0.12, z + 0.29));
      for (let u = 0.04; u < len; u += 0.11) out.push(at("iron", 0.014, 0.014, 0.23, u, 0.12, z + 0.065));
    } else out.push(at("sill", len, 0.03, 0.025, len / 2, 0.012, z - 0.012));
  }
  // the cornices: over the shops and under the roof
  const top = f.ground + f.floors * f.step;
  out.push(at("cut", len, 0.08, 0.07, len / 2, 0.035, f.ground - 0.06), at("sill", len, 0.13, 0.05, len / 2, 0.05, top - 0.02), at("cutB", len, 0.08, 0.05, len / 2, 0.03, top - 0.07));
  if (!f.shops) {
    for (let i = 0; i < f.bays; i++) out.push(at("glass", win, 0.015, f.ground * 0.5, (i + 0.5) * bay, 0.012, 0.16));
    return out;
  }
  const n = f.shops.length, wide = len / n;
  f.shops.forEach((awning, i) => {
    const u = (i + 0.5) * wide;
    out.push(at("shopWood", wide - 0.1, 0.03, f.ground - 0.12, u, 0.012, 0.02), at("shopGlass", wide - 0.24, 0.02, f.ground * 0.62, u, 0.035, 0.08));
    out.push(at("iron", 0.02, 0.022, f.ground * 0.62, u, 0.038, 0.08), at("sill", wide - 0.18, 0.025, 0.07, u, 0.04, f.ground - 0.19));
    // the awning: two steps of cloth, its hem
    if (awning) out.push(at(awning, wide - 0.14, 0.12, 0.03, u, 0.09, f.ground - 0.22), at(awning, wide - 0.14, 0.11, 0.03, u, 0.19, f.ground - 0.27), at(awning, wide - 0.14, 0.012, 0.05, u, 0.245, f.ground - 0.31));
  });
  return out;
}

/** A dormer standing out of the roof slope of a wall from `a` to `b`, at `u` along it, `back` behind the wall. */
export function dormer(a: [number, number], b: [number, number], u: number, back: number, z: number): Primitive[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), turn = Math.atan2(dy, dx), ux = dx / len, uy = dy / len;
  const at = (role: string, w: number, d: number, h: number, o: number, zz: number) => box(role, w, d, h, a[0] + ux * u - uy * o, a[1] + uy * u + ux * o, zz, turn);
  return [at("zincPale", 0.2, 0.22, 0.24, -back - 0.02, z), at("glass", 0.11, 0.012, 0.15, -back + 0.095, z + 0.05), at("sill", 0.26, 0.27, 0.035, -back - 0.02, z + 0.24), at("zinc", 0.16, 0.24, 0.04, -back - 0.03, z + 0.27)];
}
