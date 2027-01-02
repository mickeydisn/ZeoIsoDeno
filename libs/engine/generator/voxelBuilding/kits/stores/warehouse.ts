/**
 * What the great storage halls of ages 3 and 4 share (kits/stores/warehouse3.ts, kits/stores/warehouse4.ts): the roof of a hall three
 * or four tiles deep, laid tile by tile, and the goods that stand in it. A hall may turn, fork
 * and lean on another (building/grow/blocks.ts): its outer tiles carry the walls and the first slope (hallRoof), those
 * inside the rest of the roof (topRoof), a line of ridge where the hall is three tiles deep.
 */
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";
import { turnPrim } from "../../model/parts.ts";
import type { TileShape } from "../../types.ts";
import { rock, rod } from "../camp/camp.ts";
import { barrel, beam, box, cyl, moved, type Rng, trunk } from "../drawing/hameauOutils.ts";
import { type Ends, outerSides, slab } from "../village/house3.ts";
import { endsOf } from "../tiles/house.ts";

export interface HallRoof {
  /** Tiles from the front of the hall to its back. */
  deep: 3 | 4;
  /** Where the walls stop. */
  z: number;
  pitch: number;
  eave: number;
  /** The covering, its courses, its ridge. */
  role: string;
  course: string;
  ridge: string;
  /** Under the roof and along the eaves. */
  under: string;
  /** The rest of the roof stands this much higher, on a wall with openings: a nave between its aisles. */
  raise?: number;
  wall?: string;
}

type Plane = [number, number, number, number];
const NORMAL: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

interface Slopes {
  /** The sides the roof slopes down to, and the corners c (between sides c and c + 1) that are notches of the outline. */
  closed: readonly number[];
  notches: readonly number[];
  z: number;
  pitch: number;
  /** The eave, past the closed sides. */
  eave: number;
  /** How far from its lowest edge a slope goes on: half a tile where the ridge runs over the tile. */
  far: number;
  /** Does the ridge run along the inner edge of the tile? Not where another tile carries the slope on. */
  crest?: boolean;
}

/** The sets of sides that cover every notch, the smallest ones: a valley is where two slopes meet, so the union of these. */
function covers(notches: readonly number[]): number[][] {
  const all: number[][] = [];
  for (let m = 0; m < 1 << notches.length; m++) all.push([...new Set(notches.map((c, i) => (m >> i) & 1 ? (c + 1) % 4 : c))].sort());
  return all.filter((a, i) => !all.some((b, j) => (b.length < a.length || (b.length === a.length && j < i)) && b.every((s) => a.includes(s))));
}

/** The roof over one tile, whatever its outline: slopes, valleys, courses, hips and ridges. */
export function slopes(r: Pick<HallRoof, "role" | "course" | "ridge">, o: Slopes): Primitive[] {
  const { closed, notches, z, pitch, eave, far } = o, up = Math.atan(pitch), out: Primitive[] = [];
  const reach = (s: number) => 0.5 + (closed.includes(s) ? eave : 0), base = z;
  const box4: Plane[] = NORMAL.map(([x, y], s) => [x, y, 0, reach(s)]);
  // the height at distance d of side s: base + pitch * d
  const slope = (s: number): Plane => [pitch * NORMAL[s][0], pitch * NORMAL[s][1], 1, base + pitch * (0.5 + eave)];
  for (const pick of covers(notches)) {
    const sides = [...new Set([...closed, ...pick])];
    out.push({ shape: "hull", role: r.role, planes: [...box4, [0, 0, -1, -(z - 0.02)], [0, 0, 1, base + pitch * (far + eave)], ...sides.map(slope)] } as HullPrim);
  }
  const n = 6, line = (s: number, d: number, x0: number, x1: number) => {
    if (x1 - x0 > 0.03) out.push(turnPrim(box(r.course, x1 - x0, 0.034, 0.014, (x0 + x1) / 2, -0.5 - eave + d, base + d * pitch - 0.004, 0, up), s));
  };
  for (let i = 1; i <= n; i++) {
    const d = (i / n) * (1 + eave);
    if (d > far + eave - 0.03) break;
    for (const s of closed) line(s, d, closed.includes((s + 3) % 4) ? -0.5 - eave + d : -0.5, closed.includes((s + 1) % 4) ? 0.5 + eave - d : 0.5);
    // on both sides of a valley the courses stop at it
    for (const c of notches) line(c, d, Math.max(-0.5, 0.5 + eave - d), 0.5), line((c + 1) % 4, d, -0.5, Math.min(0.5, -0.5 - eave + d));
  }
  const peak = base + pitch * (far + eave);
  // hips, from the corner up
  for (const s of closed) {
    if (!closed.includes((s + 3) % 4)) continue;
    const a = -0.5 - eave, b = Math.min(0.5, a + far + eave);
    out.push(turnPrim(beam(r.ridge, [a, a, base + 0.015], [b, b, base + pitch * (b - a) + 0.015], 0.055), s));
  }
  // the ridge: down the middle of a line, along the inner edge of a tile whose slope ends there
  if (far < 1) {
    const open = [0, 1, 2, 3].filter((s) => !closed.includes(s));
    for (const s of open) out.push(turnPrim(box(r.ridge, 0.11, 0.56, 0.08, 0, -0.24, peak - 0.045), s));
  } else if (!o.crest) return out;
  else if (closed.length === 1) out.push(turnPrim(box(r.ridge, 1.02, 0.1, 0.08, 0, 0.455, peak - 0.05), closed[0]));
  else if (notches.length === 1) {
    const [a, b] = [notches[0], (notches[0] + 1) % 4];
    out.push(turnPrim(box(r.ridge, 1.02, 0.1, 0.08, 0, 0.455, peak - 0.05), a), turnPrim(box(r.ridge, 1.02, 0.1, 0.08, 0, 0.455, peak - 0.05), b));
  }
  return out;
}

/** The roof over an outer tile of a hall: from the eave to a tile's depth, turning in the angle of a wing. */
export function hallRoof(shape: TileShape, r: HallRoof): Primitive[] {
  const closed = outerSides(shape), notches = closed.length ? [] : shape.notches;
  if (!closed.length && !notches.length) return [];
  const out: Primitive[] = [box(r.under, 1, 1, 0.05, 0, 0, r.z - 0.04), ...slopes(r, { closed, notches, z: r.z, pitch: r.pitch, eave: r.eave, far: 1 })];
  for (const s of closed) {
    const e = endsOf(shape, s), c = -0.5 - r.eave, x0 = e.w ? c : -0.5, x1 = e.e ? -c : 0.5;
    out.push(turnPrim(box(r.under, x1 - x0, 0.055, 0.08, (x0 + x1) / 2, c, r.z - 0.05), s));
  }
  return out;
}

/** The roof over the tiles inside a hall: a line three tiles deep, two rows four tiles deep. On its own wall when it is raised. */
export function topRoof(shape: TileShape, r: HallRoof, v: number): Primitive[] {
  const closed = outerSides(shape), line = r.deep === 3;
  const notches = closed.length === 4 ? [] : line ? [0, 1, 2, 3].filter((c) => !closed.includes(c) && !closed.includes((c + 1) % 4)) : shape.notches;
  const low = r.z + r.pitch * (1 + r.eave), up = r.raise ?? 0, eave = up ? 0.09 : 0;
  const out = slopes(r, { closed, notches, z: low + up - (up ? r.pitch * eave : 0), pitch: r.pitch, eave, far: line ? 0.5 : 1, crest: true });
  if (!up) return out;
  const wall = r.wall ?? r.under;
  for (const s of closed) {
    const e = endsOf(shape, s);
    out.push(turnPrim(slab(wall, low - 0.25, low + up, 0.46, e, 0.1), s), turnPrim(slab(r.under, low + up - 0.08, low + up - 0.02, 0.5, e, 0.1), s));
    // openings for the light, a post between two
    for (const x of [-0.25, 0.25]) out.push(turnPrim(box((v + s) % 3 === 1 && x > 0 ? "lit" : "dark", 0.3, 0.02, up - 0.17, x, -0.465, low + 0.05), s));
  }
  for (const c of notches) out.push(turnPrim(box(wall, 0.08, 0.08, up + 0.25, 0.46, -0.46, low - 0.25), c));
  return out;
}

/** The post or pier in the angle of a wing, where the two walls meet. */
export const angles = (shape: TileShape, draw: () => Primitive[]): Primitive[] => outerSides(shape).length ? [] : shape.notches.flatMap((c) => draw().map((p) => turnPrim(p, c)));

/** A gable over a door, seen along N: its front on the wall, its little roof running back into the slope. */
export function crossGable(r: HallRoof, wall: string, w: number, z0: number, rise: number, front: number): Primitive[] {
  const h = w / 2, k = rise / h, body = (role: string, grow: number, y0: number, y1: number, lift: number): HullPrim => ({
    shape: "hull", role, planes: [[0, -1, 0, -y0], [0, 1, 0, y1], [0, 0, -1, -(z0 - 0.02)], [k, 0, 1, z0 + rise + lift + grow * k], [-k, 0, 1, z0 + rise + lift + grow * k], [1, 0, 0, h + grow], [-1, 0, 0, h + grow]],
  });
  return [body(wall, 0, -front, 0.5, 0), body(r.role, 0.07, -front - 0.1, 0.5, 0.05), body(wall, -0.05, -front - 0.115, 0, -0.02), box(r.ridge, 0.07, 0.5 + front + 0.12, 0.06, 0, (0.5 - front - 0.12) / 2, z0 + rise + 0.05 + 0.07 * k - 0.01)];
}

/** A shed roof that leans on the wall behind (S), open in front (N), on two posts. */
export function lean(r: Pick<HallRoof, "role" | "course">, post: string, high: number, low: number, goods: Primitive[]): Primitive[] {
  const up = Math.atan2(high - low, 0.98), len = Math.hypot(0.98, high - low);
  return [
    ...[-0.46, 0.46].flatMap((x) => [box(post, 0.075, 0.075, low, x, -0.36, 0), beam(post, [x, -0.36, low - 0.26], [x, -0.1, low + 0.12], 0.045)]), box(post, 1, 0.08, 0.08, 0, -0.36, low - 0.03),
    box(r.role, 1, len, 0.05, 0, 0.04, (high + low) / 2, 0, up), ...[0.2, 0.5, 0.8].map((t) => box(r.course, 1.002, 0.035, 0.02, 0, -0.45 + 0.98 * t, low + (high - low) * t + 0.045, 0, up)), ...goods,
  ];
}

/** A covered passage that runs north to south from wall to wall: a low wall, posts, its own small ridge. */
export function link(r: Pick<HallRoof, "role" | "course" | "ridge" | "under">, wall: string, post: string, h: number, v: number): Primitive[] {
  // drawn east to west, then turned
  const out: Primitive[] = [box("dark", 1, 0.6, 0.02, 0, 0, 0), ...slopes(r, { closed: [0, 2], notches: [], z: h, pitch: 0.8, eave: -0.08, far: 0.5 }), box(r.under, 1, 0.8, 0.05, 0, 0, h - 0.05)];
  for (const y of [-0.33, 0.33]) {
    out.push(box(wall, 1, 0.07, h * 0.45, 0, y, 0), box(r.under, 1, 0.1, 0.05, 0, y, h * 0.45), box("dark", 0.98, 0.02, h * 0.5, 0, y * 0.9, h * 0.48));
    for (const x of [-0.5, 0]) out.push(box(post, 0.09, 0.1, h, x, y, 0));
    for (const x of [-0.25, 0.25]) out.push(box(wall, (Math.abs(x * 100) + v) % 2 ? 0.2 : 0.34, 0.05, h * 0.2, x, y, h * 0.8));
  }
  return out.map((p) => turnPrim(p, 1));
}

/** Trees: a round one, a tall one, two bushes in the grass. */
export const TREES: ((rng: Rng) => Primitive[])[] = [
  (r) => [rod([0, 0, 0], [0.03, 0, 0.75], 0.065, 0.045, "bark", 7), ...[[0, 0, 0.95, 0.4], [-0.2, 0.1, 0.8, 0.28], [0.2, -0.08, 0.84, 0.3], [0.04, 0.05, 1.22, 0.28]].map(([x, y, z, s], i) => rock(i % 2 ? "leafB" : "leaf", x, y, z, s, s, s * 0.85, r, 0.14, 1))],
  (r) => [rod([0, 0, 0], [0, 0, 0.5], 0.05, 0.04, "bark", 7), ...[[0.6, 0.23], [0.95, 0.25], [1.3, 0.2], [1.6, 0.12]].map(([z, s], i) => rock(i % 2 ? "leaf" : "leafB", 0, 0, z, s, s, 0.3, r, 0.12, 1))],
  (r) => [rock("leaf", -0.15, 0.1, 0.16, 0.24, 0.22, 0.2, r, 0.2, 1), rock("leafB", 0.18, -0.08, 0.13, 0.2, 0.19, 0.17, r, 0.2, 1), ...[0, 1, 2].map((i) => box("leafB", 0.025, 0.025, 0.14, -0.3 + i * 0.28, -0.3 + i * 0.1, 0, i))],
];

/** The ground of a yard: worn earth and a few flags; along the outer sides it breaks up into the grass. */
export function yardGround(shape: TileShape, v: number, rng: Rng): Primitive[] {
  const outer = outerSides(shape), out: Primitive[] = [], n = 4, w = 1 / n;
  const depth = (x: number, y: number) => Math.min(9, ...outer.map((s) => 0.5 - NORMAL[s][0] * x - NORMAL[s][1] * y));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * w - 0.5, y = (j + 0.5) * w - 0.5, d = depth(x, y), edge = d < w;
    if (edge && rng() < 0.55) continue;
    out.push(box("earth", w + (edge ? -0.03 : 0.004), w + (edge ? -0.03 : 0.004), 0.012, x, y, 0));
    if (rng() < 0.4) out.push(box(["pave", "paveB", "paveC"][Math.floor(rng() * 3)], w * 0.86, w * 0.78, 0.01, x, y, 0.01, (rng() - 0.5) * 0.3));
  }
  for (let i = 0; i < 3; i++) out.push(box("tuft", 0.02, 0.05, 0.05, rng() * 0.9 - 0.45, rng() * 0.9 - 0.45, 0.01, rng() * 3));
  return v === 2 ? [...out, ...[-0.16, 0.16].map((y) => box("mortar", 1, 0.05, 0.004, 0, y, 0.014))] : out;
}

/** Runs a side's drawing on each outer side. */
export const onSides = (shape: TileShape, draw: (ends: Ends, s: number) => Primitive[]): Primitive[] =>
  outerSides(shape).flatMap((s) => draw(endsOf(shape, s), s).map((p) => turnPrim(p, s)));

export const crate = (x: number, y: number, z: number, s: number): Primitive[] => [
  box("woodNew", s, s, s * 0.85, x, y, z), box("wood", s * 1.05, s * 1.05, 0.022, x, y, z + s * 0.85), box("woodDark", s * 1.04, 0.022, s * 0.85, x, y - s / 2, z), box("woodDark", 0.022, s * 1.04, s * 0.85, x + s / 2, y, z),
];
export const cask = (x: number, y: number, h = 0.3, r = 0.11, z = 0): Primitive[] => moved(barrel(x, y, h, r, "woodNew"), 0, 0, z);

/** Squared beams stacked on two bearers, along x. */
export function beams(x: number, y: number, z: number, len: number, wide: number, high: number): Primitive[] {
  const out: Primitive[] = [-0.35, 0.35].map((k) => box("woodDark", 0.06, wide * 0.115, 0.05, x + k * len, y, z));
  for (let j = 0; j < high; j++) for (let i = 0; i < wide - (j === high - 1 ? 1 : 0); i++) {
    out.push(box((i + j) % 3 ? "timberNew" : "timberB", len - ((i * 3 + j) % 3) * 0.04, 0.1, 0.095, x, y + (i - (wide - 1) / 2) * 0.112, z + 0.05 + j * 0.1));
  }
  return out;
}

/** Round logs stacked along x, their pale ends showing. */
export const logPile = (x: number, y: number, z: number, len: number): Primitive[] =>
  [[-0.14, 0], [0, 0], [0.14, 0], [-0.07, 0.12], [0.07, 0.12], [0, 0.24]].flatMap(([d, h]) => trunk([x - len / 2, y + d, z + 0.07 + h], [x + len / 2, y + d, z + 0.07 + h], 0.07, "bark", "timberNew", 8));

/** A spoked wheel standing across y, its middle at (x, y, r). */
export function wheel(x: number, y: number, r: number, z = 0): Primitive[] {
  const c = z + r, out: Primitive[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * Math.PI, b = ((i + 1) / 10) * 2 * Math.PI;
    out.push(beam(i % 2 ? "woodDark" : "wood", [x + Math.cos(a) * r, y, c + Math.sin(a) * r], [x + Math.cos(b) * r, y, c + Math.sin(b) * r], 0.045));
    if (i % 2) out.push(rod([x, y, c], [x + Math.cos(a) * r, y, c + Math.sin(a) * r], 0.014, 0.014, "timberNew", 4));
  }
  out.push(rod([x, y - 0.04, c], [x, y + 0.04, c], 0.05, 0.05, "wIron", 8));
  return out;
}

/** Bars of metal piled crosswise. */
export function ingots(role: string, x: number, y: number, z: number, high = 3): Primitive[] {
  const out: Primitive[] = [];
  for (let j = 0; j < high; j++) for (let i = 0; i < 3; i++) {
    const d = (i - 1) * 0.085;
    out.push(j % 2 ? box(role, 0.07, 0.24, 0.05, x + d, y, z + j * 0.055) : box(role, 0.24, 0.07, 0.05, x, y + d, z + j * 0.055));
  }
  return out;
}

/** An open bin of planks on posts, heaped with `roles`. */
export function bin(roles: string[], x: number, y: number, w: number, d: number, h: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("wood", w, d, h, x, y, 0), box(roles[0], w - 0.06, d - 0.06, 0.012, x, y, h)];
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(box("woodDark", 0.06, 0.06, h + 0.05, x + a * w / 2, y + b * d / 2, 0));
  for (const z of [h * 0.33, h * 0.72]) out.push(box("woodDark", w + 0.02, d + 0.02, 0.018, x, y, z));
  for (let i = 0; i < 7; i++) out.push(rock(roles[i % roles.length], x + (rng() - 0.5) * (w - 0.2), y + (rng() - 0.5) * (d - 0.2), h + 0.03, 0.1, 0.09, 0.07, rng, 0.25, 0));
  return out;
}

/** A smooth heap: sand, salt. */
export const mound = (role: string, x: number, y: number, z: number, r: number, h: number): Primitive =>
  ({ shape: "lathe", sides: 10, role, pos: [x, y, z], profile: [[r, 0], [r * 0.72, h * 0.42], [r * 0.3, h * 0.86], [0, h]] }) as Primitive;

/** Setts to the tile's edges, five by five; `n` smaller: flags. */
export function paving(shift: number, n = 5): Primitive[] {
  const out: Primitive[] = [box("mortar", 1, 1, 0.014, 0, 0, 0)], w = 1 / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    out.push(box(["pave", "paveB", "paveC"][(i * 2 + j * 3 + shift + ((i * j) % 2)) % 3], w - 0.018, w - 0.018, 0.008, (i + 0.5) * w - 0.5, (j + 0.5) * w - 0.5, 0.014));
  }
  return out;
}

/** A hanging scale on its post: a beam and two pans. */
export const scales = (x: number, y: number, h = 0.8): Primitive[] => [
  box("woodDark", 0.3, 0.3, 0.05, x, y, 0), box("woodDark", 0.07, 0.07, h, x, y, 0), box("wIron", 0.62, 0.035, 0.035, x, y - 0.05, h - 0.06),
  ...[-0.28, 0.28].flatMap((d) => [...[-0.08, 0.08].map((k) => rod([x + d, y - 0.05, h - 0.05], [x + d + k, y - 0.05, 0.36], 0.007, 0.007, "rope", 4)), cyl("brass", 0.12, 0.03, x + d, y - 0.05, 0.33, 10, 0.14)]),
];
