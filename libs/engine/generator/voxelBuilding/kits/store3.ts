/**
 * The "store3" kit: the growing storage of age 3 (grow_store3, "La maçonnerie"): a masonry warehouse, nobody lives in
 * it. Heavy stone, brick arches, buttresses, cart doors and loading bays, barred slits, hoists and slate roofs. The
 * parameter `kind` names the part: low (the Resserre, a low vault), mid (the Aile haute, its loft door and hoist), high
 * (the Tour de réserve), yard (paved, goods) and fence (a low stone wall with posts and a rail).
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { bourg } from "./bourg.ts";
import { rock, rod } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { barrel, beam, box, moved, sack, type Rng } from "./hameauOutils.ts";
import { courses, crest, type Ends, endsOf, notchCorners, outerSides, ridgeLine, rngOf, roofOver, slab } from "./house3.ts";
import { roofProfile, type Profile } from "./house.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

/** How far a wall's face stands from the tile's middle. */
const F = 0.45;

/** An arch along N on the face y: its dark (or filled) hollow and its ring of brick. */
function arch(fill: string, w: number, h: number, z = 0, x = 0, y = -F - 0.012): Primitive[] {
  const r = w / 2, spring = z + h - r;
  const out: Primitive[] = [box(fill, w, 0.03, spring - z, x, y, z), rod([x, y - 0.015, spring], [x, y + 0.015, spring], r, r, fill, 16)];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    out.push(box(i % 2 ? "brickPale" : "brick", 0.085, 0.06, 0.105, x - Math.cos(a) * (r + 0.025), y - 0.012, spring + Math.sin(a) * (r + 0.025) - 0.052, 0, 0, a - Math.PI / 2));
  }
  for (const s of [-1, 1]) out.push(box("stonePale", 0.09, 0.06, spring - z, x + s * (r + 0.025), y - 0.012, z), box("stonePale", 0.12, 0.075, 0.055, x + s * (r + 0.025), y - 0.012, spring - 0.04));
  return out;
}

/** The leaves of a cart door: planks, iron straps and their studs. */
const cartDoor = (w: number, h: number): Primitive[] => [
  ...arch("door", w, h),
  box("dark", 0.018, 0.02, h - 0.02, 0, -F - 0.035, 0), ...[-0.19, -0.09, 0.09, 0.19].filter((x) => Math.abs(x) < w / 2 - 0.04).map((x) => box("woodDark", 0.01, 0.02, h - w / 2, x, -F - 0.032, 0)),
  ...[0.14, h - w / 2].flatMap((z) => [box("wIron", w - 0.04, 0.022, 0.038, 0, -F - 0.038, z)]),
  ...[-0.05, 0.05].map((x) => box("wIron", 0.035, 0.035, 0.06, x, -F - 0.048, 0.3)),
];

const crate = (x: number, y: number, z: number, s: number): Primitive[] => [
  box("woodNew", s, s, s * 0.85, x, y, z), box("woodDark", s * 1.05, s * 1.05, 0.022, x, y, z + s * 0.85), box("woodDark", s * 1.04, 0.022, s * 0.85, x, y - s / 2, z), box("woodDark", 0.022, s * 1.04, s * 0.85, x + s / 2, y, z),
];
const cask = (x: number, y: number, h = 0.3, r = 0.11, z = 0): Primitive[] => moved(barrel(x, y, h, r), 0, 0, z);

/** A loading bay: the hollow under its arch, goods standing in it on a stone sill. */
const openBay = (w: number, h: number, rng: Rng): Primitive[] => [
  ...arch("dark", w, h), box("stonePale", w + 0.16, 0.2, 0.09, 0, -F - 0.08, 0),
  ...(rng() < 0.5 ? [...crate(-0.14, -F - 0.08, 0.09, 0.19), ...crate(-0.13, -F - 0.08, 0.27, 0.14), sack("linen", 0.13, -F - 0.08, 0.09, 0.17, rng)]
    : [...cask(-0.13, -F - 0.08, 0.27, 0.1, 0.09), sack("fibre", 0.1, -F - 0.08, 0.09, 0.19, rng), sack("linen", 0.12, -F - 0.07, 0.25, 0.14, rng)]),
];

/** A narrow barred window in a dressed stone frame. */
const slit = (x: number, z: number, w = 0.13, h = 0.28): Primitive[] => [
  box("stonePale", w + 0.08, 0.04, h + 0.09, x, -F - 0.01, z - 0.045), box("dark", w, 0.035, h, x, -F - 0.022, z),
  ...[-w / 5, w / 5].map((d) => box("wIron", 0.015, 0.02, h, x + d, -F - 0.045, z)), box("wIron", w, 0.02, 0.016, x, -F - 0.045, z + h / 2),
  box("stoneHi", w + 0.12, 0.08, 0.035, x, -F - 0.02, z - 0.07),
];

/** A stepped buttress against a wall along N at x, up to h. */
const buttress = (x: number, h: number): Primitive[] => [
  box("stoneHi", 0.15, 0.15, h * 0.55, x, -F - 0.03, 0), box("stonePale", 0.17, 0.17, 0.04, x, -F - 0.03, h * 0.55),
  box("stoneHi", 0.13, 0.09, h * 0.4, x, -F - 0.01, h * 0.55), box("stonePale", 0.15, 0.11, 0.04, x, -F - 0.01, h * 0.95),
];

/** The dressed stones of a corner, long and short by turns. */
const quoins = (h: number): Primitive[] =>
  Array.from({ length: Math.floor((h - 0.16) / 0.13) }, (_, i) => box("stonePale", i % 2 ? 0.14 : 0.2, i % 2 ? 0.2 : 0.14, 0.11, -F + (i % 2 ? 0.055 : 0.085), -F + (i % 2 ? 0.085 : 0.055), 0.16 + i * 0.13));

/** The wall along N from the ground to h: plinth, stones showing, its corner or the buttress shared with the next tile. */
function masonry(h: number, ends: Ends, rng: Rng, plinth = 0.14): Primitive[] {
  const out: Primitive[] = [slab("stone", 0, h, F, ends, 0.12), slab("stoneDark", 0, plinth, F + 0.035, ends, 0.14), slab("stonePale", h - 0.07, h, F + 0.028, ends, 0.14)];
  for (let i = 0; i < Math.round(h * 9); i++) {
    const x = rng() * 0.76 - 0.38;
    out.push(box(rng() < 0.5 ? "stoneHi" : "stoneDeep", 0.11 + rng() * 0.06, 0.012, 0.07, x, -F - 0.003 - i * 0.00002, plinth + 0.03 + rng() * (h - plinth - 0.18)));
  }
  if (ends.w) out.push(...quoins(h - 0.05));
  else out.push(...buttress(-0.5, h * 0.82));
  return out;
}

/** The hoist: a beam out of the wall at z, its brace, the pulley, the rope and what goes up. */
function hoist(z: number, drop: number, rng: Rng): Primitive[] {
  const y = -F - 0.3, low = z - drop;
  return [
    box("woodDark", 0.09, 0.44, 0.09, 0, -F - 0.14, z), beam("woodDark", [0, -F - 0.02, z - 0.3], [0, -F - 0.24, z + 0.01], 0.05),
    { shape: "frustum", r0: 0.075, r1: 0.075, h: 0.05, sides: 10, role: "wIron", pos: [-0.025, y, z - 0.05], rot: [0, Math.PI / 2, 0] },
    rod([0, y - 0.06, z - 0.05], [0, y - 0.06, low + 0.2], 0.012, 0.012, "rope", 4),
    ...(rng() < 0.75 ? [...crate(0, y - 0.06, low, 0.18), rod([-0.08, y - 0.06, low + 0.16], [0, y - 0.06, low + 0.27], 0.008, 0.008, "rope", 4), rod([0.08, y - 0.06, low + 0.16], [0, y - 0.06, low + 0.27], 0.008, 0.008, "rope", 4)]
      : [sack("linen", 0, y - 0.06, low, 0.21, rng)]),
  ];
}

/** The loft door over the ground floor: two plank leaves under a brick arch, on a corbelled sill. */
const loftDoor = (z: number): Primitive[] => [
  ...arch("door", 0.36, 0.52, z), box("dark", 0.016, 0.02, 0.48, 0, -F - 0.035, z), ...[0.1, 0.32].map((d) => box("wIron", 0.32, 0.022, 0.03, 0, -F - 0.038, z + d)),
  box("stonePale", 0.5, 0.14, 0.055, 0, -F - 0.05, z - 0.05), ...[-0.18, 0.18].map((x) => box("stoneHi", 0.07, 0.09, 0.08, x, -F - 0.03, z - 0.13)),
];

type Kind = "low" | "mid" | "high";

/** The ground floor's opening: the way in is a cart door; else a closed one, a loading bay or slits and goods. */
function ground(v: number, way: boolean, rng: Rng): Primitive[] {
  if (way) return [...cartDoor(0.56, 0.76), box("stonePale", 0.66, 0.2, 0.035, 0, -F - 0.1, 0)];
  if (v === 0) return cartDoor(0.48, 0.7);
  if (v === 1) return openBay(0.56, 0.74, rng);
  return [...slit(0, 0.46, 0.14, 0.3), ...cask(-0.24, -F - 0.13, 0.28, 0.1), ...cask(-0.04, -F - 0.14, 0.24, 0.09), sack("linen", 0.24, -F - 0.12, 0, 0.18, rng)];
}

function lowSide(v: number, way: boolean, ends: Ends, rng: Rng): Primitive[] {
  return [...masonry(1, ends, rng), ...ground(v, way, rng)];
}

const band = (z: number, ends: Ends): Primitive[] => [slab("brick", z, z + 0.09, F + 0.018, ends, 0.13), slab("brickPale", z + 0.09, z + 0.12, F + 0.025, ends, 0.13)];

function midSide(v: number, way: boolean, ends: Ends, rng: Rng): Primitive[] {
  const out = [...masonry(2, ends, rng), ...ground(way ? 0 : v === 0 ? 1 : v, way, rng), ...band(0.95, ends)];
  if (v === 0 || way) out.push(...loftDoor(1.24), ...hoist(1.82, way ? 0.62 : 1.1, rng));
  else if (v === 1) out.push(...slit(-0.18, 1.38), ...slit(0.18, 1.38));
  else out.push(...loftDoor(1.24));
  return out;
}

function highSide(v: number, way: boolean, ends: Ends, rng: Rng): Primitive[] {
  const out = [...masonry(3, ends, rng, 0.34), ...ground(way ? 0 : v === 1 ? 2 : v, way, rng), ...band(0.95, ends), ...band(1.95, ends)];
  out.push(...(v === 0 ? [...slit(0, 1.36, 0.14, 0.36)] : [...slit(-0.19, 1.38, 0.11, 0.3), ...slit(0.19, 1.38, 0.11, 0.3)]));
  if (way || v === 0) out.push(...loftDoor(2.2), ...hoist(2.82, 0.9, rng));
  else out.push(...(v === 1 ? [...slit(0, 2.36, 0.14, 0.34)] : [...slit(-0.19, 2.38, 0.11, 0.28), ...slit(0.19, 2.38, 0.11, 0.28)]));
  // the corbels that carry the eaves
  for (const x of [-0.36, -0.12, 0.12, 0.36]) out.push(box("stoneHi", 0.07, 0.1, 0.13, x, -F - 0.04, 2.8));
  out.push(slab("stonePale", 2.93, 3.01, F + 0.09, ends, 0.16));
  return out;
}

// ---------- roofs ----------

interface Roof {
  z: number;
  eave: number;
  cap: number;
  pitch: number;
  profile: Profile;
  role: string;
  ridge: string;
  course: string;
}

const HOUSES: Record<Kind, { side: typeof lowSide; roof: Roof }> = {
  // a vault: a rounded roof of slate that rises over two tiles
  low: { side: lowSide, roof: { z: 1, eave: 0.07, cap: 0.66, pitch: 1.1, profile: roofProfile("dome", 0, 0.66, 1.07, 5), role: "slate", ridge: "lead", course: "slateD" } },
  mid: { side: midSide, roof: { z: 2, eave: 0.1, cap: 0.8, pitch: 0.73, profile: [[0.73, 0]], role: "slateB", ridge: "lead", course: "slateD" } },
  high: { side: highSide, roof: { z: 3, eave: 0.13, cap: 1.2, pitch: 1.06, profile: [[1.06, 0]], role: "slateC", ridge: "lead", course: "slateE" } },
};

/** A vent astride the ridge: louvres under a little slate roof. */
const vent = (x: number, y: number, z: number, roof: string): Primitive[] => [
  box("woodDark", 0.24, 0.24, 0.18, x, y, z - 0.06), ...[0, 0.07].flatMap((d) => [box("dark", 0.27, 0.16, 0.035, x, y, z + d), box("dark", 0.16, 0.27, 0.035, x, y, z + d)]),
  { shape: "lathe", sides: 4, phase: Math.PI / 4, role: roof, pos: [x, y, z + 0.12], profile: [[0.24, 0], [0, 0.18]] } as Primitive,
];

/** A small stone gablet on the eave of side N, its round air hole. */
const oculus = (z: number, roof: string): Primitive[] => [
  box("stone", 0.34, 0.26, 0.26, 0, -0.37, z), box("stonePale", 0.38, 0.29, 0.04, 0, -0.37, z + 0.26),
  { shape: "lathe", sides: 4, phase: Math.PI / 4, role: roof, pos: [0, -0.37, z + 0.3], profile: [[0.26, 0], [0, 0.18]] } as Primitive,
  rod([0, -0.515, z + 0.13], [0, -0.49, z + 0.13], 0.085, 0.085, "stonePale", 12), rod([0, -0.525, z + 0.13], [0, -0.505, z + 0.13], 0.055, 0.055, "dark", 12),
];

const front = (shape: TileShape): number => [0, 3, 1, 2].find((s) => isOuter(shape.sides[s])) ?? -1;

function storeTile(kind: Kind, shape: TileShape, v: number, rng: Rng): Primitive[] {
  const { side, roof } = HOUSES[kind], outer = outerSides(shape), notches = notchCorners(shape);
  const out: Primitive[] = [];
  for (const s of outer) out.push(...side((v + s) % 3, shape.sides[s] === "door", endsOf(shape, s), rng).map((p) => turnPrim(p, s)));
  // an inner corner: the pier where the neighbours' walls meet
  for (const [a, b] of notches) {
    out.push(box("stone", 0.17, 0.17, roof.z, a * 0.415, b * 0.415, 0), box("stonePale", 0.2, 0.2, 0.07, a * 0.405, b * 0.405, roof.z - 0.07), box("stoneDark", 0.2, 0.2, 0.14, a * 0.405, b * 0.405, 0));
  }
  out.push(...roofOver(shape, roof.profile, roof.z, roof.cap, roof.eave, roof.role, "stonePale"));
  out.push(...courses(shape, roof.profile, roof.z, roof.cap, roof.eave, roof.course, 6));
  // on the vault the ridge is the top of the curve
  if (kind !== "low" || outer.length === 1) out.push(...ridgeLine(shape, roof.pitch, roof.cap, roof.eave, roof.z, roof.ridge));
  for (const s of outer) {
    const e = endsOf(shape, s), x0 = e.w ? -0.5 - roof.eave : -0.5, x1 = e.e ? 0.5 + roof.eave : 0.5;
    out.push(turnPrim(box(roof.ridge, x1 - x0, 0.045, 0.045, (x0 + x1) / 2, -0.5 - roof.eave, roof.z - 0.02), s));
    // the lead of the hips
    if (e.w && kind !== "low") {
      const d = outer.length > 2 || e.e ? 0.5 + roof.eave : 1 + roof.eave, c = -0.5 - roof.eave;
      out.push(turnPrim(beam(roof.ridge, [c, c, roof.z + 0.02], [c + d, c + d, roof.z + Math.min(roof.cap, d * roof.pitch) + 0.02], 0.05), s));
    }
  }
  if (!outer.length && !notches.length) out.push(...crest(roof.z + roof.cap - 0.03, roof.role, roof.ridge));
  const s0 = front(shape);
  if (s0 < 0) return out;
  const topAt = outer.length === 1 ? { y: 0.34, z: roof.z + roof.cap } : { y: 0, z: roof.z + Math.min(roof.cap, roof.pitch * (0.5 + roof.eave)) };
  if (kind === "low") {
    if (v === 2) out.push(...vent(0, topAt.y, roof.z + (outer.length === 1 ? roof.cap : 0.58), "slateB").map((p) => turnPrim(p, s0)));
  } else if (kind === "mid") {
    if (v === 1) out.push(...oculus(roof.z, roof.role).map((p) => turnPrim(p, s0)));
    else if (v === 2) out.push(...vent(0, topAt.y, topAt.z, "slate").map((p) => turnPrim(p, s0)));
  } else {
    // the tower's louvred lantern on its peak, on some tiles
    if (outer.length >= 3) out.push(...vent(0, 0, roof.z + Math.min(roof.cap, roof.pitch * 0.63) - 0.05, "slate"));
    else if (v === 1) out.push(...oculus(roof.z + 0.02, roof.role).map((p) => turnPrim(p, s0)));
  }
  return out;
}

// ---------- the yard and its wall ----------

/** Setts to the tile's edges. */
function setts(shift: number): Primitive[] {
  const out: Primitive[] = [box("mortar", 1, 1, 0.014, 0, 0, 0)];
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 5; i++) out.push(box(["pave", "paveB", "paveC"][(i * 2 + j * 3 + shift + ((i * j) % 2)) % 3], 0.182, 0.182, 0.008, -0.4 + i * 0.2, -0.4 + j * 0.2, 0.014));
  }
  return out;
}

const wheelDisc = (x: number, y: number): Primitive[] => [rod([x, y - 0.022, 0.16], [x, y + 0.022, 0.16], 0.16, 0.16, "woodDark", 14), rod([x, y - 0.034, 0.16], [x, y + 0.034, 0.16], 0.04, 0.04, "wIron", 8)];

const handcart = (rng: Rng): Primitive[] => [
  box("woodNew", 0.48, 0.3, 0.05, -0.06, 0, 0.2), ...[-0.15, 0.15].map((d) => box("woodDark", 0.48, 0.03, 0.1, -0.06, d, 0.24)), ...wheelDisc(-0.06, -0.19), ...wheelDisc(-0.06, 0.19),
  ...[-0.11, 0.11].map((d) => rod([0.18, d, 0.23], [0.42, d, 0.05], 0.018, 0.018, "woodDark", 5)), sack("linen", -0.17, 0, 0.25, 0.17, rng), ...crate(0.05, 0, 0.25, 0.15),
];

const YARD: ((rng: Rng) => Primitive[])[] = [
  (r) => [sack("linen", -0.2, 0.14, 0.02, 0.18, r), sack("fibre", 0, 0.2, 0.02, 0.16, r), sack("linen", -0.1, 0.16, 0.19, 0.14, r)],
  (r) => [...crate(-0.18, -0.14, 0.02, 0.26), ...crate(0.12, -0.18, 0.02, 0.22), ...crate(-0.15, -0.14, 0.24, 0.18), ...cask(0.16, 0.18), ...cask(-0.08, 0.22, 0.24, 0.09)],
  (r) => handcart(r),
];

/** The wall of the yard along N: a low stone wall under its coping, stone posts, an iron rail; a gate where asked. */
function wallAlong(gate: boolean, ends: Ends): Primitive[] {
  const f = 0.44, x0 = ends.w ? -f : -0.5, x1 = ends.e ? f : 0.5, out: Primitive[] = [];
  const runs: [number, number][] = gate ? [[x0, -0.28], [0.28, x1]] : [[x0, x1]];
  for (const [a, b] of runs) out.push(box("stone", b - a, 0.11, 0.19, (a + b) / 2, -f, 0), box("stonePale", b - a, 0.15, 0.045, (a + b) / 2, -f, 0.19), box("wIron", b - a, 0.025, 0.028, (a + b) / 2, -f, 0.33));
  const pier = (x: number, h: number) => out.push(box("stoneHi", 0.13, 0.13, h, x, -f, 0), box("stonePale", 0.17, 0.17, 0.05, x, -f, h), box("brickPale", 0.09, 0.09, 0.045, x, -f, h + 0.05));
  if (gate) [-0.3, 0.3].forEach((x) => pier(x, 0.52));
  else pier(ends.w ? -f : -0.5, 0.38);
  return out;
}

function plot(kind: string, shape: TileShape, v: number, rng: Rng): Primitive[] {
  const out = setts(v);
  if (kind === "yard") return [...out, ...YARD[v](rng)];
  for (const s of outerSides(shape)) out.push(...wallAlong(shape.sides[s] === "door", endsOf(shape, s)).map((p) => turnPrim(p, s)));
  for (const [a, b] of notchCorners(shape)) out.push(box("stoneHi", 0.13, 0.13, 0.38, a * 0.44, b * 0.44, 0), box("stonePale", 0.17, 0.17, 0.05, a * 0.44, b * 0.44, 0.38));
  return out;
}

export const store3: BuildingArchetype = {
  id: "store3",
  label: "Growing warehouse of age 3: vault, loft wing and tower tiles, their paved yard and wall (kind)",
  defaults: { kind: "low", shade: { faceJitter: 0.035, heightAO: 0.12 } },
  palette: {
    ...bourg.palette,
    stone: "#a9a496", stoneHi: "#bbb6a8", stoneDeep: "#98938a", stoneDark: "#6f6a62", stonePale: "#d3ccb8", brick: "#99503b", brickPale: "#b9745a",
    slate: "#64707d", slateB: "#536170", slateC: "#3f4a5a", slateD: "#475360", slateE: "#333d4a", lead: "#8d97a0", door: "#6a472c", woodDark: "#3d2a1c", woodNew: "#b88f5c",
    dark: "#1f1814", linen: "#b7a57c", fibre: "#c9ae62", mortar: "#625d53", pave: "#918c82", paveB: "#847f75", paveC: "#9e998e",
  },
  materials: {
    ...bourg.materials,
    stone: "rock", stoneHi: "rock", stoneDeep: "rock", stoneDark: "rock", stonePale: "rock", brick: "masonry", brickPale: "masonry",
    slate: "tiles", slateB: "tiles", slateC: "tiles", slateD: "tiles", slateE: "tiles", lead: "plain", door: "wood", mortar: "rock", pave: "rock", paveB: "rock", paveC: "rock",
  },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const rng = rngOf(ctx.seed), kind = String(params.kind ?? "low");
    return kind in HOUSES ? storeTile(kind as Kind, shape, lookOf(ctx.seed), rng) : plot(kind, shape, lookOf(ctx.seed), rng);
  },
};
