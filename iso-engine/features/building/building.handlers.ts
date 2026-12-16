import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import {
  createBuildingConfig,
  getBuildingConfigEntry,
  getBuildingConfigList,
} from "@iso-game/map/generator/wcBuilding2/buildingConfigRegistry.ts";

// -------------------------------------

// -------------------------------------

// -------------------------------------
// Menu settings for place_building.

export interface EventSetBuildingConfig
  extends TBaseMessage<"setBuildingConfig"> {
  configId: string;
}
export const setBuildingConfig: TGameHandlerAction<EventSetBuildingConfig> =
  gameAction<EventSetBuildingConfig>(
    "setBuildingConfig",
    (data: EventSetBuildingConfig, _ctx: TGameHandlerContext) => {
      console.log("setBuildingConfig received:", data.configId);
      _ctx.tools.state("building").setBuildingConfig(data.configId);
    },
  );

export interface EventSetBuildingParams
  extends TBaseMessage<"setBuildingParams"> {
  growLoop: number;
  endLoop?: number; // not sent by the menu, not used
}
export const setBuildingParams: TGameHandlerAction<EventSetBuildingParams> =
  gameAction<EventSetBuildingParams>(
    "setBuildingParams",
    (data: EventSetBuildingParams, _ctx: TGameHandlerContext) => {
      console.log("setBuildingParams received:", data.growLoop, data.endLoop);
      _ctx.tools.state("building").setBuildingParams(data.growLoop);
    },
  );

// -------------------------------------
// Queries from the menu (building catalogue).

export interface EventGetBuildingConfigList
  extends TBaseMessage<"getBuildingConfigList"> {}

const getBuildingConfigListHandler: TGameHandlerAction<
  EventGetBuildingConfigList
> = gameAction<EventGetBuildingConfigList>(
  "getBuildingConfigList",
  (
    _data: EventGetBuildingConfigList,
    _ctx: TGameHandlerContext,
  ) => {
    return {
      configs: getBuildingConfigList(),
    };
  },
);

// -------------------------------------

export interface EventGetFullBuildingConfig
  extends TBaseMessage<"getFullBuildingConfig"> {
  configId: string;
}

const getFullBuildingConfigHandler: TGameHandlerAction<
  EventGetFullBuildingConfig
> = gameAction<EventGetFullBuildingConfig>(
  "getFullBuildingConfig",
  (
    data: EventGetFullBuildingConfig,
    _ctx: TGameHandlerContext,
  ) => {
    const entry = getBuildingConfigEntry(data.configId);
    if (!entry) return { config: null };

    // Create a config instance to get the full initialized config
    const config = createBuildingConfig(data.configId, {
      growLoopCount: entry.defaultGrowLoop,
      endLoopMax: entry.defaultEndLoop,
    });

    if (!config) return { config: null };

    // Return the full config as a serializable object
    return {
      config: {
        id: entry.id,
        name: entry.name,
        description: entry.description,
        growLoopCount: config.growLoopCount,
        endLoopMax: config.endLoopMax,
        mainLvl: config.mainLvl,
        faceLinkWeight: config.faceLinkWeight,
        faceLinks: config.faceLinks,
        startTileOptions: config.startTileOptions,
        listTileOptions: config.listTileOptions,
        listFaceKey: config.__TILE_LIST_RAW,
      },
    };
  },
);

// -------------------------------------
// -------------------------------------
// -------------------------------------

export const buildingHandlers = [
  setBuildingConfig,
  setBuildingParams,
  getBuildingConfigListHandler,
  getFullBuildingConfigHandler,
] as const;

// -------------------------------------
// -------------------------------------
// -------------------------------------
