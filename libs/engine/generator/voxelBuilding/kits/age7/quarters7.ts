/**
 * The "quarters7" kit: the growing quarters of age 7 (building/grow/quarters/*7.json), an album of tiles as the
 * "quarters" kit, by quarter and kind. The kinds have the names of the rules, the drawings their own. Pure.
 */
import { lookOf } from "../crafts/craft.ts";
import { CRAFT7 } from "./craft7.ts";
import { CRAFT7_APART } from "./craft7Apart.ts";
import { CRAFT7_HEADS } from "./craft7Heads.ts";
import { CRAFT7_YARD } from "./craft7Yard.ts";
import { HOMES7 } from "./homes7.ts";
import { HOMES7_ANNEXES } from "./homes7Annexes.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { OUTDOOR7 } from "./outdoor7.ts";
import { HOME7_YARD, RESEARCH7_YARD, STORE7_YARD } from "./quarters7Yard.ts";
import { fromAlbum } from "../research/research.ts";
import { LORE7, LORE7_PALETTE } from "./research7.ts";
import { LORE7_APART, ROCKET7 } from "./research7Apart.ts";
import { LORE7_HEADS } from "./research7Heads.ts";
import { type Model, type Primitive, tilesFrom } from "../research/researchTools.ts";
import { STORE7 } from "./store7.ts";
import { STORE7_ANNEXES } from "./store7Annexes.ts";
import { WAYS7 } from "./ways7.ts";

/** A tower holds the one joint it is drawn for. */
const only = (m: Model, part: string): Model => ({ ...m, parts: { [part]: m.parts[part] } });
const { hall7, gate7, melt7, arms7, fab7 } = CRAFT7, { thrust7, skin7, mold7, meal7 } = CRAFT7_HEADS, { crack7, cryo7, solar7, ...yard } = CRAFT7_APART;
const { greens7, bench7, ...garden } = HOMES7_ANNEXES, { robot7, airport7, air7, ...port } = STORE7_ANNEXES, { study7, arch7, radar7, calc7, memory7 } = LORE7, { launch7, count7, stars7, thing7 } = LORE7_APART;

export const QUARTER7_MODELS: Readonly<Record<string, Readonly<Record<string, Model>>>> = {
  craft7: {
    hall7, gate7, circuitfab: fab7, alloyfurnace: only(melt7, "Turn"), arms7: only(arms7, "Fork"),
    engineworks: thrust7, hullworks: skin7, plasticworks: mold7, rationplant: meal7,
    refinery: crack7, fuelplant: cryo7, solarfarm: solar7, ...yard, ...CRAFT7_YARD, ground7: WAYS7.craft7,
  },
  // `tower` has two drawings, the sail and the nacelle
  home7: { tower: HOMES7.sail7, pod7: HOMES7.pod7, leaf7: HOMES7.leaf7, greens7: only(greens7, "Turn"), ...garden, thing7: bench7, ...HOME7_YARD, ground7: WAYS7.home7 },
  store7: { hangar7: STORE7.bay7, port7: STORE7.port7, sphere7: STORE7.tank7, hive7: STORE7.hive7, robothub: robot7, airport: airport7, ...port, thing7: air7, ...STORE7_YARD, ground7: WAYS7.store7 },
  research7: {
    study7, arch7, chiplab: calc7, memory7, radar7: only(radar7, "Turn"), ...LORE7_HEADS, esplanade7: count7, garden7: stars7, thing7,
    launchpad: only(launch7, "Stage5"), ...ROCKET7, ...RESEARCH7_YARD, ground7: WAYS7.research7,
  },
  // what the camps of the first ages learn
  outdoor7: OUTDOOR7,
};
const TILES = Object.fromEntries(Object.entries(QUARTER7_MODELS).map(([of, models]) => [of, tilesFrom(models)]));

export const quarters7: BuildingArchetype = {
  id: "quarters7",
  label: "Growing quarters of age 7 (of, kind)",
  // `count`: the tiles its sheet holds, from `from` on
  defaults: { of: "craft7", kind: "hall7", from: 0, count: 6, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: LORE7_PALETTE,
  materials: {},
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1), draw = TILES[String(params.of)];
    if (!draw) return [];
    return cell >= 0 ? draw(kind, cell, true) : fromAlbum(shape.sides, (i) => i + v < Number(params.count) ? draw(kind, Number(params.from ?? 0) + i + v) : []);
  },
};
