/** The building archetypes a kit can name: house, fence, corridor, yard, hut, camp, hamlet. */
import { camp } from "./kits/camp.ts";
import { corridor } from "./kits/corridor.ts";
import { fence } from "./kits/fence.ts";
import { house } from "./kits/house.ts";
import { hameau } from "./kits/hameau.ts";
import { hut } from "./kits/hut.ts";
import type { BuildingArchetype } from "./kits/kit.ts";
import { yard } from "./kits/yard.ts";

export type { BuildingArchetype, KitContext } from "./kits/kit.ts";

const LIST: BuildingArchetype[] = [house, fence, corridor, yard, hut, camp, hameau];

export const BUILDING_ARCHETYPES: ReadonlyMap<string, BuildingArchetype> = new Map(LIST.map((a) => [a.id, a]));
export const buildingArchetypeIds = (): string[] => LIST.map((a) => a.id);
