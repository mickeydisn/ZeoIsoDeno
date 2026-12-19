import type { MapStore } from "@iso-engine/map/store.ts";
import type { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import type { World } from "../../world/world.ts";
import {
  BuildingMark,
  placeBuilding,
} from "@iso-engine/generator/building/place.ts";
import { log } from "@iso-engine/core/log.ts";
import { getBuildingConfig } from "./buildingConfs.ts";

export interface BuildingActionConfig {
  func: string;
  x: number;
  y: number;
}

export interface CreateBuildingConfig extends BuildingActionConfig {
  func: "createBuilding";
  /** An id of the building configs (iso-config/generator-building, `game: true`). */
  buildingType: string;
  growLoopCount: number;
  endLoopMax: number;
}

export interface DestroyBuildingConfig extends BuildingActionConfig {
  func: "destroyBuilding";
  destroyRadius: number;
}

export type BuildingActionConf = CreateBuildingConfig | DestroyBuildingConfig;

export type TileModel = {
  world: World;
  map: MapStore;
  actions: MapActions;
};

/** What the tools and the city ask the building generator to do. */
export class BuildingActions {
  world: World;
  fm: MapStore;

  constructor(private model: TileModel) {
    this.world = model.world;
    this.fm = model.map;
  }

  doAction(conf: BuildingActionConf): void {
    if (conf.func === "createBuilding") this.createBuilding(conf);
  }

  doActions(confs: BuildingActionConf[]): void {
    for (const conf of confs) this.doAction(conf);
  }

  private createBuilding(conf: CreateBuildingConfig): void {
    const cfg = getBuildingConfig(conf.buildingType);
    if (!cfg) return;
    const { map, actions } = this.model;
    const result = placeBuilding(cfg, map, conf.x, conf.y, {
      grow: conf.growLoopCount || 50,
      close: conf.endLoopMax || 200,
    });
    if (!result.ok) {
      log.error(`[Building] ${result.error}`);
      return;
    }
    actions.doActions(result.actions);
    for (const c of result.cells) {
      map.getTile(c.x, c.y).building = new BuildingMark(
        c.type,
        c.face,
        result.building,
        c.tile,
        c.variant,
      );
    }
  }
}
