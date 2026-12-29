/**
 * The "quarters" kit: the growing works and homes of age 6, the research and the storage that go from age 5 to age 6
 * (building/grow/families/quarters6Kinds.ts). An album of tiles as the "research" kit, by quarter and kind. Pure.
 */
import { RESEARCH5_ANNEXES, STORE5_ANNEXES } from "./annexes5.ts";
import { CRAFTS6_ANNEXES, HOMES6_ANNEXES } from "./annexes6.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { CORES_QUARTERS } from "./cores.ts";
import { lookOf } from "./craft.ts";
import { CRAFTS6 } from "./crafts6.ts";
import { CRAFTS6_METAL_HEADS } from "./crafts6MetalHeads.ts";
import { CRAFTS6_POWER_HEADS } from "./crafts6PowerHeads.ts";
import { CRAFTS6_RAIL_HEADS } from "./crafts6RailHeads.ts";
import { ELECTRIC_PALETTE } from "./electricTools.ts";
import { HOMES6 } from "./homes6.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { KITS5_NEW } from "./kits5New.ts";
import { KITS6_NEW } from "./kits6New.ts";
import { fromAlbum } from "./research.ts";
import { RESEARCH5 } from "./research5.ts";
import { RESEARCH5_HEADS } from "./research5Heads.ts";
import { RESEARCH6_HEADS } from "./research6Heads.ts";
import { type Model, type Primitive, tilesFrom } from "./researchTools.ts";
import { STORE5 } from "./store5.ts";
import { STORE5_HEADS } from "./store5Heads.ts";

export const QUARTER_MODELS: Readonly<Record<string, Readonly<Record<string, Model>>>> = {
  craft6: { ...CRAFTS6, ...CRAFTS6_RAIL_HEADS, ...CRAFTS6_POWER_HEADS, ...CRAFTS6_METAL_HEADS, ...CRAFTS6_ANNEXES, ...CORES_QUARTERS.craft6, ...KITS6_NEW.craft6 }, home6: { ...HOMES6, ...HOMES6_ANNEXES, ...CORES_QUARTERS.home6, ...KITS6_NEW.home6 },
  research5: { ...RESEARCH5, ...RESEARCH5_HEADS, ...RESEARCH6_HEADS, ...RESEARCH5_ANNEXES, ...CORES_QUARTERS.research5, ...KITS6_NEW.research5, ...KITS5_NEW.research5 }, store5: { ...STORE5, ...STORE5_HEADS, ...STORE5_ANNEXES, ...CORES_QUARTERS.store5, ...KITS5_NEW.store5 },
};

const TILES = Object.fromEntries(Object.entries(QUARTER_MODELS).map(([of, models]) => [of, tilesFrom(models)]));
/** Tile `i` of a model, over all its drawings. */
export const quarterTile = (of: string, kind: string, i: number, whole = false): Primitive[] => TILES[of]?.(kind, i, whole) ?? [];

export const quarters: BuildingArchetype = {
  id: "quarters",
  label: "Growing quarters of ages 5 and 6 (of, kind)",
  // `count`: the tiles its sheet holds, from `from` on
  defaults: { of: "craft6", kind: "hall6", from: 0, count: 12, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: ELECTRIC_PALETTE,
  materials: {},
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const of = String(params.of), kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1);
    if (cell >= 0) return quarterTile(of, kind, cell, true);
    return fromAlbum(shape.sides, (i) => i + v < Number(params.count) ? quarterTile(of, kind, Number(params.from ?? 0) + i + v) : []);
  },
};
