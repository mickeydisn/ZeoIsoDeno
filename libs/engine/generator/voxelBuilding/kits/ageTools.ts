/**
 * Small drawing tools shared by the buildings of ages 4 and 5 (kit "ages"): output stock, stone walls,
 * sailcloth, crates, jars and wheels. Frame: x east, y south, z up, origin at the middle of the footprint.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { box, cyl, type Rng } from "./hameauOutils.ts";

/** One building: the drawing's chance, the output pile's chance, the fill 0..1. */
export type AgePiece = (rng: Rng, hr: Rng, fill: number) => Primitive[];

/** The output pile: a grid of `nx` x `ny` places from (x, y), `layers` high; `fill` says how many are taken. */
export function stock(fill: number, x: number, y: number, nx: number, ny: number, dx: number, dy: number, layers: number, dz: number, draw: (x: number, y: number, z: number, i: number) => Primitive[]): Primitive[] {
  const out: Primitive[] = [], n = Math.ceil(fill * nx * ny * layers);
  for (let i = 0; i < n; i++) out.push(...draw(x + (i % nx) * dx, y + (Math.floor(i / nx) % ny) * dy, Math.floor(i / (nx * ny)) * dz, i));
  return out;
}

/** Cut stone walls of a rectangle [x0, x1] x [y0, y1], height h, with a darker base and a pale top course. */
export function stoneBlock(x0: number, x1: number, y0: number, y1: number, h: number, z = 0, role = "cut"): Primitive[] {
  const w = x1 - x0, d = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [box(role, w, d, h, cx, cy, z), box("stoneDark", w + 0.05, d + 0.05, 0.1, cx, cy, z), box("cutTop", w + 0.06, d + 0.06, 0.06, cx, cy, z + h - 0.06)];
}

/** A wooden crate of side s: a box with darker edges on top. */
export function crate(x: number, y: number, z: number, s: number, rz = 0, role = "plankPale"): Primitive[] {
  const e = s * 0.12, out: Primitive[] = [box(role, s, s, s * 0.8, x, y, z, rz)];
  const c = Math.cos(rz), sn = Math.sin(rz), at = (u: number, v: number): [number, number] => [x + u * c - v * sn, y + u * sn + v * c];
  for (const v of [-1, 1]) {
    const a = at(0, v * (s - e) / 2), b = at(v * (s - e) / 2, 0);
    out.push(box("woodDark", s, e, e, a[0], a[1], z + s * 0.8, rz), box("woodDark", e, s, e, b[0], b[1], z + s * 0.8, rz));
  }
  out.push(box("woodDark", s * 1.15, e, e * 0.6, x, y, z + s * 0.8, rz + 0.785));
  return out;
}

/** A stoneware jar: round belly, narrow neck, cork lid. */
export function jar(x: number, y: number, z: number, s: number, role = "glaze"): Primitive[] {
  return [
    { shape: "lathe", sides: 9, role, pos: [x, y, z], profile: [[0.6 * s, 0], [s, 0.45 * s], [s, 1.3 * s], [0.55 * s, 1.75 * s], [0.55 * s, 1.9 * s], [0, 1.9 * s]] },
    cyl("cork", 0.45 * s, 0.25 * s, x, y, z + 1.9 * s, 8),
  ];
}

/** A wheel standing in the plane facing `axis` ("x" or "y"): a rim of blocks, four spokes and a hub. */
export function wheel(x: number, y: number, z: number, r: number, axis: "x" | "y", role = "wheel", part?: number): Primitive[] {
  const P = (a: number, k: number): Vec3 => axis === "y" ? [x + Math.cos(a) * r * k, y, z + Math.sin(a) * r * k] : [x, y + Math.cos(a) * r * k, z + Math.sin(a) * r * k];
  const out: Primitive[] = [];
  for (let i = 0; i < 10; i++) out.push(rod(P((i / 10) * 6.283, 1), P(((i + 1) / 10) * 6.283, 1), r * 0.14, r * 0.14, role, 5));
  for (let i = 0; i < 4; i++) out.push(rod(P((i / 4) * 6.283, 0), P((i / 4) * 6.283, 0.95), r * 0.07, r * 0.07, "woodDark", 4));
  const d = r * 0.18;
  out.push(rod(axis === "y" ? [x, y - d, z] : [x - d, y, z], axis === "y" ? [x, y + d, z] : [x + d, y, z], r * 0.2, r * 0.2, "iron", 7));
  return part === undefined ? out : out.map((p) => ({ ...p, part }));
}

/** A sailcloth awning on four posts over [x0, x1] x [y0, y1], striped, higher on the north side. */
export function awning(x0: number, x1: number, y0: number, y1: number, zLow: number, zHigh: number, roleA = "sail", roleB = "sailStripe", stripes = 5): Primitive[] {
  const out: Primitive[] = [], w = (x1 - x0) / stripes, d = y1 - y0, a = Math.atan2(zHigh - zLow, d);
  for (let i = 0; i < stripes; i++) out.push(box(i % 2 ? roleB : roleA, w, d / Math.cos(a), 0.035, x0 + (i + 0.5) * w, (y0 + y1) / 2, (zLow + zHigh) / 2, 0, -a));
  for (const x of [x0 + 0.06, x1 - 0.06]) out.push(cyl("pole", 0.04, zHigh, x, y0 + 0.06, 0, 6), cyl("pole", 0.04, zLow, x, y1 - 0.06, 0, 6));
  return out;
}

/** A pointed tent of sailcloth: a cone with a pole tip and a dark door on the south. */
export function tent(x: number, y: number, r: number, h: number, role = "sail", stripe = "sailStripe"): Primitive[] {
  return [
    { shape: "lathe", sides: 8, role, pos: [x, y, 0], profile: [[r, 0], [r * 0.9, h * 0.35], [0.04, h], [0, h]] },
    { shape: "lathe", sides: 8, role: stripe, pos: [x, y, 0.001], profile: [[r * 1.02, 0], [r * 0.97, h * 0.16], [0, h * 0.16]] },
    box("dark", r * 0.45, 0.04, h * 0.4, x, y + r * 0.9, 0),
    cyl("pole", 0.025, 0.2, x, y, h - 0.03, 5),
  ];
}

/** A lantern hung at the arm of its post (the owner refuses flags). */
export const hangingLamp = (x: number, y: number, z: number, h: number, role = "flagRed"): Primitive[] => [
  cyl("pole", 0.025, h, x, y, z, 4), box("pole", 0.2, 0.03, 0.03, x + 0.08, y, z + h - 0.04),
  cyl("iron", 0.07, 0.025, x + 0.16, y, z + h - 0.1, 4), cyl(role, 0.055, 0.12, x + 0.16, y, z + h - 0.22, 4),
];
