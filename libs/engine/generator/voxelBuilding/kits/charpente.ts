/**
 * The "charpente" kit: the growing timber house of age 2 (grow_house2, "La charpente"), after the buildings of its
 * research. The parameter `kind` names the part: cabin (one storey, the Cabane de bois: round logs, straw), lodge (two
 * storeys, the Grande cabane: dark logs, a plank floor, grey shingles), hall (three storeys, the Grande halle: painted
 * pillars, the painted sun, a tarred roof), yard and fence. A storey is one level, as in the house kit.
 */
import { sub } from "../../../asset/voxelEnv/params.ts";
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rock, rod } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { farm2 } from "./farm.ts";
import { fenceAlongN } from "./fence.ts";
import { barrel, box, cyl, gable, moved, post, sack, trunk, turned, type Rng } from "./hameauOutils.ts";
import { roofHulls, roofProfile } from "./house.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

const EAVE = 0.1, DOOR = 0.69;

interface Roof {
  z: number;
  pitch: number;
  role: string;
  alt: string;
  /** Lines along the eave (thatch, shingles) or up the slope (poles, battens). */
  courses: number;
  battens: string;
}

/** A side of a tile, seen along N: does the wall turn at its west and east ends? */
interface Ends {
  w: boolean;
  e: boolean;
}

const endsOf = (shape: TileShape, s: number): Ends => ({ w: isOuter(shape.sides[(s + 3) % 4]), e: isOuter(shape.sides[(s + 1) % 4]) });

const window2 = (x: number, z: number, w: number, h: number, frame: string, shutter?: string, lit = false): Primitive[] => [
  box(frame, w + 0.07, 0.05, h + 0.07, x, -0.5, z - 0.035), box(lit ? "lit" : "glass", w, 0.05, h, x, -0.512, z),
  box(frame, 0.018, 0.05, h, x, -0.522, z), box(frame, w, 0.05, 0.018, x, -0.522, z + h / 2),
  ...(shutter ? [-1, 1].map((s) => box(shutter, w * 0.45, 0.035, h + 0.02, x + s * (w * 0.75 + 0.03), -0.515, z - 0.01)) : []),
];

const door = (frame: string, leaf: string): Primitive[] => [
  box(frame, 0.48, 0.07, DOOR + 0.07, 0, -0.495, 0), box(leaf, 0.36, 0.07, DOOR, 0, -0.51, 0),
  ...[-0.09, 0, 0.09].map((x) => box("woodDark", 0.012, 0.07, DOOR - 0.02, x, -0.517, 0)), box("wIron", 0.04, 0.05, 0.05, 0.11, -0.545, 0.34),
  box("stoneTop", 0.56, 0.18, 0.05, 0, -0.57, 0),
];

/** Round logs laid up to `top`, their ends crossing at the corners. */
function logWall(z0: number, top: number, ends: Ends, odd: boolean, a: string, b: string): Primitive[] {
  const out: Primitive[] = [], n = Math.max(1, Math.round((top - z0) / 0.19)), r = (top - z0) / n / 2;
  for (let i = 0; i < n; i++) {
    const z = z0 + r * (2 * i + 1), out1 = (i % 2 === 0) !== odd ? 0.085 : 0;
    out.push(...trunk([ends.w ? -0.5 - out1 : -0.5, -0.42, z], [ends.e ? 0.5 + out1 : 0.5, -0.42, z], r * 1.12, i % 2 ? b : a, "logCut", 7, ends.w || ends.e ? 2 : 0));
  }
  return out;
}

// ---------- the three houses, one side along N ----------

/** The Cabane de bois: round logs, a small window, the woodpile or a hide against the wall. */
function cabinSide(v: number, way: boolean, ends: Ends, odd: boolean, rng: Rng): Primitive[] {
  const out = logWall(0, 1, ends, odd, "log", "logB");
  if (way) out.push(...door("woodDark", "plankPale"));
  else if (v === 0) out.push(...window2(0, 0.42, 0.24, 0.24, "woodDark", "plankPale", rng() < 0.4));
  else if (v === 1) {
    out.push(...window2(-0.22, 0.46, 0.18, 0.2, "woodDark"));
    [[0.1, 0], [0.22, 0], [0.34, 0], [0.16, 1], [0.28, 1], [0.22, 2]].forEach(([x, k]) => out.push(...trunk([x, -0.7, 0.06 + k * 0.1], [x, -0.5, 0.06 + k * 0.1], 0.058, "bark", "logCut", 7, 2)));
  } else {
    out.push(rod([-0.36, -0.54, 0.8], [0.36, -0.54, 0.8], 0.018, 0.018, "polePale", 5), box("hide", 0.26, 0.03, 0.4, -0.16, -0.54, 0.38), box("hideB", 0.2, 0.03, 0.3, 0.18, -0.54, 0.48), ...barrel(0.3, -0.62, 0.26, 0.1));
  }
  return out;
}

/** The Grande cabane: dark logs on a stone footing, above them a floor of planks with shuttered windows. */
function lodgeSide(v: number, way: boolean, ends: Ends, odd: boolean, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("stoneMid", 1, 0.17, 0.14, 0, -0.43, 0), ...logWall(0.14, 1, ends, odd, "logDark", "logDarkB")];
  // the upper floor: upright boards, a beam under them and under the eave
  out.push(box("plankPale", 1, 0.09, 1, 0, -0.44, 1), ...[-0.38, -0.19, 0, 0.19, 0.38].map((x) => box("plankB", 0.022, 0.11, 0.94, x, -0.44, 1.03)));
  out.push(...trunk([ends.w ? -0.58 : -0.5, -0.47, 1.03], [ends.e ? 0.58 : 0.5, -0.47, 1.03], 0.065, "woodDark", "woodCut", 6, 2), box("woodDark", 1, 0.13, 0.08, 0, -0.45, 1.92));
  if (ends.w) out.push(box("woodDark", 0.1, 0.11, 0.95, -0.45, -0.46, 1.03));
  if (ends.e) out.push(box("woodDark", 0.1, 0.11, 0.95, 0.45, -0.46, 1.03));
  if (way) {
    // the stone door frame of the Grande cabane, a lamp beside it
    out.push(...door("stonePale", "door"), box("wIron", 0.02, 0.14, 0.02, -0.34, -0.55, 0.68), box("flame", 0.07, 0.07, 0.1, -0.34, -0.61, 0.56), box("wIron", 0.09, 0.09, 0.025, -0.34, -0.61, 0.66));
  } else if (v === 1) out.push(...barrel(-0.24, -0.6, 0.3, 0.11), ...barrel(0.04, -0.6, 0.24, 0.09));
  else if (v === 2) out.push(...window2(0, 0.45, 0.22, 0.26, "stonePale", undefined, rng() < 0.4));
  else out.push(sack("fibre", -0.2, -0.6, 0, 0.17, rng), sack("fibreB", 0.02, -0.62, 0, 0.14, rng));
  if (v === 0) out.push(...window2(0, 1.34, 0.26, 0.34, "woodDark", "paintOchre", rng() < 0.5));
  else if (v === 1) for (const x of [-0.22, 0.22]) out.push(...window2(x, 1.36, 0.18, 0.3, "woodDark", undefined, rng() < 0.5));
  else out.push(...window2(0, 1.4, 0.3, 0.26, "woodDark", "paintRed"), box("woodDark", 0.46, 0.14, 0.09, 0, -0.55, 1.26), ...[-0.14, 0, 0.14].map((x, i) => rock(i === 1 ? "paintRed" : "leafB", x, -0.57, 1.37, 0.07, 0.05, 0.045, rng, 0.3, 0)));
  return out;
}

const rings = (x: number, y: number, z: number, r: number): Primitive[] => [cyl("paintRed", r, 0.08, x, y, z, 8), cyl("paintOchre", r, 0.06, x, y, z + 0.2, 8)];

/** A great pillar of the hall: stone base, painted rings, carved head. */
const pillar = (x: number, top: number): Primitive[] => [
  cyl("stoneTop", 0.12, 0.09, x, -0.45, 0, 8), post(x, -0.45, top, 0.072, "logC", 8), ...rings(x, -0.45, 0.45, 0.09), ...rings(x, -0.45, 1.4, 0.088), ...rings(x, -0.45, 2.35, 0.086),
  box("woodDark", 0.2, 0.2, 0.16, x, -0.45, top - 0.16), box("paintCream", 0.04, 0.02, 0.04, x - 0.045, -0.555, top - 0.1), box("paintCream", 0.04, 0.02, 0.04, x + 0.045, -0.555, top - 0.1),
];

const sun = (y: number, z: number): Primitive[] => ([["paintRed", 0.18, 0], ["paintOchre", 0.125, 0.014], ["paintRed", 0.055, 0.028]] as const).map(([role, r, d]) =>
  ({ shape: "frustum", r0: r, r1: r, h: 0.02, sides: 12, role, pos: [0, y - d, z], rot: [Math.PI / 2, 0, 0] }) as Primitive);

/** The Grande halle: a stone base, three floors of warm planks between painted pillars, carved boards. */
function hallSide(v: number, way: boolean, ends: Ends, _odd: boolean, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("stonePale", 1, 0.19, 0.2, 0, -0.43, 0), box("plank", 1, 0.08, 2.8, 0, -0.42, 0.2), ...[-0.25, 0, 0.25].map((x) => box("plankB", 0.02, 0.095, 2.7, x, -0.42, 0.2))];
  for (const z of [1, 2]) {
    out.push(...trunk([ends.w ? -0.56 : -0.5, -0.46, z], [ends.e ? 0.56 : 0.5, -0.46, z], 0.062, "woodDark", "woodCut", 6, 2));
    out.push(...[-0.3, -0.1, 0.1, 0.3].map((x, i) => box(["paintRed", "paintOchre", "paintCream", "paintOchre"][i], 0.11, 0.02, 0.07, x, -0.47, z + 0.09)));
  }
  out.push(box("woodDark", 1, 0.13, 0.1, 0, -0.44, 2.9), ...pillar(-0.43, 3));
  if (ends.e) out.push(...pillar(0.43, 3));
  if (way) {
    out.push(...door("woodDark", "door"), ...sun(-0.55, 0.9), box("paintRed", 0.52, 0.03, 0.05, 0, -0.55, 0.72));
    for (const x of [-0.31, 0.31]) out.push(cyl("woodDark", 0.06, 0.02, x, -0.57, 0.68, 8), cyl("flame", 0.045, 0.1, x, -0.57, 0.58, 8), cyl("woodDark", 0.05, 0.02, x, -0.57, 0.56, 8));
  } else if (v === 1) out.push(sack("fibre", -0.14, -0.6, 0, 0.17, rng), ...barrel(0.14, -0.6, 0.28, 0.1));
  else out.push(...window2(0, 0.4, 0.26, 0.3, "woodDark", v === 2 ? "paintRed" : "paintOchre", rng() < 0.4));
  for (const z of [1.36, 2.32]) {
    if (v === 2 && z > 2) {
      // a hung banner with the sun's colours
      out.push(box("woodDark", 0.34, 0.03, 0.03, 0, -0.5, z + 0.42), box("paintRed", 0.26, 0.025, 0.42, 0, -0.49, z), box("paintOchre", 0.11, 0.03, 0.11, 0, -0.495, z + 0.17), box("paintCream", 0.26, 0.03, 0.05, 0, -0.495, z + 0.02));
    } else for (const x of v === 1 ? [-0.18, 0.18] : [0]) out.push(...window2(x, z, v === 1 ? 0.17 : 0.28, 0.36, "woodDark", v === 0 ? "paintOchre" : undefined, rng() < 0.5));
  }
  return out;
}

// ---------- roofs ----------

/** The roof of a tile over its walls: slopes to a ridge, its lines, and on a tile with no outside side a cross ridge. */
function roofed(shape: TileShape, r: Roof): Primitive[] {
  const { z, pitch, role } = r, cap = pitch * (0.5 + EAVE);
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const notch = !outer.length && shape.notches.length > 0;
  const profile = roofProfile("hip", pitch, cap, 0.5, 1);
  const out: Primitive[] = [box("woodDark", 1, 1, notch ? pitch * EAVE + 0.04 : 0.04, 0, 0, z - 0.02)];
  out.push(...roofHulls(shape, profile, notch ? z + pitch * EAVE : z, cap, EAVE, role));
  for (const c of shape.notches) if (!outer.length) {
    const [a, b] = [[1, -1], [1, 1], [-1, 1], [-1, -1]][c];
    out.push(post(a * 0.43, b * 0.43, z, 0.085, "woodDark", 8));
  }
  const angle = Math.atan(pitch), deep = 0.5 + EAVE, along = Math.hypot(1, pitch);
  for (const s of outer) {
    const e = endsOf(shape, s);
    const side: Primitive[] = [box("woodDark", 1 + (e.w ? EAVE : 0) + (e.e ? EAVE : 0), 0.045, 0.06, ((e.e ? 1 : 0) - (e.w ? 1 : 0)) * EAVE / 2, -0.5 - EAVE, z - 0.02)];
    for (let i = 1; i <= r.courses; i++) {
      const d = (deep * i) / (r.courses + 1), x0 = e.w ? -0.5 - EAVE + d : -0.5, x1 = e.e ? 0.5 + EAVE - d : 0.5;
      side.push(box(r.alt, x1 - x0, 0.05, 0.022, (x0 + x1) / 2, -0.5 - EAVE + d, z + pitch * d - 0.004, 0, angle));
    }
    if (r.battens) {
      for (const x of [-0.36, -0.12, 0.12, 0.36]) {
        const d = Math.min(deep, e.w ? x + 0.5 + EAVE : deep, e.e ? 0.5 + EAVE - x : deep) - 0.02;
        if (d > 0.08) side.push(box(r.battens, 0.035, d * along, 0.028, x, -0.5 - EAVE + d / 2, z + (pitch * d) / 2 - 0.002, 0, angle));
      }
    }
    out.push(...side.map((p) => turnPrim(p, s)));
  }
  // nothing flat on top: a tile inside the block carries its own little ridge, east to west
  if (!outer.length && !notch) {
    const top = z + cap, h = 0.26, w = 0.46;
    const prism: HullPrim = { shape: "hull", role: r.alt, planes: [[1, 0, 0, 0.42], [-1, 0, 0, 0.42], [0, 0, -1, -top], [0, h / w, 1, top + h], [0, -h / w, 1, top + h]] };
    out.push(prism, rod([-0.47, 0, top + h], [0.47, 0, top + h], 0.03, 0.03, "woodDark", 6));
  }
  return out;
}

/** What runs on the ridge: along the inner edge of an eave tile, or down the middle of a narrow wing. */
function ridge(shape: TileShape, z: number, make: (x: number, z: number, i: number) => Primitive[]): Primitive[] {
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const at = (s: number, y: number) => [-0.25, 0.25].flatMap((x, i) => make(x, z, i)).map((p) => turnPrim({ ...p, pos: [p.pos![0], p.pos![1] + y, p.pos![2]] as [number, number, number] }, s));
  if (outer.length === 1) return at(outer[0], 0.47);
  if (outer.length === 2 && outer[1] - outer[0] === 2) return at(outer[0], 0);
  return [];
}

type Kind = "cabin" | "lodge" | "hall";

const HOUSES: Record<Kind, { side: typeof cabinSide; roof: Roof }> = {
  cabin: { side: cabinSide, roof: { z: 1, pitch: 0.8, role: "straw", alt: "strawB", courses: 2, battens: "polePale" } },
  lodge: { side: lodgeSide, roof: { z: 2, pitch: 0.95, role: "shingle", alt: "shingleB", courses: 4, battens: "" } },
  hall: { side: hallSide, roof: { z: 3, pitch: 1.05, role: "tar", alt: "tarB", courses: 1, battens: "tarShine" } },
};

/** The camera's sides first. */
const front = (shape: TileShape): number => [0, 3, 1, 2].find((s) => isOuter(shape.sides[s])) ?? -1;

function houseTile(kind: Kind, shape: TileShape, v: number, rng: Rng): Primitive[] {
  const { side, roof } = HOUSES[kind], top = roof.z + roof.pitch * (0.5 + EAVE);
  const out: Primitive[] = [];
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  for (const s of outer) out.push(...side((v + s) % 3, shape.sides[s] === "door", endsOf(shape, s), s % 2 === 1, rng).map((p) => turnPrim(p, s)));
  out.push(...roofed(shape, roof));
  if (kind === "cabin") {
    out.push(...ridge(shape, top, (x, z, i) => [box(i ? "logB" : "log", 0.52, 0.11, 0.09, x, 0, z - 0.02)]));
  } else if (kind === "lodge") {
    out.push(...ridge(shape, top, (x, z) => [box("shingleB", 0.52, 0.1, 0.06, x, 0, z - 0.02)]));
    // the stone chimney of the big cabin, on some tiles
    if (v === 1 && outer.length >= 1) {
      out.push(...[box("stone", 0.22, 0.22, 0.55, 0.2, -0.12, top - 0.45), box("stoneDark", 0.28, 0.28, 0.06, 0.2, -0.12, top + 0.1), box("dark", 0.14, 0.14, 0.02, 0.2, -0.12, top + 0.16)].map((p) => turnPrim(p, outer[0])));
    }
  } else {
    out.push(...ridge(shape, top, (x, z, i) => [box(["paintRed", "paintOchre", "paintCream"][(v + i) % 3], 0.26, 0.15, 0.13, x, 0, z - 0.02)]));
    // the hall's carved gable with its painted sun, over the door and on some walls
    const s = shape.sides.indexOf("door") >= 0 ? shape.sides.indexOf("door") : v === 0 ? front(shape) : -1;
    if (s >= 0) {
      out.push(...[
        ...moved(turned(gable("tar", "tarB", "plankPale", 0, 0, roof.z - 0.04, 0.46, 0.76, 0.52, 3, 0.05, 0.5), Math.PI / 2), 0, -0.45),
        ...sun(-0.69, roof.z + 0.17), box("woodDark", 0.82, 0.07, 0.08, 0, -0.66, roof.z - 0.08),
        ...[-1, 1].map((d) => rod([d * 0.36, -0.69, roof.z], [-d * 0.07, -0.69, roof.z + 0.68], 0.022, 0.018, "paintCream", 5)),
      ].map((p) => turnPrim(p, s)));
    }
  }
  return out;
}

// ---------- the plot ----------

/** Trodden earth to the tile's edges. */
const ground = (rng: Rng): Primitive[] => [
  box("trodden", 1, 1, 0.016, 0, 0, 0),
  ...Array.from({ length: 10 }, () => rock("stoneMid", rng() * 0.88 - 0.44, rng() * 0.88 - 0.44, 0.016, 0.025, 0.018, 0.008, rng, 0.2, 0)),
];

const trestle = (y: number): Primitive[] => [-0.26, 0.26].flatMap((x) => [box("woodDark", 0.06, 0.28, 0.04, x, y, 0.22), rod([x, y - 0.16, 0], [x, y - 0.06, 0.23], 0.02, 0.02, "pole", 5), rod([x, y + 0.16, 0], [x, y + 0.06, 0.23], 0.02, 0.02, "pole", 5)]);

/** The carpenter's yard: now and then a beam on trestles, a woodpile, casks. */
const YARD: ((rng: Rng) => Primitive[])[] = [
  () => [],
  () => [...trestle(0.02), box("plankPale", 0.78, 0.13, 0.11, 0, 0.02, 0.26), box("woodCut", 0.012, 0.1, 0.08, 0.392, 0.02, 0.275)],
  (r) => r() < 0.5
    ? [[-0.12, 0], [0, 0], [0.12, 0], [-0.06, 1], [0.06, 1], [0, 2]].flatMap(([x, k]) => trunk([x - 0.1, -0.02, 0.07 + k * 0.1], [x - 0.1, 0.34, 0.07 + k * 0.1], 0.062, "bark", "logCut", 7, 2))
    : [...barrel(-0.18, 0.14, 0.3, 0.12), ...barrel(0.08, 0.2, 0.24, 0.1), sack("fibre", 0.1, -0.1, 0, 0.16, r)],
];

function plot(kind: string, shape: TileShape, v: number, rng: Rng, params: ParamTree): Primitive[] {
  if (kind === "yard") return [...ground(rng), ...YARD[v](rng)];
  const out = ground(rng);
  for (let s = 0; s < 4; s++) if (isOuter(shape.sides[s])) out.push(...fenceAlongN(sub(params, "fence") as ParamTree, shape.sides[s] === "door", () => 0.5).map((p) => turnPrim(p, s)));
  return out;
}

export const charpente: BuildingArchetype = {
  id: "charpente",
  label: "Timber house of age 2: cabin, big cabin and great hall tiles, their yard and fence (kind)",
  defaults: { kind: "cabin", fence: { kind: "rails", height: 0.4, thick: 0.05, base: { h: 0, band: 0 }, fill: { count: 2, h: 0.045 }, post: { w: 0.08, every: 0.5, over: 0.06 }, gate: 0.5 }, shade: { faceJitter: 0.035, heightAO: 0.12 } },
  palette: {
    ...farm2.palette,
    log: "#9c6b39", logB: "#8a5c30", logDark: "#66452c", logDarkB: "#553825", logC: "#6e4f34", logCut: "#d3ae74", bark: "#6a4a2e", woodDark: "#43311f", woodCut: "#dcc08c",
    plank: "#a67c48", plankB: "#76552f", plankPale: "#bd955c", door: "#5a3c26", hide: "#a37a52", hideB: "#8a6440", pole: "#7a5636", polePale: "#a8804c",
    straw: "#d2a23f", strawB: "#b9872f", shingle: "#87918f", shingleB: "#68716f", tar: "#2e2420", tarB: "#211a18", tarShine: "#5a4a42",
    stone: "#8d877c", stoneMid: "#8d877c", stonePale: "#bdb8ab", stoneTop: "#b4b4ac", stoneDark: "#666157",
    paintRed: "#d0483a", paintOchre: "#e8b23c", paintCream: "#e3d3ac", glass: "#2f3a44", lit: "#ffc766", flame: "#ffd76a", wIron: "#3d3a38",
    fibre: "#c9a85a", fibreB: "#a88a45", leafB: "#5a8a3a", dark: "#2b2320", trodden: "#a98b60",
    post: "#7a5636", rail: "#a8804c", base: "#5b4330", band: "#7a5636",
  },
  materials: { ...farm2.materials, glass: "glass", lit: "lit" },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    let s = ctx.seed | 0;
    const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
    const kind = String(params.kind ?? "cabin");
    return kind in HOUSES ? houseTile(kind as Kind, shape, lookOf(ctx.seed), rng) : plot(kind, shape, lookOf(ctx.seed), rng, params);
  },
};
