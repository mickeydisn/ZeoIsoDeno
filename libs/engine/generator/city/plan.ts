/**
 * The city as a plan: the generator runs once on a copy of the map and lists what it did (tile
 * actions and placed buildings, in order). `applyCityPlan` draws that list on the real map
 * without running the city again. The game's adapter and the tests use both.
 */
import type { MapStore } from "../../map/store.ts";
import { MapActions } from "../../map/actions/mapActions.ts";
import type { MapAction } from "../../map/actions/actions/registry.ts";
import { copyStore } from "../../map/copyStore.ts";
import { applyPlacement, placeBuilding, type Placement } from "../building/place.ts";
import type { BuildingConfig } from "../building/types.ts";
import type { CityPathParam } from "./params.ts";
import { MapCityWorld } from "./mapWorld.ts";
import { type CityRun, SimCity } from "./sim/city.ts";
import type { TileAction } from "./sim/world.ts";

/** The building of an id, at one of its sizes. */
export interface BuildingPick {
  config: BuildingConfig;
  /** Grow steps in all. */
  grow: number;
  /** Steps of the close phase. */
  close?: number;
}

/** `roll` (0..1, from the tile) chooses the size. Undefined: no such building. */
export type BuildingOf = (type: string, roll: number) => BuildingPick | undefined;

export type CityOp = { actions: MapAction[] } | { building: Placement };

export interface CityPlan {
  run: CityRun;
  ops: CityOp[];
}

/** A city world that writes down what it is asked to draw. */
class PlanWorld extends MapCityWorld {
  readonly ops: CityOp[] = [];

  constructor(map: MapStore, private readonly buildingOf: BuildingOf) {
    const actions = new MapActions(map);
    super(map, actions, (world, x, y, _id, type) => (world as PlanWorld).grow(actions, x, y, type));
  }

  override doActions(list: TileAction[]): void {
    this.ops.push({ actions: list as MapAction[] });
    super.doActions(list);
  }

  private grow(actions: MapActions, x: number, y: number, type: string): number {
    const pick = this.buildingOf(type, this.map.getTile(x, y).rBuildTile);
    if (!pick) return 0;
    const placed = placeBuilding(pick.config, this.map, x, y, { grow: pick.grow, close: pick.close });
    if (!placed.ok) return 0;
    applyPlacement(this.map, actions, placed);
    this.ops.push({ building: placed });
    return placed.cells.length;
  }
}

/** Runs the city generator round (x, y) on a copy of `map`: `map` is only read. */
export function planCity(map: MapStore, x: number, y: number, param: CityPathParam, buildingOf: BuildingOf): CityPlan {
  const world = new PlanWorld(copyStore(map), buildingOf);
  const run = new SimCity(world, x, y, param).run();
  return { run, ops: world.ops };
}

/** Draws a plan on the map it was made from. */
export function applyCityPlan(map: MapStore, actions: MapActions, plan: CityPlan): void {
  for (const op of plan.ops) {
    if ("actions" in op) actions.doActions(op.actions);
    else applyPlacement(map, actions, op.building);
  }
}
