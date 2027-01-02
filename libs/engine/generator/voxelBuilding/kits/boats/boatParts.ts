/**
 * The parts of the boats (kits "boats"): plank hulls, dirty cloth sails, ropes, lanterns.
 * Frame: x forward (the bow is at +x), y to the side, z up, z = 0 is the water.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp/camp.ts";
import { skin } from "../camp/age1.ts";
import { box, cyl } from "../drawing/hameauOutils.ts";

/** A cross section of a hull: place along x, half width at the deck, half width at the bottom, deck height. */
export type Station = [x: number, top: number, bottom: number, sheer: number];

/** A four-sided skin, as two triangles (a, b, c, d go round it). */
export const panel = (role: string, a: Vec3, b: Vec3, c: Vec3, d: Vec3, t = 0.03): Primitive[] => [skin(role, a, b, c, t), skin(role, a, c, d, t)];

const BOTTOM = -0.04;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The point of the side `s` (-1 or 1) of a station, `k` of the way from the bottom to the deck. */
const side = ([x, top, bottom, sheer]: Station, s: number, k: number): Vec3 => [x, s * lerp(bottom, top, Math.sin(k * Math.PI / 2)), lerp(BOTTOM, sheer, k)];

/** Cross sections along a smooth curve through the drawn ones: a rounded plan, a bow that rises. */
function faired(plan: Station[], count = 14): Station[] {
  const first = plan[0][0], last = plan[plan.length - 1][0];
  return Array.from({ length: count }, (_, i) => {
    // closer together at the two ends, where the curve turns
    const x = first + (last - first) * (0.5 - 0.5 * Math.cos((i / (count - 1)) * Math.PI) * 0.8 - 0.1 + 0.2 * (i / (count - 1)));
    let k = 0;
    while (k < plan.length - 2 && plan[k + 1][0] < x) k++;
    const t = Math.max(0, Math.min(1, (x - plan[k][0]) / (plan[k + 1][0] - plan[k][0])));
    const at = (c: 1 | 2 | 3) => {
      const p0 = plan[Math.max(0, k - 1)][c], p1 = plan[k][c], p2 = plan[k + 1][c], p3 = plan[Math.min(plan.length - 1, k + 2)][c];
      return Math.max(0.005, 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t));
    };
    // the sheer: the rail sweeps up towards the bow
    const u = (x - first) / (last - first);
    return [x, at(1), at(2), at(3) + 0.1 * Math.max(0, u - 0.55) ** 2 / 0.2];
  });
}

/**
 * A hull of planks: each side is made of strakes (one role each, from the bottom up), with a rail
 * along the top, the two ends closed, and a deck `inside` below the rail.
 */
export function hull(plan: Station[], strakes: string[], rail: string, deck: string, inside = 0.04): Primitive[] {
  const out: Primitive[] = [], n = strakes.length, stations = faired(plan);
  for (let i = 0; i + 1 < stations.length; i++) {
    const a = stations[i], b = stations[i + 1];
    for (const s of [-1, 1]) {
      strakes.forEach((role, k) => out.push(...panel(role, side(a, s, k / n), side(b, s, k / n), side(b, s, (k + 1) / n), side(a, s, (k + 1) / n))));
      out.push(rod(side(a, s, 1), side(b, s, 1), 0.022, 0.022, rail, 5));
    }
    const low = (st: Station, s: number): Vec3 => [st[0], s * st[1] * 0.9, st[3] - inside];
    out.push(...panel(deck, low(a, -1), low(b, -1), low(b, 1), low(a, 1), 0.02));
  }
  for (const end of [stations[0], stations[stations.length - 1]]) {
    strakes.forEach((role, k) => out.push(...panel(role, side(end, -1, k / n), side(end, 1, k / n), side(end, 1, (k + 1) / n), side(end, -1, (k + 1) / n))));
  }
  return out;
}

/** A rope from a to b. */
export const cord = (a: Vec3, b: Vec3, r = 0.008, role = "rope"): Primitive => rod(a, b, r, r, role, 4);

/** A mast standing at (x, y) from z0 up to z1, with its iron collar. */
export const mast = (x: number, z0: number, z1: number, r = 0.035, y = 0): Primitive[] => [
  rod([x, y, z0], [x, y, z1], r, r * 0.65, "spar", 7),
  cyl("iron", r * 1.25, 0.04, x, y, z0 + (z1 - z0) * 0.12, 7),
];

/**
 * A square sail of dirty cloth hung from a yard: width `w` across the boat (turned `turn` radians
 * so that it shows from above), from `z0` up to `z1`, the middle bellying forward. Patched and roped.
 */
export function sail(x: number, z0: number, z1: number, w: number, belly: number, turn = 0.5): Primitive[] {
  const cols = 4, rows = 3, out: Primitive[] = [], c = Math.cos(turn), s = Math.sin(turn);
  const at = (i: number, k: number, lift = 0): Vec3 => {
    const u = i / cols - 0.5, v = k / rows;
    const width = w * (1 - 0.08 * v), fwd = belly * Math.cos(u * Math.PI) * Math.sin((0.15 + v * 0.85) * Math.PI) + lift;
    // the lower edge hangs a little between its ropes
    const sag = k === 0 ? 0.045 * Math.abs(Math.sin(i * Math.PI / 2)) : 0;
    return [x + fwd * c - u * width * s, u * width * c + fwd * s, z0 + (z1 - z0) * v + sag];
  };
  const tones = ["sail", "sailB", "sail", "sailC"];
  for (let i = 0; i < cols; i++) {
    for (let k = 0; k < rows; k++) out.push(...panel(i === 1 && k === 0 ? "patch" : tones[(i + k) % 4], at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), 0.015));
  }
  // the yard, the ropes of the seams and the two sheets
  out.push(rod(at(-0.3, rows), at(cols + 0.3, rows), 0.02, 0.02, "spar", 6));
  for (const i of [1, 2, 3]) for (let k = 0; k < rows; k++) out.push(cord(at(i, k, 0.014), at(i, k + 1, 0.014), 0.006, "seam"));
  for (const i of [0, cols]) out.push(cord(at(i, 0), [x - 0.25, (i ? 1 : -1) * w * 0.32, 0.2]));
  return out;
}

/** A lantern on a short post: it glows at night. */
export const lantern = (x: number, y: number, z: number): Primitive[] => [
  cyl("iron", 0.01, 0.1, x, y, z, 4), box("lamp", 0.085, 0.085, 0.09, x, y, z + 0.1), box("iron", 0.11, 0.11, 0.02, x, y, z + 0.19),
];

/** A coil of rope lying on the deck. */
export const coil = (x: number, y: number, z: number, r = 0.07): Primitive[] => [
  cyl("rope", r, 0.02, x, y, z, 9), cyl("tar", r * 0.45, 0.022, x, y, z, 9), cyl("rope", r * 0.8, 0.02, x, y, z + 0.018, 9, r * 0.7),
];

/** A small barrel with its two iron hoops. */
export const cask = (x: number, y: number, z: number, r = 0.07, h = 0.16): Primitive[] => [
  cyl("plankB", r, h, x, y, z, 8), cyl("iron", r * 1.06, 0.015, x, y, z + h * 0.2, 8), cyl("iron", r * 1.06, 0.015, x, y, z + h * 0.75, 8),
];

/** A hatch: its raised frame, two boards and a ring. */
export const hatch = (x: number, y: number, z: number, sx = 0.34, sy = 0.3): Primitive[] => [
  box("tarB", sx, sy, 0.035, x, y, z), box("plankB", sx - 0.07, sy / 2 - 0.045, 0.012, x, y - sy / 4 + 0.012, z + 0.035),
  box("plankB", sx - 0.07, sy / 2 - 0.045, 0.012, x, y + sy / 4 - 0.012, z + 0.035), box("iron", 0.04, 0.04, 0.012, x + sx / 4, y, z + 0.048),
];

/** A crew place: a bench with its two legs. */
export const bench = (x: number, y: number, z: number, turn = 0): Primitive[] => [
  box("plank", 0.3, 0.09, 0.025, x, y, z + 0.08, turn), box("tarB", 0.04, 0.08, 0.08, x - 0.11 * Math.cos(turn), y - 0.11 * Math.sin(turn), z, turn),
  box("tarB", 0.04, 0.08, 0.08, x + 0.11 * Math.cos(turn), y + 0.11 * Math.sin(turn), z, turn),
];
