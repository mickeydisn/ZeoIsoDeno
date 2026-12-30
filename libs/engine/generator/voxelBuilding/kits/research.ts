/**
 * The "research" kit: the buildings of knowledge of ages 1 to 4 (building/grow/quarters/research1.json): the elders' circle, the
 * house of learning, the scriptorium, the academy. The parameter `kind` names a model (research1.ts to
 * research4.ts, researchGrounds.ts).
 *
 * A model is larger than a tile, so a kit is an album: piece p, look v is tile number 3p + v of the model, its drawings
 * one after another; `from` is the number of the first one (a kit holds ALBUM of them). In 3D a tile says its number itself: `cell`. Pure.
 */
import { RESEARCH5_TOWERS } from "./annexes5.ts";
import { turnSides } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import { BONUS_MODELS } from "./bonus.ts";
import { KITS4_NEW, KITS4_PALETTE } from "./kits4New.ts";
import { MINE2_MODELS } from "./mine2.ts";
import { MONUMENT_MODELS, MONUMENTS_MATERIALS, MONUMENTS_PALETTE } from "./monuments.ts";
import { PLACED_MATERIALS, PLACED_MODELS, PLACED_PALETTE } from "./placed.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { lookOf } from "./craft.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { RESEARCH_TOWERS_STYLE } from "./labs6New.ts";
import { CORES_RESEARCH } from "./cores.ts";
import { RESEARCH1 } from "./research1.ts";
import { RESEARCH2 } from "./research2.ts";
import { RESEARCH3 } from "./research3.ts";
import { RESEARCH3_HEADS } from "./research3Heads.ts";
import { RESEARCH4 } from "./research4.ts";
import { groundModel, TREES } from "./researchGrounds.ts";
import { RESEARCH_TOWERS, TOWERS_PALETTE } from "./researchTowers.ts";
import { type Model, PALETTE, type Primitive, tilesFrom } from "./researchTools.ts";

export const RESEARCH_MODELS: Record<string, Model> = { ...RESEARCH1, ...RESEARCH2, ...RESEARCH3, ...RESEARCH3_HEADS, ...RESEARCH4, ...RESEARCH_TOWERS, ...RESEARCH5_TOWERS, ...RESEARCH_TOWERS_STYLE, ...CORES_RESEARCH, ...PLACED_MODELS, ...MONUMENT_MODELS, ...KITS4_NEW, ...MINE2_MODELS, ...BONUS_MODELS, trees: { w: 1, d: 1, parts: TREES }, ...Object.fromEntries([1, 2, 3, 4].map((a) => [`ground${a}`, groundModel(a)])) };

/** The pieces of a house kit by their sides, in the order of the album. */
const ORDER: [piece: string, sides: string][] = [
  ["wall", "along,open,along,out"], ["door", "along,door,along,open"], ["corner", "along,along,out,out"], ["inner-corner", "along,along,open,open"],
  ["inside", "open,open,open,open"], ["single", "out,out,out,out"], ["single-door", "door,out,out,out"], ["corner-door", "along,along,door,out"],
];
/** Tiles in one kit. */
export const ALBUM = ORDER.length * 3;
/** The piece and the look that show tile `i` of an album. */
export const albumPlace = (i: number): { piece: string; look: number } => ({ piece: ORDER[Math.floor(i / 3)][0], look: i % 3 });

/** The drawing of the album place these sides ask for. It holds each piece one way round: another way is that piece turned. */
export function fromAlbum(sides: readonly string[], draw: (i: number) => Primitive[]): Primitive[] {
  for (let q = 0; q < 4; q++) {
    const p = ORDER.findIndex(([, own]) => turnSides(own.split(","), q).join() === sides.join());
    if (p >= 0) return draw(3 * p).map((prim) => turnPrim(prim, q));
  }
  return [];
}

/** How many tiles a model has, over all its drawings. */
export const tilesOf = (kind: string): number => {
  const m = RESEARCH_MODELS[kind];
  return m.w * m.d * Object.keys(m.parts).length;
};

/** Tile `i` of a model. */
export const modelTile = tilesFrom(RESEARCH_MODELS);

const PAINT = /^(indigo|gold|ivory|ochre|sap|soot|metal|glow|dark|flame|ember|lit|glass)/, WOOD = /^(bark|cut|wood|plank|oak)/, STONE = /^(stone|flag|lime|marble|pave|gravel)/, LEAF = /^(leaf|lav|yellow|rose|hedge)/;
const material = (role: string) => WOOD.test(role) ? "wood" : STONE.test(role) ? "rock" : undefined;

export const research: BuildingArchetype = {
  id: "research",
  label: "Growing research buildings, ages 1 to 4 (kind)",
  // `fixed`: `cell` is that drawing, whatever the look (placeables/decor.ts)
  // `count`: the tiles its sheet holds, from `from` on
  defaults: { kind: "circle", from: 0, count: ALBUM, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: { ...TOWERS_PALETTE, ...PLACED_PALETTE, ...MONUMENTS_PALETTE, ...KITS4_PALETTE },
  materials: { ...PLACED_MATERIALS, ...MONUMENTS_MATERIALS, ...Object.fromEntries(Object.keys(PALETTE).filter((r) => !PAINT.test(r) && !LEAF.test(r)).flatMap((r) => material(r) ? [[r, material(r)!]] : [])) },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const kind = String(params.kind), v = lookOf(ctx.seed);
    const cell = Number(params.cell ?? -1), size = RESEARCH_MODELS[kind]?.w ?? 1;
    if (cell >= 0) return modelTile(kind, size > 1 || params.fixed ? cell : cell + v, true);
    return fromAlbum(shape.sides, (i) => i + v >= Number(params.count) ? [] : modelTile(kind, Number(params.from ?? 0) + i + v));
  },
};
