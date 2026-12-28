/**
 * The farm of age 2 in small pieces placed whole, in the style of the harvest houses (harvestHouses.ts). The harvest camp
 * of age 1 draws its nursery and its grove with it, as albums (`params.album`, blockCells.ts). The parameter `kind` names
 * the part:
 * goat, sheep, reaper and the houses of farm.ts (kitchen, smokehouse, henhouse, stable, nursery): the 8 tiles of a house
 *   two wide (slimHouse.ts).
 * wheat, grove: a cell of a yard where things are planted (walkable, sown), 2x2 or 1x2; its outer sides are ragged.
 * garden: path-side decor, `part` 0 the 1x1 piece, 1 and 2 the two cells of the 1x2 piece (along x, seen from -y).
 */
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim, wallAlongN, wallParams } from "../parts.ts";
import { sub, subRng } from "../../../asset/voxelEnv/params.ts";
import { albumCell, FIELD_SHAPES, fieldShape, SLIM_CELL_COUNT, slimShape } from "./blockCells.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rock, rod } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { openingFrame, stool } from "./craftHouse.ts";
import { farm2, FARM2_HOUSES } from "./farm.ts";
import { fence, goat, hay, hen, horse, sheep, stook, trough } from "./farmThings.ts";
import { box, cyl, grown, moved, sack, turned, type Rng } from "./hameauOutils.ts";
import { wateringCan } from "./harvest.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { FARM_OWN, FARM_OWN_PALETTE } from "./farmTrades.ts";
import { GROUP_PALETTE, slimCell, type SlimTrade } from "./slimHouse.ts";

/** The cells of the two yard pieces. */
export const YARD_PIECES = { square: [[0, 0], [1, 0], [0, 1], [1, 1]], strip: [[0, 0], [1, 0]] } as const;

const rngOf = (seed: number): Rng => {
  let s = seed | 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
};

// ---------- the three new houses ----------

interface House {
  opening(rng: Rng): Primitive[];
  emblem(): Primitive[];
}

const mast = (): Primitive => box("post", 0.11, 0.11, 1.2, 0, 0, 0.9);
/** A small animal on a thin rod over the roof, along x: seen from the side or at three quarters at every turn. */
const vane = (animal: Primitive[]): Primitive[] => [box("post", 0.06, 0.06, 1, 0, 0, 0.9), box("woodDark", 0.3, 0.05, 0.04, 0, 0, 1.9), ...moved(grown(animal, 1.55), 0, 0, 1.94)];

/** The half door of a stall, hay behind it. */
const stall = (rng: Rng): Primitive[] => [
  box("wTimber", 0.84, 0.08, 0.3, 0, -0.45, 0), box("wSawn", 0.86, 0.1, 0.045, 0, -0.45, 0.3),
  ...[-0.24, 0, 0.24].map((x) => box("post", 0.03, 0.02, 0.28, x, -0.5, 0.01)),
  ...hay(-0.2, -0.36, 0.17, 0.5, rng), ...hay(0.18, -0.34, 0.15, 0.44, rng),
];

const HOUSES: Record<string, House> = {
  goat: { opening: stall, emblem: () => vane(goat(0, 0, 0, "goatPale")) },
  sheep: { opening: stall, emblem: () => vane(sheep(0, 0, 0, () => 0.5)) },
  reaper: {
    opening: () => [
      box("wSawn", 0.8, 0.22, 0.05, 0, -0.42, 0.34), ...[-0.28, 0, 0.28].flatMap((x) => stook(x, -0.48, 0.92)),
      ...[-0.18, 0.18].flatMap((x) => moved(stook(x, -0.4, 0.8), 0, 0, 0.39)),
    ],
    // a great sheaf on its mast
    emblem: () => [mast(), box("woodDark", 0.34, 0.34, 0.07, 0, 0, 2.05), ...moved(grown(stook(0, 0, 1), 1.7), 0, 0, 2.12)],
  },
};

// ---------- the stalls of the straight walls ----------

const ground = (role: string): Primitive => box(role, 0.94, 0.26, 0.024, 0, -0.56, 0);
/** A pen's front rail before the bay, the animal behind it. */
const penStall = (role: string, animal: Primitive[], fill: string, rng: Rng): Primitive[] => [
  ground(role), ...moved(grown(animal, 1.15), -0.14, -0.5, 0.02), ...trough(0.23, -0.54, 0.3, fill),
  ...fence(-0.42, -0.67, 0.42, -0.67, 0.17), ...hay(0.3, -0.42, 0.11, 0.2, rng),
];

/** The work things of each trade's stall (x -0.42..0.42, y -0.68..-0.34). The sower's is the reaper's with seed for scythe. */
const STALLS: Record<string, (rng: Rng) => Primitive[]> = {
  goat: (rng) => penStall("penLight", goat(0, 0, 0, "goatBrown"), "water", rng),
  sheep: (rng) => penStall("penGrass", sheep(0, 0, 0, rng), "hay", rng),
  reaper: (rng) => [
    ground("stubble"), ...stook(-0.28, -0.52, 1.25), ...stook(-0.05, -0.55, 1.1),
    ...Array.from({ length: 8 }, () => box("ear", 0.035, 0.09, 0.02, -0.15 + rng() * 0.3, -0.66 + rng() * 0.05, 0.03, rng() * 3)),
    // the scythe leaning, its long blade
    rod([0.14, -0.62, 0], [0.28, -0.48, 0.7], 0.025, 0.025, "wSawn", 5),
    rod([0.28, -0.48, 0.7], [0.4, -0.52, 0.66], 0.045, 0.025, "wIronHi", 4), rod([0.28, -0.48, 0.7], [0, -0.55, 0.62], 0.045, 0.006, "wIronHi", 4),
  ],
  sower: (rng) => [
    ground("ploughed"), sack("linen", -0.26, -0.52, 0.02, 0.26, rng), sack("linen", -0.02, -0.55, 0.02, 0.22, rng), sack("linen", -0.15, -0.5, 0.22, 0.18, rng),
    cyl("wicker", 0.11, 0.14, 0.25, -0.56, 0.02, 10, 0.15), cyl("ear", 0.13, 0.02, 0.25, -0.56, 0.16, 10),
    ...Array.from({ length: 10 }, () => box("ear", 0.03, 0.03, 0.015, -0.05 + rng() * 0.4, -0.68 + rng() * 0.08, 0.03, rng() * 3)),
  ],
  kitchen: (rng) => [
    // the pot on its hearth, the loaves on the table
    box("wStoneB", 0.34, 0.26, 0.16, -0.22, -0.5, 0), cyl("fire", 0.07, 0.16, -0.22, -0.55, 0.16, 6, 0.01),
    cyl("wIron", 0.1, 0.16, -0.22, -0.5, 0.26, 12, 0.14), cyl("wIronHi", 0.155, 0.03, -0.22, -0.5, 0.42, 12), cyl("stew", 0.13, 0.012, -0.22, -0.5, 0.45, 12),
    box("wSawn", 0.42, 0.24, 0.05, 0.2, -0.55, 0.26), ...[0.03, 0.37].map((x) => box("wTimber", 0.05, 0.2, 0.26, x, -0.55, 0)),
    ...[0.1, 0.27].map((x) => cyl("bread", 0.08, 0.07, x, -0.55, 0.31, 8, 0.05)), rock("pumpkin", 0.2, -0.64, 0.07, 0.09, 0.08, 0.065, rng, 0.1, 1),
  ],
  smokehouse: () => [
    // the rack of fish and ham over its smoking fire
    ...[-0.38, 0.38].map((x) => box("sootWood", 0.06, 0.06, 0.66, x, -0.55, 0)), rod([-0.42, -0.55, 0.64], [0.42, -0.55, 0.64], 0.025, 0.025, "wTimber", 5),
    ...[-0.26, 0, 0.26].flatMap((x, i) => i === 1
      ? [cyl("meat", 0.05, 0.18, x, -0.55, 0.38, 7, 0.09), cyl("fat", 0.052, 0.03, x, -0.55, 0.55, 7), box("rope", 0.015, 0.015, 0.07, x, -0.55, 0.57)]
      : [box("fish", 0.09, 0.04, 0.2, x, -0.55, 0.4), box("fishDark", 0.14, 0.03, 0.05, x, -0.55, 0.36), box("rope", 0.015, 0.015, 0.05, x, -0.55, 0.6)]),
    cyl("wStoneB", 0.17, 0.07, 0, -0.55, 0, 10), cyl("fire", 0.08, 0.17, 0, -0.55, 0.07, 6, 0.01), cyl("flame", 0.045, 0.14, 0.02, -0.57, 0.07, 5, 0.005),
    cyl("smoke", 0.07, 0.09, -0.13, -0.55, 0.19, 7, 0.05),
  ],
  henhouse: (rng) => [
    // the nest boxes on their shelf, hens in them and on the ground
    ground("straw"), box("wSawn", 0.8, 0.22, 0.04, 0, -0.46, 0.3), ...[-0.38, 0, 0.38].map((x) => box("woodDark", 0.04, 0.2, 0.52, x, -0.46, 0)),
    ...[-0.19, 0.19].map((x) => box("hay", 0.28, 0.2, 0.07, x, -0.46, 0.34)),
    ...moved(grown(hen(0, 0, -Math.PI / 2, "henWhite"), 1.2), -0.19, -0.48, 0.4), ...moved(grown(hen(0, 0, -Math.PI / 2, "henRed"), 1.2), 0.19, -0.48, 0.4),
    ...moved(grown(hen(0, 0, 0.4, "henRed"), 1.3), -0.22, -0.64, 0.02),
    cyl("wicker", 0.09, 0.09, 0.2, -0.63, 0.02, 10, 0.13), ...[[-0.04, 0], [0.04, 0.02], [0, -0.04]].map(([x, y]) => rock("egg", 0.2 + x, -0.63 + y, 0.13, 0.04, 0.04, 0.05, rng, 0.05)),
  ],
  stable: (rng) => [
    // the horse at its manger
    ground("straw"), ...moved(grown(horse(0, 0, 0), 0.72), -0.08, -0.5, 0.02),
    ...trough(0.29, -0.6, 0.22, "water"), ...hay(-0.34, -0.62, 0.11, 0.18, rng),
  ],
  nursery: (rng) => [
    // seedlings on their shelf, the young tree in its tub, the watering can
    box("wSawn", 0.5, 0.18, 0.045, -0.18, -0.5, 0.28), ...[-0.4, 0.04].map((x) => box("wTimber", 0.05, 0.16, 0.28, x, -0.5, 0)),
    ...[-0.34, -0.18, -0.02].flatMap((x) => [cyl("clay", 0.045, 0.09, x, -0.5, 0.325, 7, 0.065), rock("leaf", x, -0.5, 0.48, 0.06, 0.06, 0.07, rng, 0.3, 0)]),
    cyl("wTimber", 0.1, 0.16, 0.25, -0.54, 0, 10, 0.13), rod([0.25, -0.54, 0.16], [0.25, -0.54, 0.5], 0.028, 0.02, "woodDark", 5), rock("leaf", 0.25, -0.54, 0.56, 0.15, 0.14, 0.14, rng, 0.22, 1),
    ...wateringCan(-0.2, -0.64),
  ],
};

// ---------- the yards ----------

/** Where the game draws what grows on a tile (place + 0.5): the middle of the cell. */
export const PLANT_SPOT = [0, 0] as const;

/** A flat convex ground piece: the triangle (0, 0), a, b, given turning from +x to +y. */
function wedge(role: string, a: [number, number], b: [number, number], h: number): HullPrim {
  const planes: [number, number, number, number][] = [[0, 0, 1, h], [0, 0, -1, 0]];
  const pts: [number, number][] = [[0, 0], a, b];
  pts.forEach(([x, y], i) => {
    const [x1, y1] = pts[(i + 1) % 3], l = Math.hypot(x1 - x, y1 - y);
    const nx = (y1 - y) / l, ny = (x - x1) / l;
    planes.push([nx, ny, 0, nx * x + ny * y]);
  });
  return { shape: "hull", role, planes };
}

/** How far the ground reaches from the middle where a yard goes on along an outer side: the same for every tile. */
const JOIN = 0.4;

/**
 * The outline of a yard cell, and which of its points lie on a ragged border. Every side is first written as the N side
 * (from (-x) to (+x) at -y) and turned by quarter turns.
 */
function outline(shape: TileShape, rng: Rng): { p: [number, number]; rim: boolean }[] {
  const pts: { p: [number, number]; rim: boolean }[] = [];
  const out = shape.sides.map(isOuter);
  const turn = ([x, y]: [number, number], q: number): [number, number] => q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x];
  for (let n = 0; n < 4; n++) {
    const add = (x: number, y: number, rim = false) => pts.push({ p: turn([x, y], n), rim });
    const prev = out[(n + 3) % 4], next = out[(n + 1) % 4];
    // the corner at the start of the side
    if (out[n]) {
      if (prev) add(-0.28 + rng() * 0.08, -0.34 - rng() * 0.06, true);
      else add(-0.5, -JOIN, true);
      for (const x of [-0.17, 0.04, 0.24]) add(x + rng() * 0.05, -(0.3 + rng() * 0.18), true);
      if (next) add(0.28 - rng() * 0.08, -0.34 - rng() * 0.06, true);
      else add(0.5, -JOIN, true);
    } else {
      // an inner corner: the two neighbours' borders come in here
      if (shape.notches.includes((n + 3) % 4)) {
        add(-0.5, -JOIN, true);
        add(-JOIN, -JOIN, true);
        add(-JOIN, -0.5, true);
      } else if (!prev) add(-0.5, -0.5);
      else add(-JOIN, -0.5, true);
      if (next) add(JOIN, -0.5, true);
    }
  }
  return pts;
}

function yard(kind: "wheat" | "grove", shape: TileShape, v: number, rng: Rng): Primitive[] {
  const ground = kind === "wheat" ? "ploughed" : "groveEarth";
  const ring = outline(shape, rng);
  const out: Primitive[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 0.01) return;
    if (a.p[0] * b.p[1] - a.p[1] * b.p[0] > 0.001) out.push(wedge(ground, a.p, b.p, 0.022));
    // the border: stones and grass for the field, stakes and grass for the plantation; none across a joint
    const joint = [0, 1].some((k) => Math.abs(a.p[k]) > 0.49 && Math.abs(b.p[k] - a.p[k]) < 0.001);
    if (!a.rim || !b.rim || joint) return;
    const x = (a.p[0] + b.p[0]) / 2, y = (a.p[1] + b.p[1]) / 2;
    if (rng() < 0.55) out.push(rock("tuft", x, y, 0.03, 0.06, 0.06, 0.045, rng, 0.35, 0));
    else if (kind === "wheat") out.push(rock(rng() < 0.5 ? "stoneMid" : "stonePale", x, y, 0.025, 0.07, 0.055, 0.035, rng, 0.25, 0));
    if (kind === "grove" && i % 3 === 0) out.push(box("fencePost", 0.045, 0.045, 0.17, a.p[0] * 0.96, a.p[1] * 0.96, 0));
  });
  // what is sown: furrows along x, or planting holes
  const [, e, , w] = shape.sides.map((k) => (isOuter(k) ? 0.28 : 0.5));
  if (kind === "wheat") {
    for (const y of [-0.3, 0, 0.3]) {
      // the outermost furrow is left out on a ragged side
      if (y && isOuter(shape.sides[y < 0 ? 0 : 2])) continue;
      out.push(box("furrow", e + w, 0.13, 0.016, (e - w) / 2, y, 0.022));
    }
  } else {
    // the game puts the young tree in the middle of the tile
    const side = [-1, 1, 1][v], [x, y] = PLANT_SPOT;
    out.push(cyl("groveMound", 0.17, 0.012, x, y, 0.022, 10, 0.15), cyl("grovePit", 0.09, 0.006, x, y, 0.034, 9), rock("groveMound", x + 0.2 * side, y - 0.08, 0.03, 0.07, 0.055, 0.03, rng, 0.25, 0));
  }
  return out;
}

// ---------- the garden decor ----------

const flower = (x: number, y: number, role: string): Primitive[] => [
  box("stalk", 0.015, 0.015, 0.1, x, y, 0.06), box(role, 0.075, 0.075, 0.05, x, y, 0.15), box("flame", 0.025, 0.025, 0.02, x, y, 0.2),
];

/** A raised bed of flowers, w by d. */
function bed(x: number, y: number, w: number, d: number, first: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("wTimber", w, d, 0.07, x, y, 0.02), box("tilled", w - 0.07, d - 0.07, 0.012, x, y, 0.09)];
  const nx = Math.max(1, Math.round(w / 0.14)), ny = Math.max(1, Math.round(d / 0.15));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const px = x + ((i + 0.5) / nx - 0.5) * (w - 0.07), py = y + ((j + 0.5) / ny - 0.5) * (d - 0.07);
      out.push(rock("leaf", px, py, 0.12, 0.055, 0.055, 0.035, rng, 0.3, 0), ...flower(px, py, ["clothRed", "clothOchre", "egg", "clothBlue"][(i + first) % 4]));
    }
  }
  return out;
}

const bench = (x: number, y: number): Primitive[] => [
  box("wSawn", 0.62, 0.22, 0.05, x, y, 0.2), box("wSawn", 0.62, 0.05, 0.17, x, y + 0.13, 0.31),
  ...[-0.27, 0.27].flatMap((d) => [box("woodDark", 0.06, 0.18, 0.2, x + d, y, 0), box("woodDark", 0.05, 0.05, 0.3, x + d, y + 0.13, 0.2)]),
];

/** `part` 0: the 1x1 piece; 1, 2: the two cells of the 1x2 piece. The strip of grass stops short of the path (-y). */
function garden(part: number, rng: Rng): Primitive[] {
  const x0 = part === 1 ? -0.42 : -0.5, x1 = part === 2 ? 0.42 : part === 1 ? 0.5 : 0.42;
  const from = part === 2 ? -0.5 : x0;
  const out: Primitive[] = [box("grass", x1 - from, 0.86, 0.02, (from + x1) / 2, 0.02, 0)];
  if (part === 0) out.push(...bed(0, 0.24, 0.76, 0.28, 0, rng), ...bench(0, -0.14), ...stool(0.3, -0.32));
  else if (part === 1) out.push(...bed(0.04, 0.22, 0.84, 0.3, 1, rng), ...bed(-0.16, -0.2, 0.34, 0.3, 2, rng), ...wateringCan(0.24, -0.22));
  else out.push(...bed(-0.34, 0.22, 0.26, 0.3, 0, rng), ...bench(0.08, 0.14), rock("leaf", 0.3, -0.24, 0.15, 0.13, 0.13, 0.14, rng, 0.25, 1), rock("leafPale", -0.22, -0.24, 0.09, 0.09, 0.09, 0.08, rng, 0.25, 0));
  return out;
}

// ---------- the kit ----------

function generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  if (!params.album) return part(params, shape, ctx);
  const yardKind = params.kind === "wheat" || params.kind === "grove";
  const trade = farmSlim(String(params.kind), params);
  return albumCell(params, shape, ctx, (i) => {
    // the garden holds its three tiles: the small piece, then the two cells of the long one
    if (params.kind === "garden") return i < 3 ? part({ ...params, part: i }, shape, ctx) : [];
    if (yardKind) return i < FIELD_SHAPES.length ? part(params, fieldShape(i, shape.layer), ctx) : [];
    return trade && i < SLIM_CELL_COUNT ? slimCell(trade, i, slimShape(i, shape.layer), ctx.seed, lookOf(ctx.seed), params) : [];
  });
}

/** Walls, windows and door of a farm house: the same draw for every tile of a roof group, so that they line up. */
function farmWall(group: string, how: "door" | "window" | "blank"): Primitive[] {
  const w = wallParams(sub(farm2.defaults, "wall"), subRng(7, "wall"));
  const plain = how === "blank" ? { ...w, windows: 0, details: 0 } : how === "window" ? { ...w, windows: 1, details: 0 } : { ...w, windows: 0, details: 0 };
  return wallAlongN(plain, 1, how === "door", subRng(3, "windows")).map((p) => (p.role === "wall" ? { ...p, role: `wall_${group}` } : p));
}

/** A house kind of the farm (farm.ts has some of them) as a trade of the houses two wide. */
function farmSlim(kind: string, params: ParamTree): SlimTrade | null {
  // the sower's house is the reaper's without its scythe
  const name = kind === "reaper" && params.scythe === false ? "sower" : kind;
  const own = HOUSES[kind], old = FARM2_HOUSES[kind];
  if (!own && !old) return null;
  return {
    kind: name,
    wall: (how, _rng, group) => farmWall(group, how),
    open: (rng, group) => [...openingFrame(group), ...(own ?? old).opening(rng)],
    corner: () => [box("post", 0.13, 0.13, 1, -0.455, -0.455, 0)],
    awning: [`roof_${kind}`, "awningPale"],
    works: (rng) => STALLS[name](rng),
    // farm.ts turns its hen and horse on the diagonal: turned back, never seen end on
    emblem: () => kind === "henhouse" || kind === "stable" ? turned(old.emblem(), Math.PI / 4) : (own ?? old).emblem(),
    ...FARM_OWN[name],
  };
}

function part(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const kind = String(params.kind), v = lookOf(ctx.seed), rng = rngOf(ctx.seed);
  if (kind === "wheat" || kind === "grove") return yard(kind, shape, v, rng);
  if (kind === "garden") return garden(Number(params.part ?? 0), rng);
  // a tile on its own: the trade's end when signed, else its stall
  const trade = farmSlim(kind, params);
  if (!trade) return farm2.generate(params, shape, ctx);
  return slimCell(trade, params.sign === true ? 0 : 4, shape, ctx.seed, v, params);
}

/** The awnings of the three new houses (those of the others are farm.ts's roofs). */
const ROOFS = { goat: "#8a6a4a", sheep: "#8a5a78", reaper: "#c9962f" };

export const farmHouses: BuildingArchetype = {
  id: "farmHouses",
  label: "Small pieces of the farm of age 2: a cell of a house, a yard or a garden (kind)",
  defaults: { ...farm2.defaults, album: false, cell: -1, scythe: true },
  palette: {
    ...farm2.palette,
    penLight: "#d8c08c", penGrass: "#a9c968", awningPale: "#ead9ae",
    ...Object.fromEntries(Object.entries(ROOFS).map(([k, c]) => [`roof_${k}`, c])),
    ...GROUP_PALETTE,
    ...FARM_OWN_PALETTE,
  },
  materials: { ...farm2.materials },
  generate,
};
