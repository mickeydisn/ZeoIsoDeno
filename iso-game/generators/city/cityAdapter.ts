/**
 * The game's side of the city generator. The algorithm is
 * `@iso-engine/generator/city/sim` (the same code the City editor runs); this
 * file only gives it the game's buildings: tiles and tile actions come from
 * `MapCityWorld` (the shared map), buildings from the building generator.
 */
import type { MapStore } from "@iso-engine/map/store.ts";
import type { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import type { BuildingActions } from "../building/buildingActions.ts";
import { rollBuildingGrow } from "../building/buildingConfs.ts";
import type { CityPathParam } from "@iso-engine/generator/city/conf.ts";
import { DEFAULT_CITY_PARAM } from "@iso-engine/generator/city/conf.ts";
import { type CityRun, SimCity } from "@iso-engine/generator/city/sim/city.ts";
import { MapCityWorld } from "@iso-engine/generator/city/mapWorld.ts";

export type CityModel = {
  map: MapStore;
  actions: MapActions;
  buildActions: BuildingActions;
};

/** The game's buildings: the building generator grows a real one at (x, y), at one of its sizes (the tile's roll). */
const gameBuildings = (model: CityModel) =>
(
  _world: MapCityWorld,
  x: number,
  y: number,
  _id: number,
  type: string,
): number => {
  model.buildActions.doAction({
    func: "createBuilding",
    x,
    y,
    buildingType: type,
    growLoopCount: rollBuildingGrow(type, model.map.getTile(x, y).rBuildTile) ?? 80,
    endLoopMax: 500,
  });
  return model.map.getTile(x, y).building ? 1 : 0;
};

/** Grows a city around (x, y) on the game's map. */
export function generateCity(
  model: CityModel,
  x: number,
  y: number,
  param: CityPathParam = DEFAULT_CITY_PARAM,
): CityRun {
  return new SimCity(
    new MapCityWorld(model.map, model.actions, gameBuildings(model)),
    x,
    y,
    param,
  ).run();
}
