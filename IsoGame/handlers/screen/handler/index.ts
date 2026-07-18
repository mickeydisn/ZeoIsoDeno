import { TileInfo } from "@iso-game/map/object/tile.ts";
import { TBaseMessage } from "@iso-game/etc/handlers/types/type.ts";
import {
  FPS,
  infoCardPositions,
} from "@iso-game/handlers/screen/handler/handler-tiles.ts";
import {
  assetGroups,
  assetPreview,
} from "@iso-game/handlers/screen/handler/handler-assets.ts";
import { toolExecuted } from "@iso-game/handlers/screen/handler/handler-tools.ts";
import { potionDBSynced } from "@iso-game/handlers/screen/handler/handler-potions.ts";

// ----

export interface EventMainInit extends TBaseMessage<"callback_initWorker"> {
  action: "callback_initWorker";
}

export interface EventInfoCell extends TBaseMessage<"infoCell"> {
  data: TileInfo;
}

export interface EventPickedColor extends TBaseMessage<"pickedColor"> {
  r: number;
  g: number;
  b: number;
}

export interface EventBuildingConfigList
  extends TBaseMessage<"buildingConfigList"> {
  configs: Array<{
    id: string;
    name: string;
    description: string;
    defaultGrowLoop: number;
    defaultEndLoop: number;
  }>;
}

export interface EventToolExecuted extends TBaseMessage<"toolExecuted"> {
  action: "toolExecuted";
  toolId: string | null;
  success: boolean;
  potionResult?: {
    success: boolean;
    potionId: string;
    remainingUses: number;
    reason?: string;
  };
}

export interface EventToolList extends TBaseMessage<"toolList"> {
  tools: Array<{
    id: string;
    name: string;
    icon: string;
    category: string;
  }>;
}

// -------------------------------------------------

// -------------------------------------------------

export const initScreenHandler = [
  FPS,
  assetGroups,
  assetPreview,
  infoCardPositions,
  toolExecuted,
  potionDBSynced,
] as const;
