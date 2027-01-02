/**
 * What the workshops of age 3 are built of: a tall ground floor of piers and arched bays, a storey of brick with its
 * great glazed windows or its rows of arches, stacks banded with iron, hoists. Walls are drawn along N.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

/** The top of the ground floor's cornice: the storey above starts here. */
export const FLOOR = 0.88;
const GROUND = 0.82;
export type Stone = "brickA" | "cut";
export const courseOf = (base: Stone): string => (base === "brickA" ? "brickPale" : "cutTop");

/** An arched opening: dark or glowing inside, a ring of voussoirs. */
export function arch(x: number, z: number, w: number, h: number, ring: string, y = -0.52, fill = "dark", n = 8): Primitive[] {
  const r = w / 2, spring = z + h - r;
  const out: Primitive[] = [box(fill, w, 0.03, h - r, x, y, z), rod([x, y - 0.014, spring], [x, y + 0.014, spring], r, r, fill, 14)];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    out.push(box(ring, ((r + 0.03) * Math.PI) / n - 0.008, 0.055, 0.1, x - Math.cos(a) * (r - 0.02), y - 0.012, spring + Math.sin(a) * (r - 0.02), 0, 0, a - Math.PI / 2));
  }
  return out;
}

/** A large workshop window: panes behind a frame of small wood. */
export function glazing(x: number, z: number, w: number, h: number, ring: string, y = -0.53, glass = "glass"): Primitive[] {
  const out: Primitive[] = [box(glass, w, 0.03, h, x, y, z), box(ring, w + 0.1, 0.07, 0.05, x, y, z - 0.05), box(ring, w + 0.1, 0.07, 0.06, x, y, z + h)];
  const cols = Math.max(2, Math.round(w / 0.15));
  for (let i = 0; i <= cols; i++) out.push(box("wIron", 0.022, 0.04, h, x - w / 2 + (w * i) / cols, y - 0.006, z));
  for (const t of [0.36, 0.7]) out.push(box("wIron", w, 0.04, 0.02, x, y - 0.006, z + h * t));
  return out;
}

/** The iron cross of a tie rod's end. */
export const tie = (x: number, z: number): Primitive[] => [0.8, -0.8].map((a) => box("wIron", 0.035, 0.02, 0.17, x, -0.535, z - 0.08, 0, 0, a));

/** The ground floor: piers, and a great arched bay (`front` in it), a door, or a glazed arch. */
export function groundFloor(base: Stone, how: "bay" | "door" | "window" | "blank", front: Primitive[] = [], glow = false): Primitive[] {
  const course = courseOf(base);
  const out: Primitive[] = [box(base, 1, 0.11, GROUND, 0, -0.45, 0), box(course, 1.02, 0.15, 0.08, 0, -0.45, GROUND - 0.02), box(base === "cut" ? "stoneB" : "cut", 1.01, 0.13, 0.09, 0, -0.45, 0)];
  for (const x of [-0.44, 0.44]) out.push(box(base, 0.13, 0.09, GROUND - 0.06, x, -0.53, 0), box(course, 0.15, 0.11, 0.05, x, -0.53, GROUND - 0.09), box(course, 0.15, 0.11, 0.06, x, -0.53, 0.09));
  if (how === "door") out.push(...arch(0, 0, 0.44, 0.72, course, -0.52, "woodDark"), ...[0.18, 0.42].map((z) => box("wIron", 0.38, 0.02, 0.04, 0, -0.545, z)), box("wIronHi", 0.04, 0.03, 0.05, 0.13, -0.55, 0.3));
  else if (how === "window") out.push(...arch(0, 0.12, 0.56, 0.58, course, -0.52, glow ? "wGlow" : "glass"), ...[-0.14, 0, 0.14].map((x) => box("wIron", 0.022, 0.03, 0.54, x, -0.54, 0.12)), box("wIron", 0.56, 0.03, 0.022, 0, -0.54, 0.4), box(course, 0.68, 0.1, 0.05, 0, -0.52, 0.08));
  else if (how === "bay") out.push(...arch(0, 0, 0.66, 0.72, course), ...front);
  else out.push(...arch(0, 0.06, 0.5, 0.62, course, -0.5, base), ...tie(0, 0.42));
  return out;
}

/** The storey over the ground floor, up to `top`: its wall of `role`, piers of `pier` between the bays. */
export const storey = (role: string, pier: string, top: number, inside: Primitive[]): Primitive[] => [
  box(role, 1, 0.11, top - FLOOR + 0.02, 0, -0.45, FLOOR - 0.02), ...[-0.45, 0.45].map((x) => box(pier, 0.1, 0.07, top - FLOOR, x, -0.52, FLOOR)), ...inside,
];
/** The corner of the walls, from the ground to `top`, its stones in two tones. */
export const quoins = (a: string, b: string, top: number): Primitive[] => [
  box(a, 0.17, 0.17, top, -0.5, -0.5, 0), ...Array.from({ length: Math.floor(top / 0.24) }, (_, i) => box(b, i % 2 ? 0.25 : 0.19, i % 2 ? 0.19 : 0.25, 0.1, -0.48, -0.48, 0.1 + i * 0.24)),
];

/** A tapered brick stack, banded with iron, its mouth and its smoke. */
export function bigStack(x: number, y: number, z: number, h: number, r: number, rng: Rng, glow = false, puffs = 3): Primitive[] {
  const out: Primitive[] = [{ shape: "lathe", sides: 8, role: "brickA", pos: [x, y, z], profile: [[r, 0], [r * 0.62, h], [0, h]] }];
  for (const t of [0.3, 0.68]) out.push(cyl("wIron", r * (1 - 0.38 * t) + 0.012, 0.035, x, y, z + h * t, 8));
  out.push(cyl("brickPale", r * 0.76, 0.07, x, y, z + h, 8), cyl(glow ? "wGlow" : "dark", r * 0.52, 0.012, x, y, z + h + 0.07, 8));
  for (let i = 0; i < puffs; i++) out.push(rock("smoke", x + 0.05 * i, y + 0.03 * i, z + h + 0.2 + 0.17 * i, r * (0.55 + 0.2 * i), r * (0.55 + 0.2 * i), r * 0.45, rng, 0.2, 0));
  return out;
}

/** A hoist: its jib out from the wall over N, the rope and the load. */
export const jib = (x: number, z: number, drop: number, load: string): Primitive[] => [
  box("woodDark", 0.07, 0.34, 0.07, x, -0.64, z), rod([x, -0.52, z - 0.22], [x, -0.74, z], 0.022, 0.022, "woodDark", 4), rod([x, -0.77, z], [x, -0.77, z - drop], 0.01, 0.01, "wRope", 4), box(load, 0.17, 0.15, 0.14, x, -0.77, z - drop - 0.13),
];
/** An iron marquee over a stall: a sheet on two brackets, its lip in the trade's colour. */
export const marquee = (tint: string): Primitive[] => [
  box("wPlate", 0.92, 0.36, 0.035, 0, -0.66, 0.78, 0, 0.22), box(tint, 0.94, 0.03, 0.08, 0, -0.84, 0.7),
  ...[-0.4, 0.4].flatMap((x) => [rod([x, -0.5, 0.58], [x, -0.78, 0.76], 0.018, 0.018, "wIron", 4), rod([x, -0.52, 0.8], [x, -0.78, 0.76], 0.018, 0.018, "wIron", 4)]),
];
