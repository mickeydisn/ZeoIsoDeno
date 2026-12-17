import type { FactoryMap } from "../../map/factory/factoryMap.ts";
import type { TileModel } from "../../map/mapModel.ts";
import { Tile } from "../../map/object/tile.ts";
import type { World } from "../../world/world.ts";
import { WcAbstractBuildConf } from "./wcAbstractBuildConf.ts";
import { WcBuildConf_HouseA } from "./conf/buildConf_HouseA.ts";
import { WcBuildConf_LabBorderA } from "./conf/buildConf_LabBorderA.ts";
import { WcBuildConf_ManorA } from "./conf/buildConf_ManorA.ts";
import { WcBuildFactoryGenarator } from "./wcBuildFactory.ts";
import { WcBuildConf_RLabA } from "./conf/buildConf_RLabA.ts";
import { WcBuildConf_GraveA } from "./conf/buildConf_GraveA.ts";
import { WcBuildConf_LabPipeA } from "./conf/buildConf_LabPipeA.ts";
import { getBuildingConfigEntry } from "@iso-game/generators/building/buildingConfigRegistry.ts";

/* -----------------*/

const indexBuildingConfigClass: Record<string, typeof WcAbstractBuildConf> = {
  "WcBuildConf_LabPipeA": WcBuildConf_LabPipeA,
  "WcBuildConf_LabBorderA": WcBuildConf_LabBorderA,
  "WcBuildConf_HouseA": WcBuildConf_HouseA,
  "WcBuildConf_ManorA": WcBuildConf_ManorA,
  "WcBuildConf_RLabA": WcBuildConf_RLabA,
  "WcBuildConf_GraveA": WcBuildConf_GraveA,
};

export const BUILDING_CONF_KEYS = [];

/* -----------------*/

export type TypeWcBuildsAction = {
  func: (conf: TypeWcBuildsActionConfig) => void;
  conf: TypeWcBuildsActionConfig;
};

export interface TypeWcBuildsActionConfig {
  func: string;
  x: number;
  y: number;
}

// 1. Union of all config types
interface TypeWcBuildsActionConfig_createBuilding
  extends TypeWcBuildsActionConfig {
  func: "createBuilding";
  buildingType: string;
  x: number;
  y: number;
  growLoopCount: number;
  endLoopMax: number;
}
export interface TypeWcBuildsActionConfig_destroyBuilding
  extends TypeWcBuildsActionConfig {
  func: "destroyBuilding";
  destroyRadius: number;
}

// 2. Union of all config types
type TypeWcBuildsActions =
  | TypeWcBuildsActionConfig_createBuilding
  | TypeWcBuildsActionConfig_destroyBuilding; // Add more as needed

// 4. Map `func` to its handler
type HandlerMap = {
  [T in TypeWcBuildsActions as T["func"]]: (conf: T) => void;
};

// ----------------------

// ----------------------

export class WcBuildActions {
  world: World;
  fm: FactoryMap;
  index: HandlerMap;

  constructor(private model: TileModel) {
    this.world = model.world;
    this.fm = model.map;

    this.index = {
      // doFunction: this.doFunction.bind(this),
      "createBuilding": (conf: TypeWcBuildsActionConfig_createBuilding) => {
        const entry = getBuildingConfigEntry(conf.buildingType);
        if (!entry) return;

        const typeBuildingConf: typeof WcAbstractBuildConf =
          indexBuildingConfigClass[conf.buildingType];

        console.log(Object.keys(indexBuildingConfigClass));
        console.log("", conf.buildingType, typeBuildingConf);

        const buildingConf = entry.createConfig({
          growLoopCount: conf.growLoopCount ? conf.growLoopCount : 50,
          endLoopMax: conf.endLoopMax ? conf.endLoopMax : 200,
        });
        const building = new WcBuildFactoryGenarator(
          this.model,
          buildingConf,
        );
        building.start2(conf.x, conf.y);
      },
      "destroyBuilding": (_conf: TypeWcBuildsActionConfig_destroyBuilding) => {
      },
    };
  }
  //--------------------

  doAction(conf: TypeWcBuildsActions) {
    const handler = this.index[conf.func];
    if (handler) {
      (handler as (arg: typeof conf) => void)(conf);
    }
  }

  doActions(confs: TypeWcBuildsActions[]) {
    for (const conf of confs) {
      this.doAction(conf);
    }
  }
}
