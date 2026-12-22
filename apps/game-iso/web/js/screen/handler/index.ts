import {
  FPS,
  infoCardPositions,
  tileInfo,
} from "./handlerTiles.ts";
import {
  assetGroups,
  assetPreview,
} from "./handlerAssets.ts";
import { toolExecuted } from "./handlerTools.ts";
import { potionDBSynced } from "./handlerPotions.ts";
import {
  itemsBoxCreated,
  itemsBoxUpdated,
  itemsBoxPicked,
  itemsBoxOverlayOpen,
  itemsBoxCleared,
} from "./handlerItemsBox.ts";

import {
  cellDetail,
  entities,
  regionTiles,
  syncStatus,
  worldReady,
} from "./handlerWorldView.ts";

import { bagChanged, gameError, inspected, newDay, playerAt } from "./handlerWorld2d.ts";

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
