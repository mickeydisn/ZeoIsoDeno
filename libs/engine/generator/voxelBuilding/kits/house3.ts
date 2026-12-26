/**
 * The "house3" kit: the growing half-timbered house of age 3 (grow_house3, "Le pan de bois"): a stone footing, a dark
 * oak frame, light infill and tiled roofs. The parameter `kind` names the part: low (one storey, the longère), mid
 * (two storeys, the upper one jettied), high (three storeys, the town house under a steep roof), yard and fence.
 * It also holds what the age 3 growing kits share: the ends of a wall and the roof laid over a tile.
 */
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { bourg } from "./bourg.ts";
import { rock, rod } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { barrel, beam, box, cyl, gable, moved, post, turned, type Rng } from "./hameauOutils.ts";
import { roofHulls, type Profile } from "./house.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

// ---------- shared with the storage of age 3 ----------

/** A side of a tile, seen along N: does the wall turn at its west and east ends? */
export interface Ends {
  w: boolean;
  e: boolean;
}

export const endsOf = (shape: TileShape, s: number): Ends => ({ w: isOuter(shape.sides[(s + 3) % 4]), e: isOuter(shape.sides[(s + 1) % 4]) });
export const outerSides = (shape: TileShape): number[] => [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
/** The inner corners: notch c as the signs of its corner. */
export const notchCorners = (shape: TileShape): [number, number][] => outerSides(shape).length ? [] : shape.notches.map((c) => ([[1, -1], [1, 1], [-1, 1], [-1, -1]] as [number, number][])[c]);

/** A wall slab along N whose outer face stands `f` from the tile's middle; it stops at the other wall where it turns. */
export function slab(role: string, z0: number, z1: number, f: number, ends: Ends, thick = 0.09): Primitive {
  const x0 = ends.w ? -f : -0.5, x1 = ends.e ? f : 0.5;
  return box(role, x1 - x0, thick, z1 - z0, (x0 + x1) / 2, -f + thick / 2, z0);
}

export const rngOf = (seed: number): Rng => {
  let s = seed | 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
};

/**
 * The roof of a tile over walls that stop at z: its slopes (over `profile`, up to `cap`), a plate closing the tile under
 * it, and on an inner corner the same slopes as the neighbours, so their edges meet.
 */
export function roofOver(shape: TileShape, profile: Profile, z: number, cap: number, eave: number, role: string, under: string): Primitive[] {
  const notch = notchCorners(shape).length > 0;
  const shifted: Profile = notch ? profile.map(([a, b]) => [a, b + a * eave]) : profile;
  return [box(under, 1, 1, 0.05, 0, 0, z - 0.04), ...roofHulls(shape, shifted, z, cap, eave, role)];
}

/** Thin darker lines along each eave, the courses of the tiles or slates, up to the ridge or the hips. */
export function courses(shape: TileShape, profile: Profile, z: number, cap: number, eave: number, role: string, n: number): Primitive[] {
  const out: Primitive[] = [];
  // the roof's height at distance d from the eave, and how far up it goes
  const height = (d: number) => Math.min(cap, ...profile.map(([a, b]) => a * d + b));
  for (const s of outerSides(shape)) {
    const e = endsOf(shape, s), opposite = isOuter(shape.sides[(s + 2) % 4]);
    const deep = opposite ? 0.5 + eave : 1 + eave;
    for (let i = 1; i < n; i++) {
      const d = ((1 + eave) * i) / n;
      if (d > deep - 0.03) break;
      const x0 = e.w ? -0.5 - eave + d : -0.5, x1 = e.e ? 0.5 + eave - d : 0.5;
      const up = Math.atan2(height(d + 0.02) - height(d - 0.02), 0.04);
      // none on the flat of a vault's top
      if (up > 0.35 && x1 - x0 > 0.04) out.push(turnPrim(box(role, x1 - x0, 0.035, 0.014, (x0 + x1) / 2, -0.5 - eave + d, z + height(d) - 0.004, 0, up), s));
    }
  }
  return out;
}

/** A little ridged cover, east to west, on a tile inside the block: nothing is left flat on top. */
export function crest(z: number, role: string, ridge: string): Primitive[] {
  const h = 0.28, w = 0.44;
  const prism: HullPrim = { shape: "hull", role, planes: [[1, 0, 0, 0.42], [-1, 0, 0, 0.42], [0, 0, -1, -z], [0, h / w, 1, z + h], [0, -h / w, 1, z + h]] };
  return [prism, rod([-0.47, 0, z + h], [0.47, 0, z + h], 0.035, 0.035, ridge, 6)];
}

/** Where a roof's ridge runs on a tile: along its inner edge on an eave tile, down the middle of a narrow wing. */
export function ridgeLine(shape: TileShape, pitch: number, cap: number, eave: number, z: number, role: string): Primitive[] {
  const outer = outerSides(shape);
  const bar = (y: number, h: number) => turnPrim(box(role, 1, 0.11, 0.07, 0, y, z + h - 0.035), outer[0]);
  if (outer.length === 1) return [bar(0.47, cap)];
  if (outer.length === 2 && outer[1] - outer[0] === 2) return [bar(0, Math.min(cap, pitch * (0.5 + eave)))];
  return [];
}

// ---------- the frame ----------

type Pattern = "cross" | "brace" | "studs" | "chevron" | "quad";

/** The timbers of one panel on the face plane y = -f. */
function panel(kind: Pattern, x0: number, x1: number, z0: number, z1: number, f: number, flip: boolean): Primitive[] {
  const y = -f - 0.006, m = (x0 + x1) / 2, zm = (z0 + z1) / 2, t = 0.038;
  const d = (a: [number, number], b: [number, number]) => beam("beam", [a[0], y, a[1]], [b[0], y, b[1]], t);
  if (kind === "cross") return [d([x0, z0], [x1, z1]), d([x1, z0], [x0, z1])];
  if (kind === "brace") return [flip ? d([x1, z0], [x0, z1]) : d([x0, z0], [x1, z1]), d([x0, zm], [x1, zm])];
  if (kind === "chevron") return [d([x0, z0], [m, z1]), d([m, z1], [x1, z0])];
  if (kind === "quad") return [d([x0, zm], [m, z1]), d([m, z1], [x1, zm]), d([x1, zm], [m, z0]), d([m, z0], [x0, zm])];
  return [0.33, 0.66].map((k) => box("beam", t, 0.025, z1 - z0, x0 + (x1 - x0) * k, y, z0));
}

/** One storey of frame along N: the infill, its sill and top plate, its posts, a pattern in each panel. */
function storey(infill: string, z0: number, z1: number, f: number, ends: Ends, patterns: Pattern[]): Primitive[] {
  const x0 = ends.w ? -f : -0.5, x1 = ends.e ? f : 0.5, y = -f - 0.008;
  const out: Primitive[] = [slab(infill, z0, z1, f, ends)];
  for (const z of [z0, z1 - 0.065]) out.push(box("beam", x1 - x0 + (ends.w ? 0.01 : 0) + (ends.e ? 0.01 : 0), 0.035, 0.065, (x0 + x1) / 2, y, z));
  const n = patterns.length, w = (x1 - x0) / n;
  for (let i = 1; i < n; i++) out.push(box("beam", 0.05, 0.035, z1 - z0, x0 + w * i, y, z0));
  // the post shared with the next tile
  if (!ends.w) out.push(box("beam", 0.06, 0.036, z1 - z0, -0.5, y - 0.001, z0));
  // the corner post: each corner once, by the wall that starts there
  else out.push(box("beam", 0.1, 0.1, z1 - z0, -f + 0.035, -f + 0.035, z0));
  patterns.forEach((p, i) => out.push(...panel(p, x0 + w * i + 0.03, x0 + w * (i + 1) - 0.03, z0 + 0.06, z1 - 0.06, f, i % 2 === 1)));
  return out;
}

/** The footing of dressed stones. */
function footing(h: number, f: number, ends: Ends, rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("stoneDark", 0, h, f + 0.025, ends, 0.11), slab("stonePale", h - 0.035, h + 0.005, f + 0.035, ends, 0.11)];
  for (let i = 0; i < 4; i++) out.push(box(rng() < 0.5 ? "stone" : "stoneHi", 0.17, 0.02, h * 0.5, -0.33 + i * 0.22 + (rng() - 0.5) * 0.04, -f - 0.03, i % 2 ? 0.02 : h * 0.3));
  return out;
}

/** A small-paned window in a dark frame, shutters and a box of flowers if asked. */
function window3(x: number, z: number, w: number, h: number, f: number, rng: Rng, shutter?: string, flowers = false): Primitive[] {
  const y = -f - 0.02;
  const out: Primitive[] = [
    box("beam", w + 0.07, 0.035, h + 0.07, x, y, z - 0.035), box(rng() < 0.35 ? "lit" : "glass", w, 0.035, h, x, y - 0.008, z),
    box("plasterB", 0.016, 0.03, h, x, y - 0.018, z), box("plasterB", w, 0.03, 0.016, x, y - 0.018, z + h / 2),
  ];
  if (shutter) out.push(...[-1, 1].map((s) => box(shutter, w * 0.42, 0.03, h + 0.03, x + s * (w * 0.73 + 0.035), y - 0.01, z - 0.015)));
  if (flowers) {
    out.push(box("woodDark", w + 0.1, 0.11, 0.07, x, y - 0.045, z - 0.11));
    for (let i = 0; i < 4; i++) out.push(rock(["flowerR", "leafB", "flowerY", "flowerR"][i], x - w / 2 + (w * i) / 3, y - 0.06, z - 0.025, 0.055, 0.045, 0.04, rng, 0.25, 0));
  }
  return out;
}

/** The door: plank, round-headed or under a lintel, on a stone step. */
function door3(f: number, v: number): Primitive[] {
  const y = -f - 0.03;
  const out: Primitive[] = [box("beam", 0.45, 0.05, 0.74, 0, y, 0), box(v === 1 ? "doorB" : "door", 0.33, 0.05, 0.66, 0, y - 0.012, 0)];
  if (v === 2) out.push(rod([0, y - 0.035, 0.66], [0, y + 0.01, 0.66], 0.165, 0.165, "door", 12), rod([0, y + 0.005, 0.66], [0, y + 0.02, 0.66], 0.22, 0.22, "stonePale", 12));
  else out.push(box(v === 1 ? "stonePale" : "beam", 0.55, 0.11, 0.08, 0, y - 0.025, 0.73));
  out.push(...[-0.08, 0, 0.08].map((x) => box("woodDark", 0.012, 0.02, 0.64, x, y - 0.042, 0.01)), box("wIron", 0.035, 0.03, 0.035, 0.1, y - 0.055, 0.33), box("stonePale", 0.54, 0.2, 0.06, 0, -f - 0.1, 0));
  return out;
}

/** The ends of the joists and the carved beam under a jetty that stands out to `f`. */
function jetty(z: number, f: number, inner: number, ends: Ends): Primitive[] {
  const x0 = ends.w ? -f : -0.5, x1 = ends.e ? f : 0.5;
  return [
    slab("beamB", z - 0.055, z + 0.02, f + 0.012, ends, f - inner + 0.06),
    ...[-0.36, -0.12, 0.12, 0.36].filter((x) => x > x0 + 0.03 && x < x1 - 0.03).map((x) => box("beam", 0.055, f - inner + 0.02, 0.07, x, -(f + inner) / 2 - 0.005, z - 0.12)),
  ];
}

const front = (shape: TileShape): number => [0, 3, 1, 2].find((s) => isOuter(shape.sides[s])) ?? -1;

type Kind = "low" | "mid" | "high";

function lowSide(v: number, way: boolean, ends: Ends, rng: Rng): Primitive[] {
  const f = 0.44, out: Primitive[] = [...footing(0.2, f, ends, rng)];
  const patterns: Pattern[][] = [["brace", "studs", "brace"], ["cross", "brace"], ["brace", "brace", "cross"]];
  out.push(...storey("infillLow", 0.2, 1, f, ends, way ? ["brace", "studs", "brace"] : patterns[v]));
  if (way) out.push(...door3(f, v));
  else if (v === 0) out.push(...window3(0, 0.46, 0.22, 0.27, f, rng, "shutter"));
  else if (v === 1) out.push(...window3(-0.21, 0.46, 0.18, 0.25, f, rng, undefined, true), ...barrel(0.27, -f - 0.14, 0.28, 0.1));
  else out.push(...window3(-0.02, 0.46, 0.22, 0.27, f, rng, "shutterB", true));
  return out;
}

function midSide(v: number, way: boolean, ends: Ends, rng: Rng): Primitive[] {
  const f = 0.43, up = 0.51, out: Primitive[] = [...footing(0.3, f, ends, rng)];
  out.push(...storey("infillMid", 0.3, 1.02, f, ends, way ? ["brace", "studs", "brace"] : v === 1 ? ["brace", "cross", "brace"] : ["studs", "studs", "studs"]));
  out.push(...jetty(1.06, up, f, ends), ...storey("infillMid", 1.06, 2, up, ends, v === 0 ? ["cross", "studs", "cross"] : v === 1 ? ["quad", "studs", "quad"] : ["chevron", "cross", "chevron"]));
  if (way) out.push(...door3(f, (v + 1) % 3));
  else if (v !== 1) out.push(...window3(v ? 0.04 : 0, 0.52, 0.24, 0.3, f, rng, "shutter"));
  else out.push(...window3(-0.2, 0.52, 0.17, 0.27, f, rng), ...window3(0.2, 0.52, 0.17, 0.27, f, rng));
  if (v === 0) out.push(...window3(0, 1.4, 0.24, 0.34, up, rng, "shutter", true));
  else if (v === 1) out.push(...window3(-0.2, 1.42, 0.17, 0.3, up, rng, undefined, true), ...window3(0.2, 1.42, 0.17, 0.3, up, rng, undefined, true));
  else out.push(...window3(0, 1.42, 0.4, 0.3, up, rng, undefined, true));
  return out;
}

function highSide(v: number, way: boolean, ends: Ends, rng: Rng): Primitive[] {
  const f = 0.43, one = 0.49, two = 0.54, out: Primitive[] = [...footing(0.26, f, ends, rng)];
  // the ground floor of brick between its oak posts
  out.push(slab("brick", 0.26, 1.02, f, ends), ...[0.46, 0.66, 0.86].map((z) => slab("brickPale", z, z + 0.03, f + 0.004, ends)));
  out.push(box("beam", ends.w ? 0.11 : 0.06, ends.w ? 0.11 : 0.04, 0.76, ends.w ? -f + 0.035 : -0.5, ends.w ? -f + 0.035 : -f - 0.012, 0.26));
  out.push(...jetty(1.06, one, f, ends), ...storey("infillHigh", 1.06, 2, one, ends, v === 1 ? ["chevron", "studs", "chevron"] : ["quad", "studs", "quad"]));
  out.push(...jetty(2.04, two, one, ends), ...storey("infillHigh", 2.04, 3, two, ends, v === 2 ? ["brace", "quad", "brace"] : ["cross", "studs", "cross"]));
  if (way) out.push(...door3(f, 2), box("wIron", 0.02, 0.12, 0.02, -0.34, -f - 0.07, 0.72), box("lit", 0.08, 0.08, 0.11, -0.34, -f - 0.12, 0.58), box("wIron", 0.11, 0.11, 0.025, -0.34, -f - 0.12, 0.69));
  else if (v === 1) out.push(...window3(0, 0.44, 0.38, 0.36, f, rng), box("shutterB", 0.5, 0.2, 0.035, 0, -f - 0.11, 0.86));
  else out.push(...window3(-0.2, 0.46, 0.17, 0.34, f, rng, undefined), ...window3(0.2, 0.46, 0.17, 0.34, f, rng));
  if (v === 2) out.push(...window3(0, 1.36, 0.42, 0.42, one, rng, undefined, true));
  else out.push(...window3(-0.2, 1.36, 0.17, 0.42, one, rng, v ? "shutterB" : undefined, v === 0), ...window3(0.2, 1.36, 0.17, 0.42, one, rng, v ? "shutterB" : undefined, v === 0));
  if (v === 1) out.push(...window3(0, 2.34, 0.24, 0.38, two, rng, "shutter", true));
  else out.push(...window3(-0.19, 2.34, 0.17, 0.38, two, rng), ...window3(0.19, 2.34, 0.17, 0.38, two, rng));
  return out;
}

// ---------- roofs ----------

interface Roof {
  z: number;
  pitch: number;
  eave: number;
  role: string;
  ridge: string;
  course: string;
}

const HOUSES: Record<Kind, { side: typeof lowSide; roof: Roof; wall: string; f: number }> = {
  low: { side: lowSide, roof: { z: 1, pitch: 0.86, eave: 0.11, role: "tileLow", ridge: "tileLowR", course: "tileLowC" }, wall: "infillLow", f: 0.44 },
  mid: { side: midSide, roof: { z: 2, pitch: 0.92, eave: 0.11, role: "tileMid", ridge: "tileMidR", course: "tileMidC" }, wall: "infillMid", f: 0.51 },
  high: { side: highSide, roof: { z: 3, pitch: 1.25, eave: 0.11, role: "tileHigh", ridge: "tileHighR", course: "tileHighC" }, wall: "infillHigh", f: 0.54 },
};

/** A dormer on the slope of side N: a small framed window under its own gable. */
function dormer(r: Roof, rng: Rng): Primitive[] {
  const z = r.z + r.pitch * 0.2;
  return [
    box("infillMid", 0.28, 0.3, 0.3, 0, -0.24, z), box("beam", 0.3, 0.04, 0.05, 0, -0.39, z + 0.04),
    ...[-0.14, 0.14].map((x) => box("beam", 0.04, 0.04, 0.3, x, -0.39, z)), box(rng() < 0.4 ? "lit" : "glass", 0.14, 0.03, 0.17, 0, -0.4, z + 0.09),
    ...turned(gable(r.role, r.role, "infillMid", 0, 0, 0, 0.42, 0.46, 0.22, 2, 0.045, 0.5), Math.PI / 2).map((p) => moved([p], 0, -0.25, z + 0.29)[0]),
  ];
}

/** The carved gable of the town house: a framed triangle, its barge boards and finial. */
function carvedGable(r: Roof): Primitive[] {
  const z = r.z - 0.02, y = -0.6, h = 0.82, w = 0.46;
  const prism: HullPrim = { shape: "hull", role: "infillHigh", planes: [[0, -1, 0, -y], [0, 1, 0, y + 0.42], [0, 0, -1, -z], [h / w, 0, 1, z + h], [-h / w, 0, 1, z + h]] };
  const out: Primitive[] = [
    prism, box("beam", 0.94, 0.05, 0.08, 0, y - 0.01, z), box("beam", 0.05, 0.04, h - 0.1, 0, y - 0.01, z),
    beam("beam", [-0.24, y - 0.012, z + 0.04], [0, y - 0.012, z + 0.36], 0.035), beam("beam", [0.24, y - 0.012, z + 0.04], [0, y - 0.012, z + 0.36], 0.035),
    box("beam", 0.19, 0.035, 0.2, 0, y - 0.015, z + 0.3), box("lit", 0.12, 0.03, 0.14, 0, y - 0.032, z + 0.33),
    rod([0, y - 0.02, z + h - 0.04], [0, y - 0.02, z + h + 0.2], 0.022, 0.012, "beam", 5), rock("gold", 0, y - 0.02, z + h + 0.22, 0.035, 0.035, 0.035, () => 0.5, 0, 0),
  ];
  // the two slopes of its own roof, back into the main one
  for (const s of [-1, 1]) {
    const a = Math.atan(h / w);
    out.push(box(r.role, Math.hypot(w + 0.08, (w + 0.08) * h / w), 0.5, 0.055, s * (w + 0.08) / 2, y + 0.19, z + h - ((w + 0.08) * h) / w / 2 + 0.005, 0, 0, s * a));
    out.push(beam("beamB", [s * (w + 0.06), y - 0.065, z - 0.08], [0, y - 0.065, z + h + 0.04], 0.055));
  }
  return out;
}

const chimney3 = (x: number, y: number, z: number, h: number): Primitive[] => [
  box("brick", 0.24, 0.2, h, x, y, z), box("brickPale", 0.3, 0.26, 0.07, x, y, z + h), box("dark", 0.15, 0.11, 0.015, x, y, z + h + 0.07),
  ...[-0.05, 0.05].map((d) => cyl("tileLow", 0.04, 0.1, x + d, y, z + h + 0.07, 6, 0.03)),
];

function houseTile(kind: Kind, shape: TileShape, v: number, rng: Rng): Primitive[] {
  const { side, roof, wall, f } = HOUSES[kind], cap = roof.pitch * (1 + roof.eave), outer = outerSides(shape);
  const out: Primitive[] = [];
  for (const s of outer) out.push(...side((v + s) % 3, shape.sides[s] === "door", endsOf(shape, s), rng).map((p) => turnPrim(p, s)));
  // an inner corner: the post where the two neighbours' walls meet, up all the storeys
  for (const [a, b] of notchCorners(shape)) {
    out.push(box("stoneDark", 0.6 - f, 0.6 - f, 0.2, a * (f + 0.5) / 2, b * (f + 0.5) / 2, 0));
    out.push(box(wall, 0.5 - f + 0.08, 0.5 - f + 0.08, roof.z - 0.2, a * (0.5 + f - 0.08) / 2, b * (0.5 + f - 0.08) / 2, 0.2));
    out.push(box("beam", 0.09, 0.09, roof.z - 0.2, a * (f - 0.005), b * (f - 0.005), 0.2));
  }
  const profile: Profile = [[roof.pitch, 0]];
  out.push(...roofOver(shape, profile, roof.z, cap, roof.eave, roof.role, "beamB"));
  out.push(...courses(shape, profile, roof.z, cap, roof.eave, roof.course, 7));
  out.push(...ridgeLine(shape, roof.pitch, cap, roof.eave, roof.z, roof.ridge));
  for (const s of outer) {
    const e = endsOf(shape, s), x0 = e.w ? -0.5 - roof.eave : -0.5, x1 = e.e ? 0.5 + roof.eave : 0.5;
    out.push(turnPrim(box("beam", x1 - x0, 0.05, 0.065, (x0 + x1) / 2, -0.5 - roof.eave, roof.z - 0.04), s));
    // a hip rib down to the corner
    if (e.w) {
      const d = outer.length > 2 || e.e ? 0.5 + roof.eave : 1 + roof.eave, c = -0.5 - roof.eave;
      out.push(turnPrim(beam(roof.ridge, [c, c, roof.z + 0.02], [c + d, c + d, roof.z + Math.min(cap, d * roof.pitch) + 0.02], 0.055), s));
    }
  }
  if (!outer.length && !notchCorners(shape).length) out.push(...crest(roof.z + cap - 0.02, roof.role, roof.ridge));

  const way = shape.sides.indexOf("door"), s0 = front(shape);
  if (s0 < 0) return out;
  if (kind === "low") {
    if (v === 1 && outer.length === 1) out.push(...chimney3(0.2, -0.04, roof.z + 0.4, 0.62).map((p) => turnPrim(p, s0)));
  } else if (kind === "mid") {
    const s = way >= 0 ? way : v !== 2 ? s0 : -1;
    if (s >= 0) out.push(...dormer(roof, rng).map((p) => turnPrim(p, s)));
    if (v === 2 && outer.length <= 2) out.push(...chimney3(-0.2, -0.05, roof.z + 0.45, 0.6).map((p) => turnPrim(p, s0)));
  } else {
    const s = way >= 0 ? way : v === 0 ? s0 : -1;
    if (s >= 0) out.push(...carvedGable(roof).map((p) => turnPrim(p, s)));
    // the chimney rises on the side that has no gable
    if (v === 1) out.push(...chimney3(0.24, 0.02, roof.z + 0.55, 0.95).map((p) => turnPrim(p, outer.find((o) => o !== s) ?? s0)));
  }
  return out;
}

// ---------- the plot ----------

const turf = (rng: Rng): Primitive[] => [
  box("turf", 1, 1, 0.016, 0, 0, 0),
  ...Array.from({ length: 12 }, (_, i) => rock(i % 3 ? "turfB" : "leafB", rng() * 0.88 - 0.44, rng() * 0.88 - 0.44, 0.016, 0.03, 0.022, 0.016, rng, 0.3, 0)),
];

const flags = (x: number, y: number, nx: number, ny: number, rng: Rng): Primitive[] =>
  Array.from({ length: nx * ny }, (_, i) => box(rng() < 0.5 ? "pave" : "paveB", 0.19, 0.19, 0.02, x + ((i % nx) - (nx - 1) / 2) * 0.21, y + (Math.floor(i / nx) - (ny - 1) / 2) * 0.21, 0.008, (rng() - 0.5) * 0.1));

const bed = (y: number, rng: Rng): Primitive[] => [
  box("soil", 0.76, 0.2, 0.05, 0, y, 0), box("woodDark", 0.8, 0.025, 0.07, 0, y - 0.11, 0), box("woodDark", 0.8, 0.025, 0.07, 0, y + 0.11, 0),
  ...[-0.27, -0.09, 0.09, 0.27].map((x) => rock(rng() < 0.5 ? "cabbage" : "cabbageB", x, y, 0.08, 0.075, 0.07, 0.06, rng, 0.25, 0)),
];

const bush = (x: number, y: number, rng: Rng, bloom?: string): Primitive[] => [
  rock("leafB", x, y, 0.1, 0.14, 0.13, 0.12, rng, 0.25, 1), rock("leafC", x + 0.07, y - 0.04, 0.17, 0.08, 0.08, 0.07, rng, 0.3, 0),
  ...(bloom ? [0, 1, 2, 3].map((i) => rock(bloom, x + Math.cos(i * 1.7) * 0.1, y + Math.sin(i * 1.7) * 0.1, 0.2, 0.03, 0.03, 0.028, rng, 0.2, 0)) : []),
];

const bench = (x: number, y: number): Primitive[] => [box("woodNew", 0.5, 0.15, 0.035, x, y, 0.17), ...[-0.2, 0.2].map((d) => box("woodDark", 0.045, 0.13, 0.17, x + d, y, 0))];

/** The three gardens: a paved corner with its bench, vegetable beds, a fruit tree. */
const GARDEN: ((rng: Rng) => Primitive[])[] = [
  (r) => [...turf(r), ...flags(-0.08, -0.06, 2, 3, r), ...bench(-0.08, 0.34), cyl("tileLow", 0.06, 0.11, 0.3, 0.3, 0.016, 8, 0.085), ...moved(bush(0.3, 0.3, r, "flowerR"), 0, 0, 0.05)],
  (r) => [...turf(r), ...bed(-0.2, r), ...bed(0.16, r), ...barrel(0.34, 0.38, 0.22, 0.08)],
  (r) => [...turf(r), post(-0.04, 0, 0.46, 0.05, "log", 6), rock("leafB", -0.04, 0, 0.68, 0.3, 0.29, 0.26, r, 0.2, 1), rock("leafC", 0.1, -0.08, 0.82, 0.17, 0.17, 0.14, r, 0.25, 1),
    ...[0, 1, 2, 3, 4].map((i) => rock("flowerR", -0.04 + Math.cos(i * 1.3) * 0.24, Math.sin(i * 1.3) * 0.24 - 0.06, 0.66 + (i % 3) * 0.08, 0.035, 0.035, 0.035, r, 0.1, 0)), ...bush(0.3, 0.3, r)],
];

/** A picket fence of oak on a stone kerb, its posts capped; a gate where asked. */
function pickets(gate: boolean, ends: Ends): Primitive[] {
  const f = 0.44, x0 = ends.w ? -f : -0.5, x1 = ends.e ? f : 0.5, out: Primitive[] = [];
  const runs: [number, number][] = gate ? [[x0, -0.24], [0.24, x1]] : [[x0, x1]];
  for (const [a, b] of runs) {
    const len = b - a, mid = (a + b) / 2, n = Math.max(2, Math.round(len / 0.11));
    out.push(box("stone", len, 0.09, 0.07, mid, -f, 0), box("beam", len, 0.035, 0.035, mid, -f, 0.2));
    for (let i = 0; i < n; i++) out.push(box("woodNew", 0.05, 0.028, 0.26, a + (len * (i + 0.5)) / n, -f - 0.025, 0.07), box("woodNew", 0.03, 0.028, 0.035, a + (len * (i + 0.5)) / n, -f - 0.025, 0.33));
  }
  for (const x of gate ? [-0.24, 0.24] : ends.w ? [-f] : [-0.5]) out.push(box("beam", 0.08, 0.08, gate ? 0.54 : 0.4, x, -f, 0), box("tileLowR", 0.1, 0.1, 0.045, x, -f, gate ? 0.54 : 0.4));
  return out;
}

function plot(kind: string, shape: TileShape, v: number, rng: Rng): Primitive[] {
  if (kind === "yard") return GARDEN[v](rng);
  const out = turf(rng);
  if (shape.sides.includes("door")) out.push(...flags(0, 0, 2, 4, rng).map((p) => turnPrim(p, shape.sides.indexOf("door"))));
  for (const s of outerSides(shape)) out.push(...pickets(shape.sides[s] === "door", endsOf(shape, s)).map((p) => turnPrim(p, s)));
  for (const [a, b] of notchCorners(shape)) out.push(box("beam", 0.09, 0.09, 0.4, a * 0.44, b * 0.44, 0), box("tileLowR", 0.11, 0.11, 0.045, a * 0.44, b * 0.44, 0.4));
  return out;
}

export const house3: BuildingArchetype = {
  id: "house3",
  label: "Half-timbered house of age 3: low, jettied and town house tiles, their garden and fence (kind)",
  defaults: { kind: "low", shade: { faceJitter: 0.035, heightAO: 0.12 } },
  palette: {
    ...bourg.palette,
    infillLow: "#e0ae66", infillMid: "#ece0bf", infillHigh: "#f1ead6", beam: "#3b2a1f", beamB: "#52382a",
    tileLow: "#b65a35", tileLowC: "#984626", tileLowR: "#7d3822", tileMid: "#9d4332", tileMidC: "#823226", tileMidR: "#6b2a21", tileHigh: "#7c3440", tileHighC: "#642834", tileHighR: "#4f202b",
    stone: "#938c7e", stoneHi: "#a9a293", stoneDark: "#706a5f", stonePale: "#bdb7a6", brick: "#a2533c", brickPale: "#c08264",
    door: "#5a3c26", doorB: "#3f6050", shutter: "#4f7552", shutterB: "#4a6488", lit: "#ffc766", gold: "#d9b04a", woodDark: "#46301f",
    turf: "#8a9c56", turfB: "#7b8f4a", leafB: "#547f38", leafC: "#6c9a47", soil: "#66492f", log: "#6a4a2e",
  },
  materials: {
    ...bourg.materials,
    infillLow: "plaster", infillMid: "plaster", infillHigh: "plaster", tileLow: "tiles", tileLowC: "tiles", tileMidC: "tiles", tileHighC: "tiles", tileLowR: "tiles", tileMid: "tiles", tileMidR: "tiles", tileHigh: "tiles", tileHighR: "tiles",
    stone: "rock", stoneHi: "rock", stoneDark: "rock", stonePale: "rock", brick: "masonry", brickPale: "masonry", door: "wood", doorB: "wood", shutterB: "wood", lit: "lit", turfB: "leaf", leafB: "leaf", leafC: "leaf", soil: "soil",
  },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const rng = rngOf(ctx.seed), kind = String(params.kind ?? "low");
    return kind in HOUSES ? houseTile(kind as Kind, shape, lookOf(ctx.seed), rng) : plot(kind, shape, lookOf(ctx.seed), rng);
  },
};
