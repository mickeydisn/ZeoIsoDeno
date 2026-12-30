/**
 * The "crafts" kit: the growing works of age 5 (building/grow/quarters/craft5.json, crafts5.ts) and of age 4 (craft4.json): halls under copper and glass, the
 * trades, the windmill, the court of the clock tower. An album of tiles as the "research" kit. Pure.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { SAILS } from "../../../building/grow/sails.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { CORES_CRAFTS } from "../quarters/cores.ts";
import { lookOf } from "./craft.ts";
import { CRAFTS4, millSails } from "./crafts4.ts";
import { CRAFTS4_HEADS } from "./crafts4Heads.ts";
import { CRAFTS4_YARD } from "./crafts4Yard.ts";
import { CRAFTS5, CRAFTS5_PALETTE } from "./age5/crafts5.ts";
import { CRAFTS5_FINE_HEADS } from "./age5/crafts5FineHeads.ts";
import { CRAFTS5_HEADS } from "./age5/crafts5Heads.ts";
import { CRAFTS5_STEAM_HEADS } from "./age5/crafts5SteamHeads.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { fromAlbum } from "../research/research.ts";
import { WORKS4_NEW } from "./works4New.ts";
import { WORKS5_NEW } from "./age5/works5New.ts";
import { cellPrims, type Model, polysOf, type Primitive } from "../research/researchTools.ts";

/** The sails turned a little more in each part: the whole mill's tiles, of which only the front row holds something. */
const sails: Model = { w: 3, d: 3, parts: Object.fromEntries(Array.from({ length: SAILS.frames }, (_, f) => [`F${f}`, () => millSails((f * Math.PI) / 2 / SAILS.frames)])) };
export const CRAFT_MODELS: Record<string, Model> = { ...CRAFTS4, ...CRAFTS4_YARD, sails4: sails, ...CRAFTS5, ...CRAFTS4_HEADS, ...CRAFTS5_HEADS, ...CRAFTS5_STEAM_HEADS, ...CRAFTS5_FINE_HEADS, ...CORES_CRAFTS, ...WORKS4_NEW, ...WORKS5_NEW };

const drawn = new Map<string, ReturnType<typeof polysOf>>();
/** Tile `i` of a model; of the sails: tile `i` of their front rows, one position after another. */
export function craftTile(kind: string, i: number): Primitive[] {
  if (kind === "sails4") i = Math.floor(i / 3) * 9 + i % 3;
  const m = CRAFT_MODELS[kind], size = m ? m.w * m.d : 1, part = m && Object.keys(m.parts)[Math.floor(i / size)];
  if (!part) return [];
  const id = `${kind} ${part}`;
  if (!drawn.has(id)) drawn.set(id, polysOf(m.parts[part](subRng(7, id))));
  return cellPrims(drawn.get(id)!, m.w, m.d, (i % size) % m.w, Math.floor((i % size) / m.w));
}

const WOOD = /^(bark|cut|wood|oak|timber)/, STONE = /^(stone|foot|sett|honey|cream|basalt|way)/;
export const crafts: BuildingArchetype = {
  id: "crafts",
  label: "Growing works, ages 4 and 5 (kind)",
  // `count`: the tiles its sheet holds, from `from` on; `also`: in 3D, the still sails over this tile
  defaults: { kind: "hall4", from: 0, count: 24, cell: -1, also: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: CRAFTS5_PALETTE,
  materials: Object.fromEntries(Object.keys(CRAFTS5_PALETTE).filter((r) => WOOD.test(r) || STONE.test(r)).map((r) => [r, WOOD.test(r) ? "wood" : "rock"])),
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1), also = Number(params.also ?? -1);
    if (cell >= 0) return [...craftTile(kind, cell), ...(also >= 0 ? craftTile("sails4", also) : [])];
    return fromAlbum(shape.sides, (i) => i + v < Number(params.count) ? craftTile(kind, Number(params.from ?? 0) + i + v) : []);
  },
};
