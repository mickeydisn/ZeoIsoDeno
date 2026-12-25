/**
 * The "craft3" kit: the parts of the manufacture of age 3 (the growing building grow_craft3). One long body of
 * workshops, two and three storeys, on a common front (great arched bays, piers, workshop windows); each trade has its
 * own roof and height, and on its signed corner its tower: furnace stack, chimneys and wheel, copper dome, roof crane,
 * double chimney. The parts stand wall to wall (graph `blockGap: 0`), each tile drawing its whole walls.
 */
import { sub, subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rock, rod } from "./camp.ts";
import { bourg, wallBeams, windowAt } from "./bourg.ts";
import { craft2, lookOf } from "./craft.ts";
import { decor, mug, roof } from "./craftHouse.ts";
import { wheel } from "./forgedParts.ts";
import { barrel, box, cyl, heap, moved, sack, type Rng } from "./hameauOutils.ts";
import { vial, VIALS } from "./hameauLot3.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

/** Heights: the tall ground floor, and one storey above it. */
const GROUND = 0.82, STOREY = 0.62;

type Side = (rng: Rng, look: number) => Primitive[];

interface Trade {
  /** The brick or cut stone of the ground floor, and of the upper floors. */
  base: "brick" | "cut";
  upper: "brick" | "cut" | "plaster" | "open";
  /** Where the walls stop under the roof. */
  top: number;
  roof: string;
  pitch: number;
  cap: number;
  /** One upper storey along N, from z0. */
  floor(z0: number, rng: Rng, look: number): Primitive[];
  /** In the great arch of the ground floor (in front of y = -0.47). */
  bay: Side;
  /** On the roof of one cell, or out from its wall (along N). */
  crown(rng: Rng, look: number): Primitive[];
  wallTop(look: number): Primitive[];
  /** The signed corner's tower, over the cell's own walls and roof. */
  tower(rng: Rng): Primitive[];
}

// ---------- the common front ----------

const courseOf = (base: string): string => base === "brick" ? "brickPale" : "cutTop";

/** An arched opening along N: dark inside, a ring of voussoirs. */
function arch(x: number, z: number, w: number, h: number, ring: string, y = -0.52, fill = "dark"): Primitive[] {
  const r = w / 2, spring = z + h - r;
  const out: Primitive[] = [box(fill, w, 0.03, h - r, x, y, z), rod([x, y - 0.014, spring], [x, y + 0.014, spring], r, r, fill, 14)];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    out.push(box(ring, 0.07, 0.055, 0.1, x - Math.cos(a) * (r + 0.02), y - 0.012, spring + Math.sin(a) * (r + 0.02) - 0.05, 0, 0, a - Math.PI / 2));
  }
  return out;
}

/** A large workshop window: panes behind a frame of small wood. */
function glazing(x: number, z: number, w: number, h: number, ring: string, y = -0.53): Primitive[] {
  const out: Primitive[] = [box("glass", w, 0.03, h, x, y, z), box(ring, w + 0.1, 0.07, 0.05, x, y, z - 0.05), box(ring, w + 0.1, 0.07, 0.06, x, y, z + h)];
  const cols = Math.max(2, Math.round(w / 0.15));
  for (let i = 0; i <= cols; i++) out.push(box("woodDark", 0.022, 0.04, h, x - w / 2 + (w * i) / cols, y - 0.006, z));
  for (const t of [0.36, 0.7]) out.push(box("woodDark", w, 0.04, 0.02, x, y - 0.006, z + h * t));
  return out;
}

/** The iron cross of a tie rod's end. */
const tie = (x: number, z: number): Primitive[] => [0.8, -0.8].map((a) => box("wIron", 0.035, 0.02, 0.17, x, -0.535, z - 0.08, 0, 0, a));

/** The ground floor along N: brick piers, a great arched bay or a house door. */
function groundFloor(trade: Trade, front: Primitive[] | null, door: boolean): Primitive[] {
  const base = trade.base, course = courseOf(base);
  const out: Primitive[] = [box(base, 1, 0.11, GROUND, 0, -0.45, 0), box(course, 1.02, 0.15, 0.08, 0, -0.45, GROUND - 0.02), box(base === "brick" ? "cut" : "stoneDark", 1.01, 0.13, 0.09, 0, -0.45, 0)];
  for (const x of [-0.44, 0.44]) out.push(box(base, 0.13, 0.09, GROUND - 0.06, x, -0.53, 0), box(course, 0.15, 0.11, 0.05, x, -0.53, GROUND - 0.09), box(course, 0.15, 0.11, 0.06, x, -0.53, 0.09));
  if (door) out.push(...arch(0, 0, 0.44, 0.72, course, -0.52, "woodDark"), box("wIron", 0.38, 0.02, 0.04, 0, -0.545, 0.18), box("wIron", 0.38, 0.02, 0.04, 0, -0.545, 0.42));
  else out.push(...arch(0, 0, 0.62, 0.71, course), ...(front ?? []));
  return out;
}

/** One wall along N, from the ground to under the roof. */
function wall(trade: Trade, rng: Rng, look: number, door: boolean, role: string): Primitive[] {
  const out = groundFloor(trade, door ? null : trade.bay(rng, look), door);
  for (let z = GROUND + 0.06; z < trade.top - 0.4; z += STOREY) {
    if (z > GROUND + 0.1) out.push(box(courseOf(trade.base), 1.02, 0.15, 0.06, 0, -0.45, z - 0.04));
    if (trade.upper === "open") out.push(box("dark", 0.98, 0.03, STOREY, 0, -0.4, z));
    else out.push(box(trade.upper === "plaster" ? role : trade.upper, 1, 0.11, STOREY, 0, -0.46, z));
    out.push(...trade.floor(z, rng, look));
  }
  out.push(...trade.wallTop(look));
  return out;
}

// ---------- the trades ----------

const ingots = (x: number, y: number, role: string): Primitive[] =>
  [[-0.11, 0], [0.11, 0], [0, 0.075]].map(([d, z]) => box(role, 0.19, 0.12, 0.07, x + d, y, z));
const loaves = (x: number, y: number, z: number, rng: Rng): Primitive[] => [-0.2, 0, 0.2].map((d) => rock("bread", x + d, y, z + 0.04, 0.085, 0.065, 0.055, rng, 0.08, 0));
const beamStack = (x: number, y: number): Primitive[] =>
  [[-0.09, 0], [0.09, 0], [0, 0.13]].map(([d, z]) => box(z ? "woodNewB" : "woodNew", 0.62, 0.14, 0.13, x, y + d, z));

const guildSign = (x: number, y: number): Primitive[] => [
  box("woodDark", 0.08, 0.08, 1.5, x, y, 0), box("wIron", 0.42, 0.04, 0.04, x - 0.16, y, 1.42), box("wSawn", 0.34, 0.05, 0.3, x - 0.22, y, 1.0),
  ...wheel(x - 0.22, y - 0.04, 1.15, 0.09, "wIron", "wIron", { thick: 0.03, spokes: 4, teeth: 8 }),
];

/** A brick stack, tapered, banded with iron, its mouth and smoke. */
function bigStack(x: number, y: number, z: number, h: number, r: number, rng: Rng, glow = false): Primitive[] {
  const out: Primitive[] = [{ shape: "lathe", sides: 8, role: "brick", pos: [x, y, z], profile: [[r, 0], [r * 0.62, h], [0, h]] }];
  for (const t of [0.3, 0.68]) out.push(cyl("wIron", r * (1 - 0.38 * t) + 0.012, 0.035, x, y, z + h * t, 8));
  out.push(cyl("brickPale", r * 0.76, 0.07, x, y, z + h, 8), cyl(glow ? "ember" : "dark", r * 0.52, 0.012, x, y, z + h + 0.07, 8));
  for (let i = 0; i < 3; i++) out.push(rock("smoke", x + 0.05 * i, y + 0.03 * i, z + h + 0.2 + 0.17 * i, r * (0.55 + 0.2 * i), r * (0.55 + 0.2 * i), r * 0.45, rng, 0.2, 0));
  return out;
}

const chimneyPot = (x: number, y: number, z: number, h: number): Primitive[] => [box("brick", 0.15, 0.15, h, x, y, z), box("brickPale", 0.19, 0.19, 0.05, x, y, z + h), box("dark", 0.09, 0.09, 0.012, x, y, z + h + 0.05)];

/** A hoist: its jib out from the wall over N, the rope and the load. */
const jib = (x: number, z: number, drop: number, load: string): Primitive[] => [
  box("woodDark", 0.07, 0.34, 0.07, x, -0.64, z), rod([x, -0.52, z - 0.22], [x, -0.74, z], 0.022, 0.022, "woodDark", 4), rod([x, -0.77, z], [x, -0.77, z - drop], 0.01, 0.01, "rope", 4), box(load, 0.16, 0.14, 0.13, x, -0.77, z - drop - 0.12),
];

/** A square tower's four walls of `role` from z0 to z1, half-width `r`, with a cornice and a window on each face. */
function shaft(role: string, x: number, y: number, z0: number, z1: number, r: number, win: (z: number) => Primitive[]): Primitive[] {
  const out: Primitive[] = [box(role, 2 * r, 2 * r, z1 - z0, x, y, z0), box(role === "brick" ? "brickPale" : "cutTop", 2 * r + 0.1, 2 * r + 0.1, 0.09, x, y, z1)];
  for (let z = z0 + 0.1; z < z1 - 0.45; z += STOREY) {
    for (let s = 0; s < 4; s++) out.push(...win(z).map((p) => turnPrim(p, s)).map((p) => moved([p], x, y)[0]));
  }
  return out;
}

const TRADES: Record<string, Trade> = {
  // the furnace: three storeys of brick behind a corbelled parapet
  smelter: {
    base: "brick", upper: "brick", top: GROUND + 2 * STOREY + 0.06, roof: "#5a4038", pitch: 0.35, cap: 0.2,
    floor: (z) => [...[-0.22, 0.22].flatMap((x) => arch(x, z + 0.09, 0.17, 0.4, "brickPale", -0.522, "glass")), ...tie(0, z + 0.34), ...[-0.45, 0.45].map((x) => box("brickB", 0.09, 0.07, STOREY, x, -0.52, z))],
    bay: (rng, look) => look === 2 ? [...ingots(-0.12, -0.6, "copper"), ...heap(["wCopper", "wRustHi"], 0.18, -0.6, 0.14, 0.09, 8, 0.1, 0.18, rng)] : [box("wGlow", 0.34, 0.02, 0.2, 0, -0.545, 0.08), box("ember", 0.24, 0.02, 0.09, 0, -0.56, 0.08), box("wIron", 0.42, 0.03, 0.05, 0, -0.55, 0.29)],
    wallTop: () => {
      const z = GROUND + 2 * STOREY + 0.06;
      return [box("brickPale", 1.04, 0.19, 0.06, 0, -0.47, z - 0.08), box("brick", 1.02, 0.1, 0.16, 0, -0.5, z), ...[-0.38, -0.13, 0.13, 0.38].map((x) => box("brick", 0.14, 0.11, 0.11, x, -0.5, z + 0.16))];
    },
    crown: (rng, look) => look === 1 ? chimneyPot(0.1, 0.1, GROUND + 2 * STOREY, 0.6) : look === 2 ? jib(0.3, 1.92, 0.72, "copper") : [],
    tower: (rng) => [
      ...shaft("brick", 0, 0, GROUND + 2 * STOREY, 2.75, 0.34, (z) => [box("wGlow", 0.13, 0.03, 0.2, 0, -0.34, z + 0.2), box("brickPale", 0.2, 0.05, 0.05, 0, -0.34, z + 0.41)]),
      ...bigStack(0, 0, 2.84, 1.05, 0.26, rng, true), ...jib(0.24, 2.6, 0.9, "copper"),
    ],
  },
  // the forge: a long hall under a lantern roof, chimneys in a row
  forge: {
    base: "cut", upper: "brick", top: GROUND + STOREY + 0.06, roof: "#3f4956", pitch: 0.75, cap: 0.3,
    floor: (z) => [...glazing(0, z + 0.14, 0.66, 0.36, "cutTop"), ...[-0.44, 0.44].map((x) => box("brickB", 0.09, 0.07, STOREY, x, -0.52, z))],
    bay: (rng, look) => look === 2 ? [box("wTimberB", 0.14, 0.14, 0.2, -0.06, -0.62, 0), box("wPlate", 0.32, 0.13, 0.09, -0.06, -0.62, 0.2), ...heap(["ironHi", "ironBar"], 0.2, -0.6, 0.08, 0.05, 6, 0.06, 0.08, rng)] : [box("wStoneB", 0.36, 0.12, 0.24, 0, -0.57, 0), box("wGlow", 0.24, 0.1, 0.03, 0, -0.58, 0.24), box("wSoot", 0.42, 0.16, 0.14, 0, -0.56, 0.46)],
    wallTop: () => [],
    // the raised vent of the ridge, its louvres and its own little roof; a chimney beside on some
    crown: (_rng, look) => {
      const z = GROUND + STOREY + 0.36;
      return [
        box("woodDark", 0.46, 0.46, 0.3, 0, 0, z), ...[0.06, 0.16].flatMap((d) => [0, 1].map((q) => box("dark", q ? 0.49 : 0.34, q ? 0.34 : 0.49, 0.05, 0, 0, z + d))),
        { shape: "lathe", sides: 4, phase: Math.PI / 4, role: "roof_forge", pos: [0, 0, z + 0.3], profile: [[0.44, 0], [0, 0.26]] } as Primitive,
        ...(look === 1 ? chimneyPot(0.32, 0.32, GROUND + STOREY, 0.85) : []),
      ];
    },
    tower: (rng) => [
      ...[[-0.24, 0.16, 1.5], [0.02, -0.08, 1.85], [0.28, -0.32, 1.3]].flatMap(([x, y, h], i) => bigStack(x, y, GROUND + STOREY, h, 0.14, rng, i === 1)),
      // the great wheel that drives the trip hammer
      ...wheel(0, -0.66, 0.72, 0.62, "wTimberHi", "woodDark", { thick: 0.13, spokes: 8, teeth: 16 }), rod([0, -0.46, 0.72], [0, -0.76, 0.72], 0.07, 0.07, "wIron", 8),
    ],
  },
  // the alchemist: pale walls, great windows, a steep roof; its slim tower under a copper dome
  alchemist: {
    base: "cut", upper: "plaster", top: GROUND + STOREY + 0.06, roof: "#4f7468", pitch: 1.6, cap: 0.75,
    floor: (z) => [...glazing(0, z + 0.08, 0.72, 0.46, "cutTop"), ...[-0.46, 0.46].map((x) => box("cut", 0.1, 0.08, STOREY, x, -0.52, z))],
    bay: (_rng, look) => look === 2 ? [box("plank", 0.5, 0.14, 0.04, 0, -0.6, 0.26), ...VIALS.flatMap((r, i) => vial(r, -0.17 + i * 0.11, -0.6, 0.3, 0.9))] : glazing(0, 0.1, 0.46, 0.34, "cutTop", -0.55),
    wallTop: () => [rod([-0.5, -0.55, GROUND + 0.04], [0.5, -0.55, GROUND + 0.04], 0.028, 0.028, "copper", 6)],
    crown: (_rng, look) => look === 1 ? [cyl("copper", 0.07, 0.8, 0.2, 0.2, 1.6, 8), cyl("copperDark", 0.11, 0.06, 0.2, 0.2, 2.4, 8)] : [],
    tower: (rng) => {
      const top = 3.0;
      return [
        { shape: "lathe", sides: 8, role: "cut", pos: [0, 0, 1.3], profile: [[0.38, 0], [0.34, top - 1.3], [0, top - 1.3]] },
        ...[2.02, 2.55].flatMap((z) => [0, 1, 2, 3].flatMap((s) => glazing(0, z, 0.18, 0.3, "cutTop", -0.36).map((p) => turnPrim(p, s)))),
        cyl("cutTop", 0.43, 0.1, 0, 0, top, 8), { shape: "lathe", sides: 12, role: "copper", pos: [0, 0, top + 0.1], profile: [[0.42, 0], [0.39, 0.2], [0.28, 0.38], [0.12, 0.48], [0.06, 0.6], [0, 0.62]] },
        rod([0, 0, top + 0.7], [0, 0, top + 0.98], 0.012, 0.008, "wIron", 4), rock("copper", 0, 0, top + 0.76, 0.06, 0.06, 0.06, rng, 0.05, 0),
        rod([-0.44, -0.2, 0.9], [-0.44, -0.2, 2.5], 0.04, 0.04, "copper", 6), rod([-0.44, -0.2, 2.5], [-0.22, -0.1, 2.75], 0.04, 0.04, "copper", 6),
        rock("smokeG", 0.3, -0.3, top + 0.2, 0.09, 0.09, 0.08, rng, 0.2, 0),
      ];
    },
  },
  // the framer: a tall open hall of timber on brick piers, its gantry
  framer: {
    base: "brick", upper: "open", top: GROUND + 0.96, roof: "#7a3f36", pitch: 0.9, cap: 0.42,
    floor: (z) => [
      ...[-0.45, 0, 0.45].map((x) => box("beam", 0.09, 0.1, 0.92, x, -0.49, z)), box("beam", 1.02, 0.11, 0.09, 0, -0.49, z + 0.83),
      ...[[-0.45, -0.24], [0, -0.24], [0, 0.24], [0.45, 0.24]].map(([a, b]) => rod([a, -0.52, z + 0.46], [b, -0.52, z + 0.84], 0.028, 0.028, "beam", 4)),
      ...[0.1, 0.19, 0.28, 0.37].map((d, i) => box(i % 2 ? "woodNewB" : "woodNew", 0.94, 0.05, 0.06, 0, -0.46, z + d - 0.06)),
      ...[-0.45, 0, 0.45].map((x) => box("woodCut", 0.08, 0.1, 0.08, x, -0.57, z + 0.83)),
    ],
    bay: (_rng, look) => look === 2 ? beamStack(0, -0.62) : [...[-0.14, 0, 0.14].map((x) => box("woodNew", 0.09, 0.05, 0.5, x, -0.55, 0)), box("woodCut", 0.4, 0.1, 0.06, 0, -0.62, 0.26)],
    wallTop: () => [],
    crown: (_rng, look) => look === 1 ? jib(-0.2, 1.5, 0.42, "woodNew") : [],
    tower: () => [
      // the roof crane: a mast, its long jib across the view, the beam it lifts over the side
      ...[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, y]) => rod([x, y, 1.75], [x * 0.25, y * 0.25, 3.15], 0.055, 0.045, "woodNewB", 4)),
      ...[2.2, 2.65].flatMap((z) => { const r = 0.3 - (z - 1.75) * 0.16; return [box("woodNewB", 2 * r, 0.05, 0.05, 0, -r, z), box("woodNewB", 2 * r, 0.05, 0.05, 0, r, z), box("woodNewB", 0.05, 2 * r, 0.05, -r, 0, z), box("woodNewB", 0.05, 2 * r, 0.05, r, 0, z)]; }),
      box("beam", 0.15, 0.15, 0.55, 0, 0, 3.05), rod([0.4, -0.4, 3.3], [-0.75, 0.75, 3.3], 0.065, 0.065, "woodNew", 4), rod([0, 0, 3.6], [-0.73, 0.73, 3.33], 0.016, 0.016, "rope", 4), rod([0, 0, 3.6], [0.38, -0.38, 3.33], 0.016, 0.016, "rope", 4),
      rod([-0.68, 0.68, 3.28], [-0.68, 0.68, 2.6], 0.014, 0.014, "rope", 4), box("woodNew", 0.66, 0.14, 0.14, -0.68, 0.68, 2.46, Math.PI / 4), box("woodDark", 0.26, 0.26, 0.22, 0.38, -0.38, 3.16),
    ],
  },
  // the bakery: half-timbered over stone, a round oven out of the wall, the grain loft and its hoist
  bakery: {
    base: "cut", upper: "plaster", top: GROUND + STOREY + 0.06, roof: "#c28a3e", pitch: 1.15, cap: 0.6,
    floor: (z) => [...wallBeams([-0.5, -0.515], [0.5, -0.515], [0, -1], z, STOREY, 0.34), ...windowAt(0, -0.55, z + 0.2, [0, -1], 0.17, 0.24)],
    bay: (rng, look) => look === 2 ? [box("plank", 0.5, 0.14, 0.04, 0, -0.62, 0.26), ...loaves(0, -0.62, 0.3, rng)] : [
      { shape: "lathe", sides: 12, role: "brick", pos: [0, -0.5, 0], profile: [[0.3, 0], [0.3, 0.3], [0.24, 0.47], [0.13, 0.58], [0, 0.61]] },
      cyl("brickPale", 0.32, 0.05, 0, -0.5, 0.27, 12), ...arch(0, 0.06, 0.2, 0.2, "brickPale", -0.805), box("ember", 0.14, 0.02, 0.06, 0, -0.825, 0.07),
    ],
    wallTop: () => [],
    crown: (_rng, look) => look === 0 ? [
      // the loft's dormer over the wall, its hoist
      box("plaster", 0.36, 0.3, 0.42, 0, -0.34, 1.5), box("woodDark", 0.18, 0.03, 0.26, 0, -0.5, 1.55),
      { shape: "lathe", sides: 4, phase: Math.PI / 4, role: "roof_bakery", pos: [0, -0.34, 1.92], profile: [[0.34, 0], [0, 0.26]] } as Primitive,
      ...jib(0, 1.9, 0.5, "fibre"),
    ] : look === 1 ? chimneyPot(0.15, 0.15, 1.7, 0.6) : [],
    tower: (rng) => [
      // the double chimney
      ...shaft("brick", 0, 0, 1.4, 2.6, 0.24, () => []), ...[-0.13, 0.13].flatMap((d) => bigStack(d, -d, 2.69, 0.45, 0.13, rng)),
    ],
  },
};

const PAVE_TONES = ["pave", "paveB", "paveC"];

/** A paved floor of setts over x0..x1, y0..y1. */
function paving(x0 = -0.5, x1 = 0.5, y0 = -0.5, y1 = 0.5, shift = 0): Primitive[] {
  const nx = 5, ny = 5, w = (x1 - x0) / nx, d = (y1 - y0) / ny;
  const out: Primitive[] = [box("mortar", x1 - x0, y1 - y0, 0.016, (x0 + x1) / 2, (y0 + y1) / 2, 0)];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) out.push(box(PAVE_TONES[(i * 2 + j * 3 + shift + ((i * j) % 2)) % 3], w - 0.018, d - 0.018, 0.008, x0 + w * (i + 0.5), y0 + d * (j + 0.5), 0.016));
  }
  return out;
}

function cell(params: ParamTree, shape: TileShape, ctx: KitContext, v: number, rng: Rng, kind: string): Primitive[] {
  const trade = TRADES[kind] ?? TRADES.forge;
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const role = `wall_${kind}`;
  const tint = (p: Primitive): Primitive => p.role === "plaster" ? { ...p, role } : p;
  const out: Primitive[] = [];
  for (const s of outer) {
    // the middle look has the house door on its first camera side
    const door = shape.sides[s] === "door" || (v === 1 && s === (outer.includes(0) ? 0 : outer.includes(3) ? 3 : outer[0]));
    out.push(...wall(trade, rng, v, door, role).map((p) => turnPrim(tint(p), s)));
  }
  const tree = { ...params, roof: { ...(sub(params, "roof") as ParamTree), pitch: trade.pitch, cap: trade.cap } };
  out.push(...roof(tree, shape, trade.top, ctx.seed, 0.02, `roof_${kind}`));
  if (params.sign === true) out.push(...trade.tower(rng).map(tint));
  else if (outer.length < 4 || v !== 1) {
    // what stands out of a wall goes to one of the outside sides
    const s = outer[0] ?? 0;
    out.push(...trade.crown(rng, v).map((p) => turnPrim(tint(p), s)));
  }
  return out;
}

// ---------- the single tiles ----------

/** The court's gate tower: an arch of cut stone over the well's way, the clock, the slate spire and the guild's sign. */
function heart(): Primitive[] {
  const out: Primitive[] = [...paving()];
  for (let s = 0; s < 4; s++) {
    const face = [
      ...[-0.3, 0.3].map((x) => box("cut", 0.2, 0.18, 0.86, x, -0.31, 0)), ...[-0.3, 0.3].map((x) => box("cutTop", 0.23, 0.21, 0.07, x, -0.31, 0.72)),
      box("cut", 0.8, 0.14, 0.34, 0, -0.31, 1.0), ...arch(0, 0.6, 0.42, 0.42, "cutTop", -0.39),
      box("brick", 0.66, 0.12, 0.68, 0, -0.27, 1.34), ...wallBeams([-0.33, -0.34], [0.33, -0.34], [0, -1], 1.34, 0.68, 0.34),
      rod([0, -0.4, 1.7], [0, -0.37, 1.7], 0.17, 0.17, "plaster", 14), box("dark", 0.022, 0.012, 0.13, 0, -0.41, 1.7), box("dark", 0.09, 0.012, 0.022, 0.035, -0.41, 1.69),
    ];
    out.push(...face.map((p) => turnPrim(p, s)));
  }
  out.push(box("cutTop", 0.84, 0.84, 0.08, 0, 0, 1.3), box("cutTop", 0.76, 0.76, 0.08, 0, 0, 2.02));
  out.push({ shape: "lathe", sides: 4, phase: Math.PI / 4, role: "slate", pos: [0, 0, 2.1], profile: [[0.56, 0], [0.34, 0.3], [0, 0.95]] });
  out.push(rod([0, 0, 3.0], [0, 0, 3.3], 0.014, 0.01, "wIron", 4), box("copper", 0.26, 0.02, 0.09, 0.12, 0, 3.18));
  out.push(cyl("cut", 0.16, 0.24, 0, 0, 0, 10), cyl("water", 0.12, 0.006, 0, 0, 0.24, 10), ...guildSign(-0.3, 0.44));
  return out;
}

/** The yard: a tree in a stone planter, or goods waiting, or a lamp post. */
function yard(v: number, rng: Rng, params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const out = paving(-0.5, 0.5, -0.5, 0.5, v);
  if (v === 0) out.push(box("cut", 0.62, 0.62, 0.13, -0.08, -0.08, 0), box("soil", 0.5, 0.5, 0.012, -0.08, -0.08, 0.13), ...moved(craft2.generate({ ...params, kind: "yard" }, shape, ctx), 0, 0, 0.12));
  else if (v === 1) out.push(...barrel(-0.18, -0.16, 0.34, 0.13), ...barrel(0.08, -0.24, 0.28, 0.11), box("plankPale", 0.26, 0.26, 0.2, 0.18, 0.14, 0.024, 0.3), sack("fibre", -0.22, 0.2, 0.02, 0.18, rng));
  else out.push(box("cut", 0.16, 0.16, 0.14, 0.18, -0.18, 0), box("wIron", 0.045, 0.045, 0.85, 0.18, -0.18, 0.14), box("wLamp", 0.09, 0.09, 0.12, 0.18, -0.18, 0.99), box("wIron", 0.15, 0.15, 0.04, 0.18, -0.18, 1.11));
  return out;
}

function generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const kind = String(params.kind);
  let s = ctx.seed | 0;
  const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
  const v = lookOf(ctx.seed);
  if (kind === "yard") return yard(v, rng, params, shape, ctx);
  if (kind === "path") return [...paving(-0.5, 0.5, -0.5, 0.5, v), box("paveC", 0.16, 1.0, 0.006, v === 1 ? 0.2 : -0.2, 0, 0.022)];
  if (kind === "base") return heart();
  // one worker's place: the things of the workshops' age 2 places, on a paved square
  if (kind === "worker") return [...paving(-0.47, 0.47, -0.47, 0.47, v), ...moved(decor(v + (shape.sides.includes("door") ? 3 : 0)).slice(1), 0, 0, 0.022), ...(v === 2 ? mug(0.3, -0.3, 0.02) : [])];
  return cell(params, shape, ctx, v, rng, kind);
}

const WALL_TINTS = { smelter: "#d3c09c", alchemist: "#cfd0bc", forge: "#c4baa4", framer: "#e0d3b3", bakery: "#e6d2a4" };

export const craft3: BuildingArchetype = {
  id: "craft3",
  label: "Growing manufactory of age 3: a tile of a workshop court (kind)",
  defaults: { ...craft2.defaults },
  palette: {
    ...bourg.palette,
    ...craft2.palette,
    cut: "#a8a395", cutTop: "#c2bdae", brick: "#96503c", brickB: "#84442f", brickPale: "#b4735a", dark: "#1d1510", slate: "#4b5663", slateB: "#3e4854", soil: "#5b4631",
    mortar: "#645f55", pave: "#97928a", paveB: "#89847a", paveC: "#a5a096", fibre: "#c9ae62",
    ...Object.fromEntries(Object.entries(WALL_TINTS).map(([k, c]) => [`wall_${k}`, c])),
    ...Object.fromEntries(Object.entries(TRADES).map(([k, t]) => [`roof_${k}`, t.roof])),
    // the workers' cloths wear the trades' tints
    ...Object.fromEntries(Object.entries({ loom: "alchemist", carpenter: "framer", engraver: "smelter", ropewalk: "bakery", kiln: "forge" }).map(([old, k]) => [`roof_${old}`, TRADES[k].roof])),
  },
  materials: {
    ...craft2.materials,
    ...bourg.materials,
    ...Object.fromEntries(Object.keys(TRADES).flatMap((k) => [[`roof_${k}`, "tiles" as const], [`wall_${k}`, "plaster" as const]])),
    slate: "tiles", slateB: "tiles", cut: "rock", cutTop: "rock", pave: "rock", paveB: "rock", paveC: "rock",
  },
  generate,
};
