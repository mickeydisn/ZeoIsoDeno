/**
 * The farm of age 2 in small pieces placed whole, in the style of the harvest houses (harvestHouses.ts). The harvest camp
 * of age 1 draws its nursery and its grove with it, as albums (`params.album`, blockCells.ts). The parameter `kind` names
 * the part:
 * goat, sheep, reaper and the houses of farm.ts (kitchen, smokehouse, henhouse, stable, nursery): a cell of a 2x2 house,
 *   three roofed cells and one open corner (`sign`); neighbouring houses join into one roof.
 * wheat, grove: a cell of a yard where things are planted (walkable, sown), 2x2 or 1x2; its outer sides are ragged.
 * garden: path-side decor, `part` 0 the 1x1 piece, 1 and 2 the two cells of the 1x2 piece (along x, seen from -y).
 */
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import { albumCell, blockShape, FIELD_SHAPES, fieldShape } from "./blockCells.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rock, rod } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { houseCell, openingFrame, stool } from "./craftHouse.ts";
import { farm2 } from "./farm.ts";
import { fence, goat, hay, sheep, stook, trough } from "./farmThings.ts";
import { box, cyl, grown, moved, turned, type Rng } from "./hameauOutils.ts";
import { wateringCan } from "./harvest.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

/** The cells of a house block, in its own frame: the open corner at (0, 0), the door on the cell beside it (side N). */
export const HOUSE_BLOCK = [
  { x: 0, y: 0, sign: true },
  { x: 1, y: 0, door: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
] as const;

/**
 * Where the open corner of a 2x2 block goes, best first (the camera looks from -x and -y): take the first cell whose two
 * outer sides are free of neighbours. `door`: the cell beside it that gets the door, and on which side.
 */
export const SIGN_CORNERS = [
  { x: 0, y: 0, door: { x: 1, y: 0, side: 0 } },
  { x: 1, y: 0, door: { x: 0, y: 0, side: 0 } },
  { x: 0, y: 1, door: { x: 0, y: 0, side: 3 } },
  { x: 1, y: 1, door: { x: 0, y: 1, side: 3 } },
] as const;

/** The cells of the two yard pieces. */
export const YARD_PIECES = { square: [[0, 0], [1, 0], [0, 1], [1, 1]], strip: [[0, 0], [1, 0]] } as const;

const rngOf = (seed: number): Rng => {
  let s = seed | 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
};

// ---------- the three new houses ----------

interface House {
  opening(rng: Rng): Primitive[];
  extra(rng: Rng): Primitive[];
  /** The open corner, its outer sides on -x and -y. */
  works(rng: Rng, params: ParamTree): Primitive[];
  emblem(): Primitive[];
}

const mast = (): Primitive => box("post", 0.11, 0.11, 1.2, 0, 0, 0.9);
/** A small animal on a thin rod over the roof. */
const vane = (animal: Primitive[]): Primitive[] => [box("post", 0.06, 0.06, 1, 0, 0, 0.9), box("woodDark", 0.3, 0.05, 0.04, 0, 0, 1.9), ...moved(turned(grown(animal, 1.05), -Math.PI * 0.25), 0, 0, 1.94)];

/** A fenced pen filling the open corner, its gate on the -y side. */
const pen = (ground: string, rng: Rng): Primitive[] => [
  box(ground, 0.98, 0.98, 0.025, 0, 0, 0),
  ...fence(-0.46, -0.46, -0.2, -0.46, 0.17), ...fence(0.18, -0.46, 0.44, -0.46, 0.17), ...fence(-0.46, -0.46, -0.46, 0.44, 0.17),
  ...Array.from({ length: 5 }, (_, i) => box(i % 3 ? "tuft" : "hayPale", 0.07, 0.035, 0.02, rng() * 0.8 - 0.4, rng() * 0.8 - 0.4, 0.025, rng() * 3)),
];

/** An animal of the pens, larger than in the open so that it reads over the fence. */
const big = (animal: Primitive[], x: number, y: number): Primitive[] => moved(grown(animal, 1.3), x, y, 0.02);

/** The half door of a stall, hay behind it. */
const stall = (rng: Rng): Primitive[] => [
  box("wTimber", 0.84, 0.08, 0.3, 0, -0.45, 0), box("wSawn", 0.86, 0.1, 0.045, 0, -0.45, 0.3),
  ...[-0.24, 0, 0.24].map((x) => box("post", 0.03, 0.02, 0.28, x, -0.5, 0.01)),
  ...hay(-0.2, -0.36, 0.17, 0.5, rng), ...hay(0.18, -0.34, 0.15, 0.44, rng),
];

const HOUSES: Record<string, House> = {
  goat: {
    opening: stall,
    extra: (rng) => [...trough(-0.1, -0.66, 0.5, "hay"), ...hay(0.32, -0.62, 0.12, 0.18, rng)],
    works: (rng) => [
      ...pen("penLight", rng),
      ...big(goat(0, 0, 0.6, "goatBrown"), -0.08, -0.08), ...trough(0.14, 0.34, 0.34, "water"), ...hay(0.32, -0.12, 0.1, 0.14, rng),
    ],
    emblem: () => vane(goat(0, 0, 0, "goatPale")),
  },
  sheep: {
    opening: stall,
    extra: (rng) => [...trough(-0.1, -0.66, 0.5, "water"), ...hay(0.32, -0.62, 0.12, 0.18, rng)],
    works: (rng) => [
      ...pen("penGrass", rng),
      ...big(sheep(0, 0, 0.5, rng), -0.08, -0.08), ...trough(-0.02, 0.34, 0.34, "hay"),
    ],
    emblem: () => vane(sheep(0, 0, 0, () => 0.5)),
  },
  reaper: {
    opening: () => [
      box("wSawn", 0.8, 0.22, 0.05, 0, -0.42, 0.34), ...[-0.28, 0, 0.28].flatMap((x) => stook(x, -0.48, 0.92)),
      ...[-0.18, 0.18].flatMap((x) => moved(stook(x, -0.4, 0.8), 0, 0, 0.39)),
    ],
    extra: (rng) => [...stook(-0.24, -0.66, 0.9), ...hay(0.22, -0.64, 0.14, 0.18, rng)],
    works: (rng, params) => [
      box("stubble", 0.98, 0.98, 0.025, 0, 0, 0),
      // the round threshing floor, the flail and the ears on it
      cyl("stoneMid", 0.32, 0.018, -0.1, -0.12, 0.025, 14), cyl("hayPale", 0.27, 0.006, -0.1, -0.12, 0.043, 14),
      ...Array.from({ length: 16 }, () => box("ear", 0.035, 0.09, 0.02, -0.1 + (rng() - 0.5) * 0.36, -0.12 + (rng() - 0.5) * 0.36, 0.05, rng() * 3)),
      rod([-0.34, -0.2, 0.07], [0.04, -0.1, 0.07], 0.022, 0.022, "wSawn", 5), rod([0.07, -0.1, 0.07], [0.2, 0.01, 0.07], 0.038, 0.038, "woodDark", 6),
      // the sheaves against the walls, the scythe on its post
      ...stook(-0.3, 0.3, 1.3), ...stook(0.02, 0.32, 1.15), ...stook(0.32, -0.3, 1.1),
      // the sower's house (`scythe` false) is the same without it
      ...(params.scythe === false ? [] : [
        box("woodDark", 0.055, 0.055, 0.66, 0.3, 0.12, 0),
        rod([0.14, 0.04, 0], [0.28, 0.08, 0.86], 0.025, 0.025, "wSawn", 5),
        rod([0.28, 0.08, 0.86], [0, 0.04, 0.84], 0.045, 0.025, "wIronHi", 4), rod([0, 0.04, 0.84], [-0.2, 0, 0.68], 0.028, 0.004, "wIronHi", 4),
      ]),
    ],
    // a great sheaf on its mast
    emblem: () => [mast(), box("woodDark", 0.34, 0.34, 0.07, 0, 0, 2.05), ...moved(grown(stook(0, 0, 1), 1.7), 0, 0, 2.12)],
  },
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

// ---------- where two roofs meet ----------

/** Half of the board along the slopes, on side E, from the eave at -y to the middle of the block. */
const HALF: [number, number][] = [[-0.57, 1.14], [-0.06, 1.69], [0.45, 1.93], [0.5, 1.93]];

/** `side`: where the neighbour has another roof. Set on one of the two cells only. */
function seamBoard(side: number, shape: TileShape): Primitive[] {
  return [-1, 1].flatMap((end) => {
    if (!isOuter(shape.sides[(side + (end < 0 ? 3 : 1)) % 4])) return [];
    return HALF.slice(1).map((b, i) => rod([0.5, -end * HALF[i][0], HALF[i][1]], [0.5, -end * b[0], b[1]], 0.06, 0.06, "post", 4))
      .map((p) => turnPrim(p, (side + 3) % 4));
  });
}

// ---------- the kit ----------

function generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  if (!params.album) return part(params, shape, ctx);
  const yardKind = params.kind === "wheat" || params.kind === "grove";
  return albumCell(params, shape, ctx, (i) => {
    // the garden holds its three tiles: the small piece, then the two cells of the long one
    if (params.kind === "garden") return i < 3 ? part({ ...params, part: i }, shape, ctx) : [];
    if (i >= (yardKind ? FIELD_SHAPES.length : 4)) return [];
    return part({ ...params, sign: !yardKind && i === 0 }, yardKind ? fieldShape(i, shape.layer) : blockShape(i, shape.layer), ctx);
  });
}

function part(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const kind = String(params.kind), v = lookOf(ctx.seed), rng = rngOf(ctx.seed);
  if (kind === "wheat" || kind === "grove") return yard(kind, shape, v, rng);
  if (kind === "garden") return garden(Number(params.part ?? 0), rng);
  const house = HOUSES[kind];
  // `seam`: the side (or sides) towards a house of another kind, for a roofed cell
  const seams = params.sign === true || params.seam === undefined ? [] : [params.seam].flat().map(Number).filter((n) => n >= 0);
  const boards = seams.flatMap((n) => seamBoard(n, shape));
  if (!house) return [...farm2.generate(params, shape, ctx), ...boards];
  return [...houseCell(params, shape, ctx, v, {
    kind,
    opening: () => [...openingFrame(kind), ...house.opening(rng)],
    extra: () => house.extra(rng),
    sign: () => [...house.works(rng, params), ...moved(house.emblem(), 0.5, 0.5)],
  }), ...boards];
}

/** Walls and roof of the three new houses. */
const WALLS = { goat: "#a98b66", sheep: "#bdb29a", reaper: "#c2955a" };
const ROOFS = { goat: "#8a6a4a", sheep: "#8a5a78", reaper: "#c9962f" };

export const farmHouses: BuildingArchetype = {
  id: "farmHouses",
  label: "Small pieces of the farm of age 2: a cell of a house, a yard or a garden (kind)",
  defaults: { ...farm2.defaults, album: false, cell: -1, scythe: true },
  palette: {
    ...farm2.palette,
    penLight: "#d8c08c", penGrass: "#a9c968",
    ...Object.fromEntries(Object.entries(WALLS).map(([k, c]) => [`wall_${k}`, c])),
    ...Object.fromEntries(Object.entries(ROOFS).map(([k, c]) => [`roof_${k}`, c])),
  },
  materials: { ...farm2.materials },
  generate,
};
