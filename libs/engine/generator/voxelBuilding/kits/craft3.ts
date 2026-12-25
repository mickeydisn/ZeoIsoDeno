/**
 * The "craft3" kit: the parts of the workshop court of age 3 (the growing building grow_craft3, "La manufacture"), the
 * big sister of the age 2 court (craftHouse.ts): a ground floor of cut stone or brick, a half-timbered floor above, a
 * roof of one tint per trade, brick chimneys, iron and copper fittings. The trades' big objects are those of the single
 * buildings of age 3 (kits/bourg.ts, the forge and the copper bloomery), drawn at a tile's scale.
 */
import { sub, subRng } from "../../../asset/voxelEnv/params.ts";
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rock, rod } from "./camp.ts";
import { bourg, breadOven, chimney, copperStill, liftTripod, wallBeams, wallFrame, windowAt } from "./bourg.ts";
import { craft2, lookOf } from "./craft.ts";
import { decor, gableEnd, mug, roof, wellCanopy } from "./craftHouse.ts";
import { beam, wheel } from "./forgedParts.ts";
import { bloomery } from "./forgedKilns.ts";
import { hearthForge } from "./forgedWorks.ts";
import { barrel, box, cyl, grown, heap, moved, sack, type Rng } from "./hameauOutils.ts";
import { vial, VIALS } from "./hameauLot3.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

/** Heights: the stone floor, and where the walls stop under the roof. */
const STONE = 0.74, TOP = 1.4;
/** The ground of a forged building (its foot), left out: the cell has its own. */
const FOOT = /^w(Slab|SlabB|SlabHi|Dust)$/;

/** A forged single building without its foot, `k` times its size, its floor on the ground. */
const forged = (prims: Primitive[], k: number): Primitive[] => moved(grown(prims.filter((p) => !FOOT.test(p.role)), k), 0, 0, -0.1 * k);
/** A piece of a single building drawn round (x, y), brought to the middle of the cell and scaled. */
const piece = (prims: Primitive[], x: number, y: number, k: number, to = -0.14): Primitive[] => moved(grown(moved(prims, -x, -y), k), to, to);

const ingots = (x: number, y: number, role: string): Primitive[] =>
  [[-0.11, 0], [0.11, 0], [0, 0.075]].map(([d, z]) => box(role, 0.19, 0.12, 0.07, x + d, y, z));
const loaves = (x: number, y: number, z: number, rng: Rng): Primitive[] => [-0.2, 0, 0.2].map((d) => rock("bread", x + d, y, z + 0.04, 0.085, 0.065, 0.055, rng, 0.08, 0));
const beamStack = (x: number, y: number): Primitive[] =>
  [[-0.09, 0], [0.09, 0], [0, 0.13]].map(([d, z]) => box(z ? "woodNewB" : "woodNew", 0.62, 0.14, 0.13, x, y + d, z));

interface Trade {
  wall: string;
  roof: string;
  /** In the wide workshop door (along N, in front of y = -0.46). */
  door(rng: Rng): Primitive[];
  /** The open corner's big object, round (-0.14, -0.14). */
  works(rng: Rng): Primitive[];
  /** Above the roofs, round (0, 0), from z = 1.4: small. */
  emblem(rng: Rng): Primitive[];
}

/** The emblems' brick stack. */
const stackOf = (h: number, rng: Rng, lit = false): Primitive[] => chimney(0, 0, TOP, h, rng, lit);

const TRADES: Record<string, Trade> = {
  smelter: {
    wall: "brickWall", roof: "#9c5434",
    door: (rng) => [...ingots(-0.2, -0.6, "copper"), ...heap(["wCopper", "wRustHi"], 0.24, -0.6, 0.16, 0.11, 8, 0.1, 0.2, rng)],
    works: (rng) => [...piece(forged(bloomery(rng, 0.6, "wCopper"), 1), 0, 0, 0.5, -0.1), ...ingots(0.24, -0.36, "copper"), ...ingots(-0.36, 0.26, "copper")],
    emblem: (rng) => [...stackOf(1.05, rng, true), cyl("copper", 0.24, 0.07, 0, 0, TOP + 0.75, 4)],
  },
  alchemist: {
    wall: "stoneWall", roof: "#4f7468",
    door: () => [box("plank", 0.7, 0.2, 0.04, 0, -0.6, 0.32), ...[-0.3, 0.3].map((x) => box("woodDark", 0.05, 0.16, 0.32, x, -0.6, 0)), ...VIALS.flatMap((r, i) => vial(r, -0.23 + i * 0.155, -0.6, 0.36, 0.95))],
    works: () => [
      ...piece(copperStill(), 0.35, 0.15, 0.95),
      box("plank", 0.5, 0.22, 0.04, -0.14, 0.24, 0.5), ...[-0.36, 0.08].map((x) => box("woodDark", 0.05, 0.18, 0.5, x, 0.24, 0)), ...VIALS.flatMap((r, i) => vial(r, -0.32 + i * 0.12, 0.24, 0.54, 1.2)),
    ],
    // a copper dome and its green vapour
    emblem: (rng) => [
      box("brick", 0.34, 0.34, 0.6, 0, 0, TOP), { shape: "lathe", sides: 10, role: "copper", pos: [0, 0, TOP + 0.6], profile: [[0.22, 0], [0.19, 0.14], [0.09, 0.23], [0.04, 0.34], [0, 0.36]] },
      ...[0, 1].map((i) => rock("smokeG", 0.04 * i, 0, TOP + 1.08 + i * 0.18, 0.08 + i * 0.03, 0.08 + i * 0.03, 0.07, rng, 0.2, 0)),
    ],
  },
  forge: {
    wall: "stoneWall", roof: "#47525f",
    door: (rng) => [box("wStoneB", 0.34, 0.14, 0.22, -0.2, -0.6, 0), box("ember", 0.24, 0.1, 0.03, -0.2, -0.6, 0.22), box("wIron", 0.12, 0.1, 0.2, 0.22, -0.6, 0), box("wPlate", 0.32, 0.14, 0.09, 0.22, -0.6, 0.2), ...heap(["ironHi", "ironBar"], 0.02, -0.66, 0.08, 0.05, 5, 0.06, 0.07, rng)],
    works: (rng) => piece(forged(hearthForge(rng, 0.6), 1), -0.1, 0, 0.4, -0.04),
    emblem: (rng) => [...stackOf(0.85, rng), box("post", 0.5, 0.05, 0.05, -0.3, 0, TOP + 0.55), box("wIron", 0.2, 0.09, 0.09, -0.52, 0, TOP + 0.4)],
  },
  framer: {
    wall: "brickWall", roof: "#86443a",
    door: () => [...beamStack(-0.04, -0.66), box("woodCut", 0.02, 0.34, 0.1, 0.29, -0.66, 0.02)],
    works: () => [...piece(wallFrame(), 0.62, 0.42, 0.6, -0.1), ...piece(liftTripod(), -0.85, 0.65, 0.85)],
    // the hoist over the ridge, a beam on its rope
    emblem: () => [
      box("post", 0.09, 0.09, 1.0, 0, 0, TOP), box("post", 0.7, 0.07, 0.07, -0.26, 0, TOP + 0.95), rod([-0.02, 0, TOP + 0.6], [-0.3, 0, TOP + 0.95], 0.025, 0.025, "post", 4),
      rod([-0.55, 0, TOP + 0.95], [-0.55, 0, TOP + 0.66], 0.012, 0.012, "rope", 4), box("woodNew", 0.11, 0.42, 0.1, -0.55, 0, TOP + 0.56),
    ],
  },
  bakery: {
    wall: "stoneWall", roof: "#c28a3e",
    door: (rng) => [box("plank", 0.7, 0.22, 0.04, 0, -0.62, 0.3), ...[-0.3, 0.3].map((x) => box("woodDark", 0.05, 0.18, 0.3, x, -0.62, 0)), ...loaves(0, -0.62, 0.34, rng), sack("flour", 0.3, -0.64, 0, 0.17, rng)],
    works: (rng) => [
      ...piece(breadOven(rng), 0.92, -0.55, 0.88),
      sack("flour", -0.46, 0.28, 0, 0.2, rng), sack("flourB", -0.24, 0.34, 0, 0.16, rng),
      box("plank", 0.22, 0.5, 0.04, 0.3, -0.2, 0.3), box("woodDark", 0.16, 0.42, 0.3, 0.3, -0.2, 0), ...[-0.36, -0.2, -0.04].map((y) => rock("bread", 0.3, y, 0.39, 0.08, 0.06, 0.055, rng, 0.08, 0)),
    ],
    emblem: (rng) => stackOf(0.75, rng),
  },
};

// ---------- the walls ----------

/** A gear on its shaft against the upper floor. */
const gear = (x: number): Primitive[] => [...wheel(x, -0.56, 1.06, 0.2, "wIron", "woodDark", { thick: 0.07, spokes: 4, teeth: 8 }), rod([x, -0.5, 1.06], [x, -0.62, 1.06], 0.035, 0.035, "wIronHi", 6), rod([x - 0.3, -0.56, 1.06], [x, -0.56, 1.06], 0.018, 0.018, "wIronHi", 5)];
/** A crane beam with its hook and bale. */
const hoist = (x: number): Primitive[] => [box("woodDark", 0.08, 0.3, 0.08, x, -0.62, 1.3), rod([x, -0.73, 1.3], [x, -0.73, 0.98], 0.012, 0.012, "rope", 4), box("fibre", 0.18, 0.16, 0.14, x, -0.73, 0.86)];

/** One wall along N. `front`: what stands in its wide workshop door; `door`: a house door; else two windows. */
function wall(trade: Trade, front: Primitive[] | null, door: boolean): Primitive[] {
  const out: Primitive[] = [], brick = trade.wall === "brickWall", base = brick ? "brick" : "cut", course = brick ? "brickPale" : "cutTop";
  if (front) {
    // two stone piers, an arch of timber and its iron straps, the dark of the shop behind
    out.push(...[-0.43, 0.43].map((x) => box(base, 0.15, 0.13, STONE, x, -0.45, 0)), box("beam", 1, 0.14, 0.11, 0, -0.45, STONE - 0.11), box("dark", 0.72, 0.03, STONE - 0.11, 0, -0.32, 0));
    out.push(...[-0.3, 0.3].map((x) => box("wIron", 0.05, 0.155, 0.11, x, -0.45, STONE - 0.11)), ...[-0.33, 0.33].map((x) => box("woodDark", 0.035, 0.2, STONE - 0.12, x, -0.4, 0)), ...front);
  } else {
    out.push(box(base, 1, 0.11, STONE, 0, -0.45, 0));
    if (door) out.push(box("woodDark", 0.42, 0.03, 0.66, 0, -0.51, 0), box(course, 0.56, 0.05, 0.07, 0, -0.51, 0.66), box("wIron", 0.36, 0.02, 0.04, 0, -0.53, 0.2), box("wIron", 0.36, 0.02, 0.04, 0, -0.53, 0.46));
    else out.push(...[-0.24, 0.24].flatMap((x) => windowAt(x, -0.5, 0.24, [0, -1], 0.17, 0.28)));
  }
  // a plinth course, and a band where nothing opens
  if (!front) out.push(...(door ? [0.02] : [0.02, 0.6]).map((z) => box(course, 1.01, 0.125, 0.045, 0, -0.45, z)));
  // the timber floor above, jettied a little
  out.push(box("plaster", 1, 0.11, TOP - STONE, 0, -0.47, STONE), box("beam", 1.02, 0.17, 0.08, 0, -0.47, STONE));
  out.push(...wallBeams([-0.5, -0.525], [0.5, -0.525], [0, -1], STONE + 0.08, TOP - STONE - 0.08, 0.5));
  out.push(...windowAt(front ? -0.22 : 0, -0.56, 0.94, [0, -1], 0.19, 0.25));
  return out;
}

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
  const side = (s: number, front: Primitive[] | null, door = false) => wall(trade, front, door).map((p) => turnPrim(p.role === "plaster" ? { ...p, role } : p, s));
  const q = [0, 1, 2, 3].find((s) => outer.includes(s) && outer.includes((s + 3) % 4)) ?? (outer[0] ?? 0);
  if (params.sign === true) {
    const out: Primitive[] = paving();
    for (let n = 0; n < 4; n++) if (!outer.includes(n)) out.push(...side(n, null));
    // the neighbours' roof closed where the corner has none: the end of craftHouse.ts, raised to these walls
    const low = gableEnd(role) as HullPrim, dz = TOP - 1;
    const end: HullPrim = { ...low, planes: low.planes.map(([a, b, c, d]) => [a, b, c, d + c * dz] as [number, number, number, number]) };
    const other: HullPrim = { ...end, planes: end.planes.map(([a, b, c, d]) => [b, a, c, d] as [number, number, number, number]) };
    const rafters = [rod([0.43, -0.53, 1.19 + dz], [0.43, 0.5, 1.73 + dz], 0.05, 0.05, "beam", 4), rod([-0.53, 0.43, 1.19 + dz], [0.5, 0.43, 1.73 + dz], 0.05, 0.05, "beam", 4)];
    out.push(...[end, other, ...rafters].map((p) => turnPrim(p, q)));
    // the emblem stands in the middle of the block, on the roofs
    out.push(...[...trade.works(rng), ...moved(trade.emblem(rng), 0.5, 0.5)].map((p) => turnPrim(p, q)));
    return out;
  }
  const out: Primitive[] = [];
  for (const s of outer) {
    const door = shape.sides[s] === "door" || (v === 1 && s === (outer.includes(0) ? 0 : outer.includes(3) ? 3 : outer[0]));
    out.push(...side(s, door || v === 1 ? null : trade.door(rng), door));
    // a wall only comes with two units: a crane beam on one look, the gear and its shaft on the other
    if (outer.length === 1 && v !== 1) out.push(...(v === 0 ? hoist(0.26) : gear(0.24)).map((p) => turnPrim(p, s)));
  }
  out.push(...roof(params, shape, TOP, ctx.seed, 0.02, `roof_${kind}`));
  return out;
}

// ---------- the single tiles ----------

/** The guild's sign: a gear and a hammer on a board, hung from its post. */
const guildSign = (x: number, y: number): Primitive[] => [
  box("woodDark", 0.08, 0.08, 1.5, x, y, 0), box("wIron", 0.42, 0.04, 0.04, x - 0.16, y, 1.42), box("wSawn", 0.34, 0.05, 0.3, x - 0.22, y, 1.0),
  ...wheel(x - 0.22, y - 0.04, 1.15, 0.09, "wIron", "wIron", { thick: 0.03, spokes: 4, teeth: 8 }),
];

/** The court's heart: the slate-roofed well, the bell on its post, the guild's sign. */
function heart(): Primitive[] {
  const slate = (p: Primitive): Primitive => p.role === "roof" || p.role === "roof_carpenter" ? { ...p, role: p.role === "roof" ? "slate" : "slateB" } : p.role === "stonePale" ? { ...p, role: "cut" } : p;
  const out: Primitive[] = [...paving(), ...moved(wellCanopy().map(slate), 0, -0.06)];
  const x = 0.52, y = 0.46;
  out.push(box("cut", 0.24, 0.24, 0.3, x, y, 0), box("beam", 0.1, 0.1, 1.7, x, y, 0.3), box("beam", 0.38, 0.06, 0.06, x - 0.14, y, 1.86), rod([x - 0.28, y, 1.86], [x - 0.28, y, 1.72], 0.012, 0.012, "wIron", 4));
  out.push({ shape: "lathe", sides: 10, role: "copper", pos: [x - 0.28, y, 1.5], profile: [[0.14, 0], [0.12, 0.06], [0.08, 0.16], [0.03, 0.22], [0, 0.23]] }, box("slate", 0.26, 0.26, 0.07, x, y, 2.0));
  out.push(...guildSign(-0.5, 0.52), ...barrel(0.5, -0.46, 0.32, 0.12));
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
