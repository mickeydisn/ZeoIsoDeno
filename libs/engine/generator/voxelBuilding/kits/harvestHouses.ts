/**
 * Small houses for the harvest trades, in the style of the farm of age 2 (farm.ts): cells of a house with a hip roof, one open
 * corner for the work, neighbours joining into one roof. A trade only gives its roof, its colours and its things
 * (`HarvestTrade`, the other trades in harvestTrades/). `params.album`: the four cells of a block placed whole (blockCells.ts),
 * as the harvest camp of age 1 draws them (grow/harvest1Graph.ts).
 */
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import { albumCell, blockShape } from "./blockCells.ts";
import { lookOf } from "./craft.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rod } from "./camp.ts";
import { craft2 } from "./craft.ts";
import { gableEnd, openingFrame, roof } from "./craftHouse.ts";
import { blade, COMMON_PALETTE, cornerEnds, floor, type HarvestTrade, log, logWall, mast, pent, thatch, woodpile } from "./harvestTrades/common.ts";
import { box, cyl, moved, type Rng } from "./hameauOutils.ts";
import { FIBREPICKER } from "./harvestTrades/fibrepicker.ts";
import { FLAXPICKER } from "./harvestTrades/flaxpicker.ts";
import { HUNTER } from "./harvestTrades/hunter.ts";
import { ROOTPICKER } from "./harvestTrades/rootpicker.ts";
import { STONEPICKER } from "./harvestTrades/stonepicker.ts";
import { TRAPPER } from "./harvestTrades/trapper.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

export type { HarvestTrade };

// ---------- the lumberjack ----------

/** The chopping stump with its axe stuck in it. */
const stumpAxe = (x: number, y: number): Primitive[] => [
  cyl("bark", 0.16, 0.24, x, y, 0, 10, 0.14), cyl("cut", 0.13, 0.012, x, y, 0.24, 10), cyl("ring", 0.07, 0.016, x, y, 0.24, 10),
  box("iron", 0.17, 0.05, 0.13, x - 0.01, y, 0.25), box("ironHi", 0.035, 0.055, 0.15, x - 0.1, y, 0.24),
  rod([x + 0.03, y, 0.34], [x + 0.3, y - 0.04, 0.66], 0.028, 0.022, "polePale", 6),
];

/** Split billets thrown down: wedges of bark and pale wood. */
const billets = (at: [number, number, number][]): Primitive[] =>
  at.flatMap(([x, y, a]) => {
    const dx = Math.cos(a) * 0.1, dy = Math.sin(a) * 0.1;
    return [...log([x - dx, y - dy, 0.05], [x + dx, y + dy, 0.05], 0.05), rod([x - dx, y - dy, 0.085], [x + dx, y + dy, 0.085], 0.03, 0.03, "cut", 5)];
  });

export const LUMBER: HarvestTrade = {
  kind: "lumber",
  palette: { roof_lumber: "#c3a052", thatchLight: "#d9bb6c", thatchDark: "#8f7238", thatchCrown: "#cfae5c", sawdust: "#b59468" },
  wall: logWall,
  goods: (rng) => {
    const out: Primitive[] = [];
    // the store of logs, end on, filling the bay
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 6 - (row % 2); i++) {
        const x = -0.35 + i * 0.14 + (row % 2) * 0.07, z = 0.07 + row * 0.12;
        out.push(...log([x, -0.5 - rng() * 0.04, z], [x, -0.34, z], 0.066));
      }
    }
    return out;
  },
  works: (rng) => {
    const out: Primitive[] = [floor("sawdust"), ...pent("roof_lumber", "thatchLight", rng)];
    out.push(...woodpile(-0.03, 0.22, 6, 4, 0.34));
    out.push(...stumpAxe(-0.22, -0.4), ...billets([[0.12, -0.46, 0.5], [0.24, -0.33, 1.7], [0.1, -0.28, -0.4], [-0.45, -0.22, 1.2]]));
    for (let i = 0; i < 10; i++) out.push(box("cut", 0.04, 0.025, 0.012, -0.5 + rng() * 0.85, -0.55 + rng() * 0.45, 0.026, rng() * 3));
    return out;
  },
  emblem: () => [
    ...mast(),
    // a great felling axe on its mast
    rod([-0.3, 0.3, 1.9], [0.22, -0.22, 2.34], 0.035, 0.035, "polePale", 6),
    blade("iron", 0.04, [[0.17, 2.34], [0.29, 2.42], [0.5, 2.3], [0.44, 2.02], [0.27, 2.2]]),
    blade("ironHi", 0.045, [[0.46, 2.323], [0.5, 2.3], [0.44, 2.02], [0.405, 2.056]]),
  ],
  roofTop: (_params, shape) => thatch(shape, "thatchDark", "thatchLight", "thatchCrown"),
};

// ---------- the cell ----------

/**
 * A cell of a harvest trade's house. `params.sign`: the open corner; with `params.emblem` it also carries the
 * mark over the block, at its (+x, +y) corner.
 */
export function harvestCell(trade: HarvestTrade, params: ParamTree, shape: TileShape, ctx: KitContext, v: number): Primitive[] {
  let s = ctx.seed | 0;
  const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
  const { kind } = trade;
  const out: Primitive[] = [];
  const outer = [0, 1, 2, 3].filter((n) => isOuter(shape.sides[n]));
  const q = [0, 1, 2, 3].find((n) => outer.includes(n) && outer.includes((n + 3) % 4)) ?? outer[0] ?? 0;
  const on = (prims: Primitive[], side: number) => prims.map((p) => turnPrim(p, side));
  if (params.sign === true) {
    out.push(box("base", 1, 1, 0.02, 0, 0, 0));
    for (let n = 0; n < 4; n++) if (!outer.includes(n)) out.push(...on(trade.wall("blank", rng), n));
    // the gables that close the neighbours' roof, and their rafters
    const end = gableEnd(`wall_${kind}`) as HullPrim;
    const other: Primitive = { ...end, planes: end.planes.map(([a, b, c, d]) => [b, a, c, d] as [number, number, number, number]) };
    out.push(...on([end, other, rod([0.43, -0.53, 1.19], [0.43, 0.5, 1.73], 0.05, 0.05, "post", 4), rod([-0.53, 0.43, 1.19], [0.5, 0.43, 1.73], 0.05, 0.05, "post", 4)], q));
    out.push(...on(trade.works(rng), q));
    if (params.emblem === true) out.push(...moved(trade.emblem(), 0.5, 0.5));
    return out;
  }
  for (const n of outer) {
    if (shape.sides[n] === "door") out.push(...on(trade.wall("door", rng), n));
    else if (v === 0) out.push(...on([...openingFrame(kind), ...trade.goods(rng)], n));
    else out.push(...on(trade.wall(v === 1 ? "window" : "blank", rng), n));
  }
  // corner c lies between sides c and c - 1: side 0 and side 3 make the (-, -) one
  for (let n = 0; n < 4; n++) if (outer.includes(n) && outer.includes((n + 3) % 4)) out.push(...on(cornerEnds(), n));
  out.push(...roof(params, shape, 1, ctx.seed, 0.03, `roof_${kind}`), ...trade.roofTop(params, shape));
  return out;
}

/** The trades by `params.kind`. */
export const HARVEST_TRADES: Record<string, HarvestTrade> = Object.fromEntries([LUMBER, STONEPICKER, HUNTER, TRAPPER, ROOTPICKER, FIBREPICKER, FLAXPICKER].map((t) => [t.kind, t]));

export const harvestHouses: BuildingArchetype = {
  id: "harvestHouses",
  label: "Small houses of the harvest trades: a cell of the house (kind)",
  defaults: { ...craft2.defaults, kind: "lumber", album: false, cell: -1 },
  palette: Object.assign(
    { ...craft2.palette, ...COMMON_PALETTE },
    ...Object.values(HARVEST_TRADES).map((t) => ({ ...t.palette, [`wall_${t.kind}`]: "#6b4a30" })),
  ),
  materials: { ...craft2.materials },
  generate: (params, shape, ctx) => {
    const trade = HARVEST_TRADES[String(params.kind)] ?? LUMBER;
    if (!params.album) return harvestCell(trade, params, shape, ctx, Number(params.look ?? 0));
    return albumCell(params, shape, ctx, (i) => i < 4 ? harvestCell(trade, { ...params, sign: i === 0, emblem: i === 0 }, blockShape(i, shape.layer), ctx, lookOf(ctx.seed)) : []);
  },
};
