/**
 * The game's side of the city generator. The algorithm is
 * `libs/engine/generator/city/sim` (the same code the City editor runs); this
 * file only gives it the game's map: tiles from the FactoryMap, tile actions
 * from TilesActions, buildings from the building generator.
 */
import type { FactoryMap } from "../../map/factory/factoryMap.ts";
import type { TilesActions } from "../../map/action/tilesActions.ts";
import type { TileActionConf } from "../../map/action/utils/types.ts";
import type { BuildingActions } from "../building/buildingActions.ts";
import type { CityPathParam } from "@engine/generator/city/conf.ts";
import { DEFAULT_CITY_PARAM } from "@engine/generator/city/conf.ts";
import { type CityRun, SimCity } from "@engine/generator/city/sim/city.ts";
import type { CityTile, CityWorld, Journal, TileAction } from "@engine/generator/city/sim/world.ts";

export type CityModel = { map: FactoryMap; actions: TilesActions; buildActions: BuildingActions };

export class GameCityWorld implements CityWorld {
  journal: Journal | null = null;

  constructor(private model: CityModel) {}

  getTile(x: number, y: number): CityTile {
    return this.model.map.getTile(x, y);
  }

  doActions(actions: TileAction[]): void {
    this.model.actions.doActions(actions as TileActionConf[]);
  }

  createBuilding(x: number, y: number, _id: number, type: string): number {
    this.model.buildActions.doAction({
      func: "createBuilding",
      x,
      y,
      buildingType: type,
      growLoopCount: 80,
      endLoopMax: 500,
    });
    return this.model.map.getTile(x, y).building ? 1 : 0;
  }
}

/** Grows a city around (x, y) on the game's map. */
export function generateCity(model: CityModel, x: number, y: number, param: CityPathParam = DEFAULT_CITY_PARAM): CityRun {
  return new SimCity(new GameCityWorld(model), x, y, param).run();
}
