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
