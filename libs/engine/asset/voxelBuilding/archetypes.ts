/** The building archetypes a kit can name: house, fence, corridor, yard, hut, camp, camp_dessin (the camp drawn after the paintings), hamlet. */
import { camp } from "./kits/camp.ts";
import { campDessin } from "./kits/camp_dessin.ts";
import { corridor } from "./kits/corridor.ts";
import { fence } from "./kits/fence.ts";
import { house } from "./kits/house.ts";
import { hameau } from "./kits/hameau.ts";
import { hut } from "./kits/hut.ts";
import { hutDessin } from "./kits/hut_dessin.ts";
import type { BuildingArchetype } from "./kits/kit.ts";
import { yard } from "./kits/yard.ts";

export type { BuildingArchetype, KitContext } from "./kits/kit.ts";

const LIST: BuildingArchetype[] = [house, fence, corridor, yard, hut, hutDessin, camp, campDessin, hameau];

export const BUILDING_ARCHETYPES: ReadonlyMap<string, BuildingArchetype> = new Map(LIST.map((a) => [a.id, a]));
export const buildingArchetypeIds = (): string[] => LIST.map((a) => a.id);
