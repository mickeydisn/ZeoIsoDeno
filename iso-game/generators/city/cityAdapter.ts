/**
 * The game's side of the city generator. The city is planned by
 * `@iso-engine/generator/city/plan.ts` (the same algorithm the City editor runs) on a copy of
 * the map; this file gives it the game's buildings and draws the plan on the shared map.
 */
import type { MapStore } from "@iso-engine/map/store.ts";
import type { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { getBuildingConfig, rollBuildingGrow } from "../building/buildingConfs.ts";
import type { CityPathParam } from "@iso-engine/generator/city/params.ts";
import { DEFAULT_CITY_PARAM } from "@iso-engine/generator/city/params.ts";
import { applyCityPlan, type BuildingOf, planCity } from "@iso-engine/generator/city/plan.ts";
import type { CityRun } from "@iso-engine/generator/city/sim/city.ts";
import { log } from "@iso-engine/core/log.ts";

export type CityModel = {
  map: MapStore;
  actions: MapActions;
};

/** The close steps of a building of a city (large ones need them). */
const CLOSE_STEPS = 500;

/** The game's buildings (iso-config/building-config, `game: true`). */
const gameBuildings: BuildingOf = (type, roll) => {
  const config = getBuildingConfig(type);
  if (!config) {
    log.warn(`[City] no building "${type}"`);
    return undefined;
  }
  return { config, grow: rollBuildingGrow(type, roll) ?? 80, close: CLOSE_STEPS };
};

/** Grows a city around (x, y) on the game's map. */
export function generateCity(
  model: CityModel,
  x: number,
  y: number,
  param: CityPathParam = DEFAULT_CITY_PARAM,
): CityRun {
  const plan = planCity(model.map, x, y, param, gameBuildings);
  applyCityPlan(model.map, model.actions, plan);
  const built = plan.run.steps.filter((s) => s.kind === "building" && s.building!.tiles > 0).length;
  log.info(`[City] ${built} buildings at ${x},${y}`);
  return plan.run;
}
