/**
 * The "quarters" kit: the growing works and homes of age 6, the research and the storage that go from age 5 to age 6
 * (building/grow/quarters6Kinds.ts). An album of tiles as the "research" kit, by quarter and kind. Pure.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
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
import { fromAlbum } from "./research.ts";
import { RESEARCH5 } from "./research5.ts";
import { RESEARCH5_HEADS } from "./research5Heads.ts";
import { RESEARCH6_HEADS } from "./research6Heads.ts";
import { cellPrims, type Model, polysOf, type Primitive } from "./researchTools.ts";
import { STORE5 } from "./store5.ts";
import { STORE5_HEADS } from "./store5Heads.ts";

export const QUARTER_MODELS: Readonly<Record<string, Readonly<Record<string, Model>>>> = {
  craft6: { ...CRAFTS6, ...CRAFTS6_RAIL_HEADS, ...CRAFTS6_POWER_HEADS, ...CRAFTS6_METAL_HEADS, ...CORES_QUARTERS.craft6 }, home6: { ...HOMES6, ...CORES_QUARTERS.home6 },
  research5: { ...RESEARCH5, ...RESEARCH5_HEADS, ...RESEARCH6_HEADS, ...CORES_QUARTERS.research5 }, store5: { ...STORE5, ...STORE5_HEADS, ...CORES_QUARTERS.store5 },
};

const drawn = new Map<string, ReturnType<typeof polysOf>>();
/** Tile `i` of a model, over all its drawings. */
export function quarterTile(of: string, kind: string, i: number): Primitive[] {
  const m = QUARTER_MODELS[of]?.[kind], size = m ? m.w * m.d : 1, part = m && Object.keys(m.parts)[Math.floor(i / size)];
  if (!part) return [];
  const id = `${of} ${kind} ${part}`;
  if (!drawn.has(id)) drawn.set(id, polysOf(m.parts[part](subRng(7, `${kind} ${part}`))));
  return cellPrims(drawn.get(id)!, m.w, m.d, (i % size) % m.w, Math.floor((i % size) / m.w));
}

export const quarters: BuildingArchetype = {
  id: "quarters",
  label: "Growing quarters of ages 5 and 6 (of, kind)",
  // `count`: the tiles its sheet holds, from `from` on
  defaults: { of: "craft6", kind: "hall6", from: 0, count: 12, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: ELECTRIC_PALETTE,
  materials: {},
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const of = String(params.of), kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1);
    if (cell >= 0) return quarterTile(of, kind, cell);
    return fromAlbum(shape.sides, (i) => i + v < Number(params.count) ? quarterTile(of, kind, Number(params.from ?? 0) + i + v) : []);
  },
};
