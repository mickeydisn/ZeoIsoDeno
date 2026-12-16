import {
  FPS,
  infoCardPositions,
  tileInfo,
} from "@iso-game/handlers/screen/handler/handler-tiles.ts";
import {
  assetGroups,
  assetPreview,
} from "@iso-game/handlers/screen/handler/handler-assets.ts";
import { toolExecuted } from "@iso-game/handlers/screen/handler/handler-tools.ts";
import { potionDBSynced } from "@iso-game/handlers/screen/handler/handler-potions.ts";
import {
  itemsBoxCreated,
  itemsBoxUpdated,
  itemsBoxPicked,
  itemsBoxOverlayOpen,
  itemsBoxCleared,
} from "@iso-game/handlers/screen/handler/handler-itemsBox.ts";

// ----

// -------------------------------------------------

// -------------------------------------------------

export const initScreenHandler = [
  FPS,
  assetGroups,
  assetPreview,
  infoCardPositions,
  tileInfo,
  toolExecuted,
  potionDBSynced,
  itemsBoxCreated,
  itemsBoxUpdated,
  itemsBoxPicked,
  itemsBoxOverlayOpen,
  itemsBoxCleared,
] as const;
