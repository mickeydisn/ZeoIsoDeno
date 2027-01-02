/** A quarter of « La grande fête » grown and made into a scene, as the maps of the deliveries (haul/stage.ts). Pure: the kits are given. */
import type { DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type Drawings, drawingsOf, type Grown, growSite, inOrder, type Kits, laySite, LIGHT, mixedSteps } from "../fire/stage.ts";
import { gate, type House, housesOf, spots } from "../haul/stage.ts";
import type { OutpostStage } from "../outpost.ts";
import { STEPS, stepsOf } from "../growths.ts";
import { FEAST_PLACES, feastFamily, type FeastId } from "./places.ts";

export interface FeastStage extends OutpostStage {
  houses: House[];
  ways: { x: number; y: number }[];
}
export const feastDrawings = (id: FeastId, kits: Kits): Drawings => drawingsOf(FEAST_PLACES[id].from, kits, LIGHT);
export const growFeast = (id: FeastId, seed: number, size: DungeonSize, relief: DungeonRelief): Grown[] =>
  growSite({ id, age: FEAST_PLACES[id].age, family: feastFamily(id), steps: mixedSteps(id, feastFamily(id), stepsOf(id, FEAST_PLACES[id].steps, seed, true), seed), last: STEPS.feast[size] }, seed, relief);

export function feastStage(id: FeastId, seed: number, grown: Grown, draw: Drawings): FeastStage {
  const { ground, homes } = FEAST_PLACES[id], { tiles, stand, ways } = laySite(ground, feastFamily(id), seed, grown, draw);
  return { tiles: inOrder(tiles), entrances: gate(-1, tiles, stand, ways), houses: housesOf(stand.filter((s) => homes.includes(s.kind))).filter((h) => h.cells.length > 3), ways: spots(ways) };
}
