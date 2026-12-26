/**
 * The "homes" kit: the growing homes, ages 1 to 4 (building/grow/homesKinds.ts): the hamlet of huts, timber houses, the
 * half-timbered family, the city of stone. An album of tiles as the "research" kit. Pure.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { lookOf } from "./craft.ts";
import { HOMES1 } from "./homes1.ts";
import { HOMES2 } from "./homes2.ts";
import { HOMES3 } from "./homes3.ts";
import { HOMES4 } from "./homes4.ts";
import { homeGround } from "./homesGrounds.ts";
import { HOMES_PALETTE } from "./homesTools.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { fromAlbum } from "./research.ts";
import { TREES } from "./researchGrounds.ts";
import { cellPrims, type Model, polysOf, type Primitive } from "./researchTools.ts";

export const HOME_MODELS: Record<string, Model> = { ...HOMES1, ...HOMES3, ...HOMES2, ...HOMES4, trees: { w: 1, d: 1, parts: TREES }, ...Object.fromEntries([1, 2, 3, 4].map((a) => [`ground${a}`, homeGround(a)])) };

const drawn = new Map<string, ReturnType<typeof polysOf>>();
/** Tile `i` of a model. */
export function homeTile(kind: string, i: number): Primitive[] {
  const m = HOME_MODELS[kind], size = m ? m.w * m.d : 1, part = m && Object.keys(m.parts)[Math.floor(i / size)];
  if (!part) return [];
  const id = `${kind} ${part}`;
  if (!drawn.has(id)) drawn.set(id, polysOf(m.parts[part](subRng(7, id))));
  return cellPrims(drawn.get(id)!, m.w, m.d, (i % size) % m.w, Math.floor((i % size) / m.w));
}

const WOOD = /^(bark|cut|wood|oak|log)/, STONE = /^(stone|foot|sett|honey|cream)/;
export const homes: BuildingArchetype = {
  id: "homes",
  label: "Growing homes, ages 1 to 4 (kind)",
  defaults: { kind: "hut", from: 0, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: HOMES_PALETTE,
  materials: Object.fromEntries(Object.keys(HOMES_PALETTE).filter((r) => WOOD.test(r) || STONE.test(r)).map((r) => [r, WOOD.test(r) ? "wood" : "rock"])),
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1), size = HOME_MODELS[kind]?.w ?? 1;
    if (cell >= 0) return homeTile(kind, size > 1 ? cell : cell + v);
    return fromAlbum(shape.sides, (i) => homeTile(kind, Number(params.from ?? 0) + i + v));
  },
};
