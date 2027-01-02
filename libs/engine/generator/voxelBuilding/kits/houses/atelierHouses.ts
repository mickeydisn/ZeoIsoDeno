/**
 * The houses two tiles wide of the workshops of ages 2, 3, 4 and 6 (slimHouse.ts, their 8 tiles in blockCells.ts). One
 * archetype per age (`atelier2`, `atelier3`, `atelier4`, `atelier6`), the trade by `params.kind` (atelierTrades/, one file each). Kits are
 * `atelier<age>_<kind>`, all albums.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { albumCell, SLIM_CELL_COUNT, slimShape } from "./blockCells.ts";
import { craft2, lookOf } from "../crafts/craft.ts";
import { craft3 } from "../crafts/craft3.ts";
import { openingFrame } from "../crafts/craftHouse.ts";
import { ATELIER_PALETTE, type AtelierTrade, floor, groundWall, upperWall } from "../crafts/trades/walls.ts";
import { CARPENTER } from "../crafts/trades/carpenter.ts";
import { FORGE } from "../crafts/metalTrades/forge.ts";
import { ROPEWALK } from "../crafts/trades/ropewalk.ts";
import { LOOM } from "../crafts/trades/loom.ts";
import { STONECUTTER } from "../crafts/trades/stonecutter.ts";
import { GRINDER } from "../crafts/metalTrades/grinder.ts";
import { ENGRAVER } from "../crafts/metalTrades/engraver.ts";
import { KILN } from "../crafts/metalTrades/kiln.ts";
import { TARPIT } from "../crafts/trades/tarpit.ts";
import { SMELTER2 } from "../crafts/metalTrades/smelter2.ts";
import { SMELTER3 } from "../crafts/metalTrades/smelter3.ts";
import { SHARPENER } from "../crafts/metalTrades/sharpener.ts";
import { BAKERY } from "../crafts/trades/bakery.ts";
import { ALCHEMIST } from "../crafts/trades/alchemist.ts";
import { FRAMER } from "../crafts/trades/framer.ts";
import { groundFloor, marquee, quoins } from "../crafts/trades/industry.ts";
import { SEEDHOUSE } from "../crafts/trades/seed4.ts";
import { MINESMITHY } from "../crafts/metalTrades/smith4.ts";
import { TOOLSHOP } from "../crafts/trades6/power6.ts";
import { CRUSHER } from "../crafts/trades6/crusher6.ts";
import { HOTHOUSE } from "../crafts/trades6/glass6.ts";
import { MILKING } from "../crafts/trades6/milk6.ts";
import { CRAFTS4_PALETTE } from "../crafts/crafts4Tools.ts";
import { ELECTRIC_PALETTE } from "../quarters/electricTools.ts";
import { cyl } from "../drawing/hameauOutils.ts";
import type { BuildingArchetype } from "../kit.ts";
import type { Material } from "../../model/materials.ts";
import { GROUP_PALETTE, slimCell, type SlimTrade } from "./slimHouse.ts";
import { PROFILE } from "./slimRoofs.ts";

export type { AtelierTrade };

export const ATELIER2_TRADES: Record<string, AtelierTrade> = Object.fromEntries([CARPENTER, ROPEWALK, LOOM, STONECUTTER, GRINDER, ENGRAVER, KILN, TARPIT, SMELTER2].map((t) => [t.kind, t]));
export const ATELIER3_TRADES: Record<string, AtelierTrade> = Object.fromEntries([FORGE, SMELTER3, BAKERY, ALCHEMIST, FRAMER, SHARPENER].map((t) => [t.kind, t]));
export const ATELIER4_TRADES: Record<string, AtelierTrade> = Object.fromEntries([SEEDHOUSE, MINESMITHY].map((t) => [t.kind, t]));
export const ATELIER6_TRADES: Record<string, AtelierTrade> = Object.fromEntries([TOOLSHOP, CRUSHER, HOTHOUSE, MILKING].map((t) => [t.kind, t]));

/** The workshops of ages 4 and 6 say all their walls themselves (crafts/trades/city4.ts, electric6.ts). */
type Age = 2 | 3 | 4 | 6;
/** The colours and the materials an age adds to those of the workshops before it. */
const OF_AGE: Partial<Record<Age, { palette: Record<string, string>; materials: Record<string, Material> }>> = {
  4: { palette: CRAFTS4_PALETTE, materials: { clinker: "brickwork", clinkerB: "brickwork", ochreS: "masonry", verd: "zinc", verdB: "zinc", verdC: "zinc", skyG: "glass", skyGB: "glass", pane4: "glass", lit4: "lit" } },
  6: { palette: ELECTRIC_PALETTE, materials: { shell6: "plaster", cop6: "metal", cop6B: "metal", glass6: "glass", glass6B: "glass", glass6C: "glass", lit6: "lit" } },
};

/** A post of the group at an outer corner (-x, -y). */
const corner = (t: AtelierTrade): Primitive[] => {
  const top = 1 + (PROFILE[t.group].lift ?? 0);
  return t.group === "brick3" || t.group === "iron3" ? quoins("cut", "cutTop", top) : [cyl(t.group === "stone2" ? "cutPale" : "beamDark", 0.085, top, -0.45, -0.45, 0, 4)];
};

const asSlim = (t: AtelierTrade, age: Age): SlimTrade => ({
  kind: t.kind,
  roof: t.group,
  wall: (how, rng) => groundWall(t.group, how, rng),
  upper: age === 3 ? () => upperWall(1 + (PROFILE[t.group].lift ?? 0)) : undefined,
  open: (rng, group) => age === 3 ? groundFloor("cut", "bay", t.goods(rng)) : [...openingFrame(group), ...t.goods(rng)],
  stall: age === 3 ? (rng) => [...groundFloor("cut", "bay"), floor("trodden"), ...t.works(rng), ...marquee(`tint_${t.kind}`)] : undefined,
  mark: t.mark,
  corner: () => corner(t),
  awning: [`tint_${t.kind}`, "linen"],
  works: (rng) => [floor("trodden"), ...t.works(rng)],
  emblem: () => [],
  ...t.own,
});

function atelier(age: Age, trades: Record<string, AtelierTrade>, first: string): BuildingArchetype {
  const base = age === 2 ? craft2 : craft3;
  return {
    id: `atelier${age}`,
    label: `Houses two tiles wide of the workshops of age ${age}: a tile of the house (kind)`,
    defaults: { ...craft2.defaults, kind: first, album: false, cell: -1 },
    palette: Object.assign({}, base.palette, OF_AGE[age]?.palette, ATELIER_PALETTE, ...Object.values(trades).map((t) => t.palette), GROUP_PALETTE),
    materials: { ...base.materials, ...OF_AGE[age]?.materials },
    generate: (params, shape, ctx) => {
      const trade = asSlim(trades[String(params.kind)] ?? trades[first], age), v = lookOf(ctx.seed);
      if (!params.album) return slimCell(trade, params.sign === true ? 0 : 4, shape, ctx.seed, v, params);
      return albumCell(params, shape, ctx, (i) => i < SLIM_CELL_COUNT ? slimCell(trade, i, slimShape(i, shape.layer), ctx.seed, v, params) : []);
    },
  };
}

export const atelier2 = atelier(2, ATELIER2_TRADES, "carpenter");
export const atelier3 = atelier(3, ATELIER3_TRADES, "forge");
export const atelier4 = atelier(4, ATELIER4_TRADES, "seed4");
export const atelier6 = atelier(6, ATELIER6_TRADES, "power6");
