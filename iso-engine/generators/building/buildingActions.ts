import type { FactoryMap } from "../../map/factory/factoryMap.ts";
import type { TilesActions } from "../../map/action/tilesActions.ts";
import type { World } from "../../world/world.ts";
import { generateBuilding } from "./buildingAdapter.ts";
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
  map: FactoryMap;
  actions: TilesActions;
};

/** What the tools and the city ask the building generator to do. */
export class BuildingActions {
  world: World;
  fm: FactoryMap;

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
    generateBuilding(
      this.model,
      cfg,
      conf.x,
      conf.y,
      conf.growLoopCount || 50,
      conf.endLoopMax || 200,
    );
  }
}
