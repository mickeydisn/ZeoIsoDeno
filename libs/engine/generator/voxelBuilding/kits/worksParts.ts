/**
 * The parts shared by the buildings of ages 6 to 9: brick halls, chimneys, gears,
 * wheels, pipes, tanks, lattice masts, and the archetype made of named pieces.
 * Frame of a piece: x east, y south (the front), z up, origin at the footprint's centre.
 */
import { hashName, pick, subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rock, rod } from "./camp.ts";
import { earthHull } from "./dessinOutils.ts";
import { variantOfSeed } from "./hameau.ts";
import { SMOKE_PART } from "./worksMoving.ts";
import { box, clamp01, cyl, mirrored, smoke, type Rng } from "./hameauOutils.ts";
import { shadeHollows } from "./rustique.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { WORKS_MATERIALS, WORKS_PALETTE } from "./worksPalette.ts";

export { box, cyl, moved, post, smoke, turned, type Rng } from "./hameauOutils.ts";
export { rock, rod } from "./camp.ts";

/** How many of `n` output goods a fill (0..1) shows. */
export const count = (fill: number, n: number): number => Math.round(fill * n);

/** A piece: the drawing's random, the output heap's random, the fill 0..1. */
export type Piece = (rng: Rng, hr: Rng, fill: number) => Primitive[];

/** An archetype whose kit param `piece` names the object. `mirror`: the second variant is the east-west mirror (the front stays south). */
export function pieceArchetype(id: string, label: string, pieces: Record<string, Piece>, mirror = true): BuildingArchetype {
  const names = Object.keys(pieces);
  return {
    id,
    label,
    defaults: { piece: names[0], fill: 60, shade: { faceJitter: 0.04, heightAO: 0.14 } },
    palette: WORKS_PALETTE,
    materials: WORKS_MATERIALS,
    generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
      const make = pieces[String(params.piece)] ?? pieces[names[0]];
      const fill = clamp01(pick(params.fill, subRng(ctx.seed, "fill"), 60) / 100);
      // the common shading of the buildings: hollows darker, crests lighter
      const prims = shadeHollows(make(subRng(ctx.seed, id), subRng(1, `${id}-heap`), fill).map((p) => p.role.startsWith("smoke") ? { ...p, part: SMOKE_PART } : p.role === "roof" ? { ...p, role: roofTone(id) } : p));
      return mirror && variantOfSeed(ctx.seed) === 1 ? mirrored(prims, "x") : prims;
    },
  };
}

/** The first `ceil(fill x n)` items of an output heap. */
export function heaped(n: number, fill: number, item: (i: number) => Primitive[]): Primitive[] {
  return Array.from({ length: Math.ceil(fill * n) }, (_, i) => item(i)).flat();
}

/**
 * The ground under a building of `w` cells: never a square slab, an uneven patch of beaten earth,
 * ballast, setts or worn concrete (`role`), edged with clods, and grass in the joints of the concrete.
 */
export function yard(w: number, role = "paving", h = 0.022): Primitive[] {
  const rnd = subRng(hashName(role) + w, "yard"), half = w / 2, out: Primitive[] = [], n = 17, turn = rnd() * 6.28;
  // a rounded square with an uneven rim: one convex slab
  const planes: [number, number, number, number][] = [[0, 0, 1, h], [0, 0, -1, 0]];
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + (rnd() - 0.5) * 0.5) * Math.PI * 2) / n, c = Math.cos(a), s = Math.sin(a);
    const support = half * Math.pow(Math.abs(c) ** (4 / 3) + Math.abs(s) ** (4 / 3), 3 / 4);
    planes.push([c, s, 0, support * (0.85 + 0.09 * rnd())]);
  }
  // never past the footprint, whatever the rim does
  planes.push([1, 0, 0, half - 0.03], [-1, 0, 0, half - 0.03], [0, 1, 0, half - 0.03], [0, -1, 0, half - 0.03]);
  out.push({ shape: "hull", planes, role, pos: [0, 0, 0] });
  // a few patches of another ground on it
  for (let i = 0; i < w; i++) {
    const r = half * (0.2 + 0.18 * rnd()), x = (rnd() - 0.5) * (w - 2.6 * r), y = (rnd() - 0.5) * (w - 2.6 * r);
    out.push({ ...earthHull(role === "concrete" || role === "concreteB" || role === "paving" ? "gravel" : "earth", r, r * 0.8, 0.003 + 0.001 * i, 0, 7 + i + w), pos: [x, y, h - 0.001] });
  }
  // loose stones and tufts round the rim
  const green = role !== "asphalt" && role !== "earth";
  for (let i = 0; i < 6 + w * 3; i++) {
    const a = rnd() * 6.28, d = half * (0.86 + 0.06 * rnd()), k = 0.03 + 0.03 * rnd();
    const x = Math.max(-half + 0.1, Math.min(half - 0.1, d * Math.cos(a) * 1.12)), y = Math.max(-half + 0.1, Math.min(half - 0.1, d * Math.sin(a) * 1.12));
    if (i % 2) out.push({ shape: "lathe", sides: 4, role: green ? "grass" : "straw", pos: [x, y, 0], profile: [[k, 0], [0, k * 2.4]] });
    else out.push(rock(role === "earth" ? "earthDark" : "stone", x, y, k * 0.3, k * 1.2, k, k * 0.6, rnd, 0.2, 0));
  }
  return out;
}

/** A crate with its lid and a small barrel: the things left by a door. */
export const clutter = (x: number, y: number): Primitive[] => [
  ...crate(x, y, 0.02, 0.15, "plankPale"), cyl("wood", 0.06, 0.15, x + 0.17, y + 0.02, 0.02, 8), cyl("iron", 0.064, 0.015, x + 0.17, y + 0.02, 0.11, 8),
];

/** Not all zinc roofs alike: bare, painted green or painted red, one tone for each piece. */
const roofTone = (id: string) => ["roof", "roofGreen", "roofRed"][hashName(id) % 3];

/** A gable roof (ridge along x) over an sx x sy box whose top is z. */
export function gableRoof(cx: number, cy: number, z: number, sx: number, sy: number, H: number, role = "slate", ridge = "slateB"): Primitive[] {
  const hw = sy / 2 + 0.06;
  return [
    { shape: "hull", role, pos: [cx, cy, z], planes: [[1, 0, 0, sx / 2 + 0.05], [-1, 0, 0, sx / 2 + 0.05], [0, 0, -1, 0], [0, H / hw, 1, H], [0, -H / hw, 1, H]] },
    box(ridge, sx + 0.14, 0.1, 0.06, cx, cy, z + H - 0.035),
  ];
}

/** A glass roof: the gable in teal glass with iron ribs across. */
export function glassRoof(cx: number, cy: number, z: number, sx: number, sy: number, H: number): Primitive[] {
  const out = gableRoof(cx, cy, z, sx, sy, H, "glass", "iron"), hw = sy / 2 + 0.06, a = Math.atan2(H, hw), L = Math.hypot(H, hw);
  const n = Math.max(3, Math.round(sx / 0.32));
  for (let i = 0; i <= n; i++) {
    for (const s of [-1, 1]) out.push(box("frame", 0.04, L, 0.02, cx - sx / 2 + (sx * i) / n, cy + (s * hw) / 2, z + H / 2 + 0.005, 0, -s * a));
  }
  return out;
}

/** A row of windows on the south face (`y` = the wall's face). */
export function windows(x0: number, x1: number, y: number, z: number, n: number, w = 0.16, h = 0.22, glass = "dark"): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    out.push(box("frame", w + 0.06, 0.03, h + 0.07, x, y, z - 0.035), box(glass, w, 0.04, h, x, y + 0.005, z));
  }
  return out;
}

export interface HallOpts {
  roof?: "gable" | "glass" | "flat" | "none";
  wall?: string;
  rise?: number;
  door?: boolean;
  windows?: number;
}

/** A hall: plinth, walls, windows and door on the south face, windows on the sides, a roof. */
export function hall(cx: number, cy: number, sx: number, sy: number, h: number, o: HallOpts = {}): Primitive[] {
  const wall = o.wall ?? "brick", front = cy + sy / 2;
  const out: Primitive[] = [box("stoneDark", sx + 0.08, sy + 0.08, 0.08, cx, cy, 0), box(wall, sx, sy, h, cx, cy, 0.05), box("frame", sx + 0.04, sy + 0.04, 0.05, cx, cy, h)];
  const n = o.windows ?? Math.max(1, Math.floor(sx / 0.45)), door = o.door ?? true;
  const zw = 0.05 + h * 0.4, wh = Math.min(0.3, h * 0.36);
  if (door) {
    out.push(box("frame", 0.36, 0.04, h * 0.66, cx, front, 0.05), box("door", 0.28, 0.05, h * 0.6, cx, front + 0.005, 0.05));
    if (sx > 0.9) out.push(...windows(cx - sx / 2 + 0.05, cx - 0.22, front, zw, Math.ceil(n / 2), 0.14, wh), ...windows(cx + 0.22, cx + sx / 2 - 0.05, front, zw, Math.ceil(n / 2), 0.14, wh));
  } else out.push(...windows(cx - sx / 2 + 0.05, cx + sx / 2 - 0.05, front, zw, n, 0.16, wh));
  for (const s of [-1, 1]) out.push(box("dark", 0.03, 0.2, wh, cx + s * (sx / 2 + 0.005), cy, zw));
  // the small things of life: a lamp over the door, a drain pipe, crates against the wall
  if (door) out.push(box("iron", 0.03, 0.12, 0.03, cx + 0.22, front + 0.05, h * 0.72), box("lamp", 0.07, 0.07, 0.08, cx + 0.22, front + 0.11, h * 0.72 - 0.07), box("stone", 0.44, 0.16, 0.05, cx, front + 0.09, 0));
  out.push(cyl("ironB", 0.022, h, cx - sx / 2 + 0.03, front + 0.03, 0, 6));
  if (sx > 1.1) out.push(...clutter(cx + sx / 2 - 0.3, front + 0.1));
  const roof = o.roof ?? "gable", z = h + 0.05;
  if (roof === "gable") out.push(...gableRoof(cx, cy, z, sx, sy, o.rise ?? sy * 0.32));
  if (roof === "glass") out.push(...glassRoof(cx, cy, z, sx, sy, o.rise ?? sy * 0.32));
  if (roof === "flat") {
    out.push(box("roof", sx + 0.08, sy + 0.08, 0.08, cx, cy, z), box("band", sx + 0.1, sy + 0.1, 0.03, cx, cy, z - 0.01));
    // some long roofs carry solar strips
    if (sx > 1.4) for (let x = cx - sx / 2 + 0.22; x < cx + sx / 2 - 0.12; x += 0.34) out.push(box("panel", 0.22, sy * 0.8, 0.025, x, cy, z + 0.08), box("frame", 0.22, 0.02, 0.028, x, cy, z + 0.08));
  }
  return out;
}

/** A tall brick chimney with its smoke. */
export function chimney(x: number, y: number, h: number, rng: Rng, r = 0.13, puffs = 3): Primitive[] {
  return [
    box("brickB", r * 2.5, r * 2.5, 0.2, x, y, 0),
    cyl("brick", r, h, x, y, 0, 8, r * 0.72),
    cyl("brickPale", r * 0.95, 0.07, x, y, h - 0.16, 8), cyl("ironB", r * 0.92, 0.07, x, y, h, 8), cyl("dark", r * 0.6, 0.012, x, y, h + 0.07, 8),
    ...smoke(x, y, h + 0.2, puffs, rng, r * 0.75),
  ];
}

/** Tags primitives as a moving part (see MOVING): the page turns them as one piece. */
export const part = (n: number, prims: Primitive[]): Primitive[] => prims.map((p) => ({ ...p, part: n }));

/** A gear lying flat: rim, teeth, hub. */
export function gear(x: number, y: number, z: number, r: number, teeth: number, role: string, h = 0.1, turn = 0): Primitive[] {
  const out: Primitive[] = [cyl(role, r * 0.82, h, x, y, z, teeth), cyl("ironB", r * 0.55, 0.012, x, y, z + h, 12), cyl(role, r * 0.22, h * 0.6, x, y, z + h, 8)];
  for (let i = 0; i < 4; i++) out.push(box(role, r * 1.1, r * 0.14, 0.02, x, y, z + h, turn + (i * Math.PI) / 4));
  for (let i = 0; i < teeth; i++) {
    const a = turn + (i / teeth) * Math.PI * 2;
    out.push(box(role, r * 0.3, ((r * Math.PI) / teeth) * 0.95, h, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, z, a));
  }
  return out;
}

/** A spoked wheel standing in the x-z plane (it faces south), centred at (x, y, z). */
export function flywheel(x: number, y: number, z: number, r: number, role = "red", n = 14, thick = 0.1): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, L = ((2 * Math.PI * r) / n) * 1.12;
    out.push({ shape: "box", size: [L, thick, 0.08], role, pos: [x + Math.cos(a) * r, y, z + Math.sin(a) * r], rot: [0, Math.PI / 2 - a, 0] });
    if (i % 2 === 0) out.push(rod([x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], 0.022, 0.022, role, 4));
  }
  out.push(rod([x, y - thick * 0.8, z], [x, y + thick * 0.8, z], r * 0.17, r * 0.17, "brass", 8));
  return out;
}

/** A disc standing in a vertical plane, its axis along y (a small wheel, a dial). */
export const disc = (role: string, x: number, y: number, z: number, r: number, t: number, sides = 12): Primitive => rod([x, y - t / 2, z], [x, y + t / 2, z], r, r, role, sides);

/** A pipe from a to b with a flange at each end. */
export function pipe(a: Vec3, b: Vec3, r: number, role = "copper"): Primitive[] {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, k = Math.min(0.05, l / 4) / l;
  const at = (t: number): Vec3 => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
  return [rod(a, b, r, r, role, 8), rod(a, at(k), r * 1.35, r * 1.35, "ironB", 8), rod(at(1 - k), b, r * 1.35, r * 1.35, "ironB", 8)];
}

/** A standing tank: cylinder, domed top, bands. */
export function tank(x: number, y: number, r: number, h: number, role = "wall", band = "band", sides = 12): Primitive[] {
  return [
    cyl(role, r, h, x, y, 0, sides),
    { shape: "lathe", sides, role, pos: [x, y, h], profile: [[r, 0], [r * 0.8, r * 0.3], [r * 0.45, r * 0.48], [0, r * 0.55]] },
    cyl(band, r * 1.03, h * 0.12, x, y, h * 0.58, sides), cyl("base", r * 1.06, 0.07, x, y, 0, sides),
  ];
}

/** A four legged lattice mast, from half width `b` at the foot to `t` at the top. */
export function lattice(x: number, y: number, z: number, h: number, b: number, t: number, role = "iron", bays = 4, r = 0.025): Primitive[] {
  const out: Primitive[] = [];
  const at = (sx: number, sy: number, k: number): Vec3 => { const w = b + (t - b) * k; return [x + sx * w, y + sy * w, z + h * k]; };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corners.forEach(([sx, sy], i) => {
    const [nx, ny] = corners[(i + 1) % 4];
    out.push(rod(at(sx, sy, 0), at(sx, sy, 1), r * 1.3, r, role, 4));
    for (let j = 0; j < bays; j++) out.push(rod(at(sx, sy, j / bays), at(nx, ny, (j + 1) / bays), r * 0.6, r * 0.6, role, 3), rod(at(sx, sy, (j + 1) / bays), at(nx, ny, (j + 1) / bays), r * 0.7, r * 0.7, role, 3));
  });
  return out;
}

/** A lump heap (coal, ore, salt): `n` rough stones in an oval. */
export function lumps(roles: string[], x: number, y: number, rx: number, ry: number, n: number, size: number, rng: Rng): Primitive[] {
  return Array.from({ length: n }, (_, i) => {
    const rad = Math.sqrt((i + 0.5) / n), a = i * 2.4, k = size * (0.8 + 0.4 * rng());
    return rock(roles[i % roles.length], x + rx * rad * Math.cos(a), y + ry * rad * Math.sin(a), k * 0.5 + size * 2.2 * (1 - rad * rad), k * 1.1, k, k * 0.8, rng, 0.2, 0);
  });
}

/** A wooden crate with two iron straps. */
export const crate = (x: number, y: number, z: number, s: number, role = "plank"): Primitive[] => [
  box(role, s, s, s * 0.8, x, y, z), box("iron", s * 1.04, s * 0.12, s * 0.82, x, y - s * 0.25, z), box("iron", s * 1.04, s * 0.12, s * 0.82, x, y + s * 0.25, z),
];

/** A drawing made `k` times bigger and moved to (x, y, z). */
export function sized(prims: Primitive[], k: number, x = 0, y = 0, z = 0): Primitive[] {
  return prims.map((p) => {
    const a = p.pos ?? [0, 0, 0], sc = p.scale ?? [1, 1, 1];
    return { ...p, pos: [a[0] * k + x, a[1] * k + y, a[2] * k + z] as Vec3, scale: [sc[0] * k, sc[1] * k, sc[2] * k] as Vec3 };
  });
}
