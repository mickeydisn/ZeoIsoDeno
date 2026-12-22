import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import type {
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import {
  getBuildingConfig,
  getBuildingConfigList,
} from "@iso-game/generators/building/buildingConfs.ts";
import { log } from "@iso-engine/core/log.ts";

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
      log.debug("setBuildingConfig received:", data.configId);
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
      log.debug("setBuildingParams received:", data.growLoop, data.endLoop);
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
    // The building config as the editor stores it (iso-config/building-config).
    return { config: getBuildingConfig(data.configId) ?? null };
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
