/**
 * The parts shared by the engine and the wagons. Frame of the train kits: x across, y ahead
 * (the front of a car), z up, in tiles, the rail head at z = 0.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { box, cyl } from "./hameauOutils.ts";

/** How far a wheel stands from the middle of the track. */
export const GAUGE = 0.25;
/** The moving parts are drawn this high, so that the shade of the ground does not stick to one side of them. */
export const LIFT = 1;

/** A bar across the car, from x0 to x1. */
export const cross = (x0: number, x1: number, y: number, z: number, r: number, role: string, sides = 6): Primitive => rod([x0, y, z], [x1, y, z], r, r, role, sides);
/** A bar along the car, from y0 to y1. */
export const along = (x: number, y0: number, y1: number, z: number, r: number, role: string, sides = 6): Primitive => rod([x, y0, z], [x, y1, z], r, r, role, sides);
/** A row of rivet heads from a to b. */
export const studs = (a: Vec3, b: Vec3, n: number, role = "wIronHi", r = 0.018): Primitive[] =>
  Array.from({ length: n }, (_, i) => box(role, r * 2, r * 2, r * 1.4, a[0] + ((b[0] - a[0]) * i) / (n - 1), a[1] + ((b[1] - a[1]) * i) / (n - 1), a[2] + ((b[2] - a[2]) * i) / (n - 1) - r * 0.7));

/** One wheel, its axle along x: steel tyre, painted face, spokes, hub. */
export function wheelAt(x: number, y: number, z: number, r: number, paint: string, spokes: number): Primitive[] {
  const s = Math.sign(x), n = spokes > 4 ? 12 : 8, at = (a: number, k: number, dx = 0): Vec3 => [x + dx, y + Math.cos(a) * k, z + Math.sin(a) * k];
  // the tyre shows round the dark hollow of the wheel; the painted spokes stand over it
  const out: Primitive[] = [cross(x - s * 0.02, x + s * 0.012, y, z, r, "wIronHi", n), cross(x + s * 0.008, x + s * 0.018, y, z, r * 0.78, "wSoot", n)];
  for (let i = 0; i < spokes; i++) out.push(rod(at((i / spokes) * Math.PI * 2, r * 0.15, s * 0.024), at((i / spokes) * Math.PI * 2, r * 0.82, s * 0.024), r * 0.12, r * 0.09, paint, 3));
  out.push(cross(x + s * 0.015, x + s * 0.042, y, z, r * 0.27, paint, 4));
  if (spokes > 4) out.push(cross(x + s * 0.04, x + s * 0.058, y, z, r * 0.12, "wBrassHi", 4));
  return out;
}

/** Two wheels and their axle, round (0, 0, LIFT). */
export function wheelSet(r: number, paint = "wIron", spokes = 4): Primitive[] {
  return [...wheelAt(-GAUGE - 0.03, 0, LIFT, r, paint, spokes), ...wheelAt(GAUGE + 0.03, 0, LIFT, r, paint, spokes), cross(-GAUGE, GAUGE, 0, LIFT, r * 0.16, "wSoot", 4)];
}

/** Two sprung buffers and a hook on a beam at the end `s` (+1 front, -1 back) of a car whose end is at `y`. */
export function buffers(y: number, s: number, z: number, w: number, paint = "wRed"): Primitive[] {
  const out: Primitive[] = [box(paint, w, 0.07, 0.11, 0, y - s * 0.035, z - 0.055)];
  for (const x of [-w * 0.34, w * 0.34]) out.push(along(x, y, y + s * 0.05, z, 0.028, "wIron", 6), along(x, y + s * 0.045, y + s * 0.07, z, 0.055, "wIronHi", 5));
  out.push(box("wSoot", 0.05, 0.09, 0.045, 0, y + s * 0.03, z - 0.04), along(0, y + s * 0.05, y + s * 0.11, z - 0.02, 0.016, "wRust", 5));
  return out;
}

const SEG: Record<string, string> = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abfgcd" };

/** A number painted on the side `x` of a car, on its own dark plate. */
export function numberPlate(x: number, y: number, z: number, text: string): Primitive[] {
  const s = Math.sign(x), h = 0.11, w = 0.05, t = 0.014, out: Primitive[] = [box("wSoot", 0.012, text.length * 0.075 + 0.04, h + 0.05, x, y, z - 0.025)];
  [...text].forEach((c, i) => {
    const cy = y - s * ((i - (text.length - 1) / 2) * 0.075), face = x + s * 0.01;
    const bar = (dy: number, dz: number, sy: number, sz: number) => box("wEnd", 0.006, sy, sz, face, cy + s * -dy, z + dz);
    const at: Record<string, Primitive> = {
      a: bar(0, h - t, w, t), g: bar(0, h / 2 - t / 2, w, t), d: bar(0, 0, w, t),
      f: bar(-w / 2 + t / 2, h / 2, t, h / 2), b: bar(w / 2 - t / 2, h / 2, t, h / 2), e: bar(-w / 2 + t / 2, 0, t, h / 2), c: bar(w / 2 - t / 2, 0, t, h / 2),
    };
    for (const k of SEG[c] ?? "") out.push(at[k]);
  });
  return out;
}

/** A lantern: iron case, glass that always glows. */
export function lantern(x: number, y: number, z: number, k = 1): Primitive[] {
  return [box("wIron", 0.12 * k, 0.1 * k, 0.025, x, y, z), box("wBrass", 0.1 * k, 0.08 * k, 0.1 * k, x, y, z + 0.02), box("wLamp", 0.075 * k, 0.02, 0.075 * k, x, y + 0.045 * k, z + 0.032),
    box("wIron", 0.13 * k, 0.11 * k, 0.025, x, y, z + 0.02 + 0.1 * k), cyl("wIronHi", 0.025 * k, 0.04, x, y, z + 0.04 + 0.1 * k, 6)];
}
