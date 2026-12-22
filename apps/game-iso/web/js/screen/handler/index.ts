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

import {
  cellDetail,
  entities,
  regionTiles,
  syncStatus,
  worldReady,
} from "./handler-worldView.ts";

import { bagChanged, gameError, inspected, newDay, playerAt } from "./handler-world2d.ts";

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
  worldReady,
  regionTiles,
  cellDetail,
  entities,
  syncStatus,
  bagChanged,
  newDay,
  playerAt,
  inspected,
  gameError,
] as const;
