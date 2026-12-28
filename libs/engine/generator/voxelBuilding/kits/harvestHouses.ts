/**
 * The houses two tiles wide of the harvest trades (slimHouse.ts, their 8 tiles in blockCells.ts): log walls, a stall
 * in its straight walls, the roof of the trade's group. A trade only gives its colours and its things (`HarvestTrade`, the
 * other trades in harvestTrades/). `params.album`: the eight tiles placed whole.
 */
import { albumCell, SLIM_CELL_COUNT, slimShape } from "./blockCells.ts";
import { lookOf } from "./craft.ts";
import { craft2 } from "./craft.ts";
import { openingFrame } from "./craftHouse.ts";
import { COMMON_PALETTE, cornerEnds, type HarvestTrade } from "./harvestTrades/common.ts";
import { turned } from "./hameauOutils.ts";
import { FIBREPICKER } from "./harvestTrades/fibrepicker.ts";
import { FLAXPICKER } from "./harvestTrades/flaxpicker.ts";
import { HUNTER } from "./harvestTrades/hunter.ts";
import { LUMBER } from "./harvestTrades/lumber.ts";
import { ROOTPICKER } from "./harvestTrades/rootpicker.ts";
import { STONEPICKER } from "./harvestTrades/stonepicker.ts";
import { TRAPPER } from "./harvestTrades/trapper.ts";
import type { BuildingArchetype } from "./kit.ts";
import { GROUP_PALETTE, slimCell, type SlimTrade } from "./slimHouse.ts";

export type { HarvestTrade };

// ---------- the tiles ----------

const asSlim = (trade: HarvestTrade): SlimTrade => ({
  kind: trade.kind,
  wall: (how, rng) => trade.wall(how, rng),
  open: (rng, group) => [...openingFrame(group), ...trade.goods(rng)],
  mark: trade.mark,
  corner: cornerEnds,
  awning: [`roof_${trade.kind}`, trade.stripe],
  works: trade.works,
  // its flat things are turned off the diagonal: the camera never sees them edge on
  emblem: () => turned(trade.emblem(), Math.PI / 4),
  ...trade.own,
});

/** The trades by `params.kind`. */
export const HARVEST_TRADES: Record<string, HarvestTrade> = Object.fromEntries([LUMBER, STONEPICKER, HUNTER, TRAPPER, ROOTPICKER, FIBREPICKER, FLAXPICKER].map((t) => [t.kind, t]));

export const harvestHouses: BuildingArchetype = {
  id: "harvestHouses",
  label: "Houses two tiles wide of the harvest trades: a tile of the house (kind)",
  defaults: { ...craft2.defaults, kind: "lumber", album: false, cell: -1 },
  palette: Object.assign(
    { ...craft2.palette, ...COMMON_PALETTE },
    ...Object.values(HARVEST_TRADES).map((t) => t.palette),
    GROUP_PALETTE,
  ),
  materials: { ...craft2.materials },
  generate: (params, shape, ctx) => {
    const trade = asSlim(HARVEST_TRADES[String(params.kind)] ?? LUMBER), v = lookOf(ctx.seed);
    // a tile on its own: the open corner when signed, else the plain tile of these sides
    if (!params.album) return slimCell(trade, params.sign === true ? 0 : 4, shape, ctx.seed, v, params);
    return albumCell(params, shape, ctx, (i) => i < SLIM_CELL_COUNT ? slimCell(trade, i, slimShape(i, shape.layer), ctx.seed, v, params) : []);
  },
};
