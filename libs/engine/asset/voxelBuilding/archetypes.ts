/** The building archetypes a kit can name: house, fence, corridor, yard. */
import { corridor } from "./kits/corridor.ts";
import { fence } from "./kits/fence.ts";
import { house } from "./kits/house.ts";
import type { BuildingArchetype } from "./kits/kit.ts";
import { yard } from "./kits/yard.ts";

export type { BuildingArchetype, KitContext } from "./kits/kit.ts";

const LIST: BuildingArchetype[] = [house, fence, corridor, yard];

export const BUILDING_ARCHETYPES: ReadonlyMap<string, BuildingArchetype> = new Map(LIST.map((a) => [a.id, a]));
export const buildingArchetypeIds = (): string[] => LIST.map((a) => a.id);
