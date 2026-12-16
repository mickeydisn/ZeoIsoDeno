import {
  FPS,
  infoCardPositions,
  tileInfo,
} from "./handler-tiles.ts";
import {
  assetGroups,
  assetPreview,
} from "./handler-assets.ts";
import { toolExecuted } from "./handler-tools.ts";
import { potionDBSynced } from "./handler-potions.ts";
import {
  itemsBoxCreated,
  itemsBoxUpdated,
  itemsBoxPicked,
  itemsBoxOverlayOpen,
  itemsBoxCleared,
} from "./handler-itemsBox.ts";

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
