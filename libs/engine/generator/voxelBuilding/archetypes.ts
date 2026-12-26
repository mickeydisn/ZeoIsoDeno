/** The building archetypes a kit can name: house, fence, corridor, yard, hut, camp, camp_dessin (the camp drawn after the paintings), hamlet, town, ages (4 and 5). */
import { camp } from "./kits/camp.ts";
import { craft1, craft2 } from "./kits/craft.ts";
import { farm2 } from "./kits/farm.ts";
import { craft3 } from "./kits/craft3.ts";
import { harvest } from "./kits/harvest.ts";
import { storeAge1, storeAge2 } from "./kits/store.ts";
import { charpente } from "./kits/charpente.ts";
import { crafts } from "./kits/crafts.ts";
import { quarters } from "./kits/quarters.ts";
import { homes } from "./kits/homes.ts";
import { house4 } from "./kits/house4.ts";
import { research } from "./kits/research.ts";
import { totemKit } from "./kits/totem.ts";
import { house3 } from "./kits/house3.ts";
import { store3 } from "./kits/store3.ts";
import { warehouse3 } from "./kits/warehouse3.ts";
import { warehouse4 } from "./kits/warehouse4.ts";
import { storeWay } from "./kits/storeWays.ts";
import { warehouseLine } from "./kits/warehouseTops.ts";
import { campDessin } from "./kits/campDessin.ts";
import { corridor } from "./kits/corridor.ts";
import { fence } from "./kits/fence.ts";
import { house } from "./kits/house.ts";
import { ages } from "./kits/ages.ts";
import { paris } from "./kits/paris.ts";
import { bourg } from "./kits/bourg.ts";
import { town } from "./kits/town.ts";
import { hameau } from "./kits/hameau.ts";
import { hut } from "./kits/hut.ts";
import { boats } from "./kits/boats.ts";
import { age1 } from "./kits/age1.ts";
import { industry } from "./kits/industry.ts";
import { planets } from "./kits/planets.ts";
import { railway } from "./kits/railway.ts";
import { signal } from "./kits/signal.ts";
import { today } from "./kits/today.ts";
import { vehicle } from "./kits/vehicles.ts";
import type { BuildingArchetype } from "./kits/kit.ts";
import { yard } from "./kits/yard.ts";

export type { BuildingArchetype, KitContext } from "./kits/kit.ts";

const LIST: BuildingArchetype[] = [age1, house, fence, corridor, yard, hut, camp, campDessin, hameau, bourg, ages, industry, railway, signal, today, vehicle, planets, boats, paris, town, craft1, craft2, harvest, farm2, craft3, storeAge1, storeAge2, charpente, house3, store3, warehouse3, warehouse4, warehouseLine, storeWay, research, homes, crafts, quarters, house4, totemKit];

export const BUILDING_ARCHETYPES: ReadonlyMap<string, BuildingArchetype> = new Map(LIST.map((a) => [a.id, a]));
export const buildingArchetypeIds = (): string[] => LIST.map((a) => a.id);
