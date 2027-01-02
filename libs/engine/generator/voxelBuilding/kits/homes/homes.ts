/**
 * The "homes" kit: the growing homes, ages 1 to 5 (building/grow/quarters/home1.json, home5.json): the hamlet of huts, timber houses, the
 * half-timbered family, the city of stone, the town of brick and iron. An album of tiles as the "research" kit. Pure.
 */
import { HOMES5_ANNEXES } from "./age5/annexes5.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { CORES_HOMES } from "../quarters/cores.ts";
import { lookOf } from "../crafts/craft.ts";
import { HOMES1 } from "./homes1.ts";
import { HOMES2 } from "./homes2.ts";
import { HOMES3 } from "./homes3.ts";
import { HOMES4 } from "./homes4.ts";
import { HOMES5, HOMES5_PALETTE } from "./age5/homes5.ts";
import { HOMES5_NEW } from "./age5/homes5New.ts";
import { homeGround } from "./homesGrounds.ts";
import { HOMES_HEADS } from "./homesHeads.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { fromAlbum } from "../research/research.ts";
import { TREES } from "../research/researchGrounds.ts";
import { type Model, type Primitive, tilesFrom } from "../research/researchTools.ts";

export const HOME_MODELS: Record<string, Model> = { ...HOMES1, ...HOMES3, ...HOMES2, ...HOMES4, ...HOMES_HEADS, ...HOMES5, ...HOMES5_ANNEXES, ...CORES_HOMES, ...HOMES5_NEW, trees: { w: 1, d: 1, parts: TREES }, ...Object.fromEntries([1, 2, 3, 4].map((a) => [`ground${a}`, homeGround(a)])) };

/** Tile `i` of a model. */
export const homeTile = tilesFrom(HOME_MODELS);

const WOOD = /^(bark|cut|wood|oak|log)/, STONE = /^(stone|foot|sett|honey|cream)/;
export const homes: BuildingArchetype = {
  id: "homes",
  label: "Growing homes, ages 1 to 5 (kind)",
  // `fixed`: `cell` is that drawing, whatever the look (core/placed/decor.ts)
  // `count`: the tiles its sheet holds, from `from` on (the tall houses of age 5: twelve)
  defaults: { kind: "house3", from: 0, count: 24, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: HOMES5_PALETTE,
  materials: Object.fromEntries(Object.keys(HOMES5_PALETTE).filter((r) => WOOD.test(r) || STONE.test(r)).map((r) => [r, WOOD.test(r) ? "wood" : "rock"])),
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1), size = HOME_MODELS[kind]?.w ?? 1;
    if (cell >= 0) return homeTile(kind, size > 1 || params.fixed ? cell : cell + v, true);
    return fromAlbum(shape.sides, (i) => i + v >= Number(params.count) ? [] : homeTile(kind, Number(params.from ?? 0) + i + v));
  },
};
