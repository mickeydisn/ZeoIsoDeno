/**
 * The stores two tiles wide of ages 1, 2, 3, 4 and 6 (slimHouse.ts, their 8 tiles in blockCells.ts). One archetype per age
 * (`storehouse<age>`), the store by `params.kind` (trades/, one file per age). All albums.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { ATELIER_PALETTE } from "../crafts/trades/walls.ts";
import { albumCell, SLIM_CELL_COUNT, slimShape } from "../houses/blockCells.ts";
import { craft2, lookOf } from "../crafts/craft.ts";
import { craft3 } from "../crafts/craft3.ts";
import type { BuildingArchetype } from "../kit.ts";
import { GROUP_PALETTE, slimCell, type SlimTrade } from "../houses/slimHouse.ts";
import { RESERVE1 } from "./trades/age1.ts";
import { GRANARY, RESERVE2 } from "./trades/age2.ts";
import { BARN, STRONG, TIMBER } from "./trades/age3.ts";
import { MARKET, SALT, WARE } from "./trades/age4.ts";
import { COLD6, RACK6, SILO6 } from "./trades/age6.ts";
import type { StoreTrade } from "./trades/goods.ts";

export type StoreAge = 1 | 2 | 3 | 4 | 6;
export const STORE_TRADES: Readonly<Record<StoreAge, readonly StoreTrade[]>> = { 1: [RESERVE1], 2: [RESERVE2, GRANARY], 3: [TIMBER, STRONG, BARN], 4: [MARKET, SALT, WARE], 6: [RACK6, COLD6, SILO6] };

const NONE = (): Primitive[] => [];
/** A store's bays are always open: its straight walls are the same as its ends. */
const asSlim = (t: StoreTrade): SlimTrade => ({ corner: NONE, awning: ["linen", "linen"], works: NONE, emblem: NONE, open: (rng, group) => t.wall("window", rng, group), stall: (rng) => t.wall("window", rng, t.roof), ...t });

function storehouse(age: StoreAge): BuildingArchetype {
  const base = age < 3 ? craft2 : craft3, trades = Object.fromEntries(STORE_TRADES[age].map((t) => [t.kind, asSlim(t)])), first = STORE_TRADES[age][0];
  return {
    id: `storehouse${age}`,
    label: `Stores two tiles wide of age ${age}: a tile of the building (kind)`,
    defaults: { ...craft2.defaults, kind: first.kind, album: false, cell: -1 },
    palette: Object.assign({}, base.palette, ATELIER_PALETTE, GROUP_PALETTE, ...STORE_TRADES[age].map((t) => t.palette)),
    materials: { ...base.materials },
    generate: (params, shape, ctx) => {
      const trade = trades[String(params.kind)] ?? trades[first.kind], v = lookOf(ctx.seed);
      if (!params.album) return slimCell(trade, params.sign === true ? 0 : 4, shape, ctx.seed, v, params);
      return albumCell(params, shape, ctx, (i) => i < SLIM_CELL_COUNT ? slimCell(trade, i, slimShape(i, shape.layer), ctx.seed, v, params) : []);
    },
  };
}

export const storehouse1 = storehouse(1);
export const storehouse2 = storehouse(2);
export const storehouse3 = storehouse(3);
export const storehouse4 = storehouse(4);
export const storehouse6 = storehouse(6);
export const STOREHOUSES: Readonly<Record<StoreAge, BuildingArchetype>> = { 1: storehouse1, 2: storehouse2, 3: storehouse3, 4: storehouse4, 6: storehouse6 };
