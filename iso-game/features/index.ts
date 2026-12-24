// Every feature of the game, once. Add a feature: one folder + one line here.
// The tool list, the worker handler list (and so `msgToWorker.*`) and
// `ctx.tools.state(id)` are derived from this list.
import { mergeFeatures, type FeatureStates } from "@iso-game/tools/feature.ts";
import { terrainFeature } from "@iso-game/features/terrain/index.ts";
import { layerFeature } from "@iso-game/features/layer/index.ts";
import { colorFeature } from "@iso-game/features/color/index.ts";
import { assetFeature } from "@iso-game/features/asset/index.ts";
import { itemsBoxFeature } from "@iso-game/features/itemsBox/index.ts";
import { inventoryFeature } from "@iso-game/features/inventory/index.ts";
import { minimapFeature } from "@iso-game/features/minimap/index.ts";
import { clockFeature } from "@iso-game/features/clock/index.ts";
import { inspectFeature } from "@iso-game/features/inspect/index.ts";
import { potionFeature } from "@iso-game/features/potion/index.ts";
import { buildingFeature } from "@iso-game/features/building/index.ts";
import { iso2BuildingFeature } from "@iso-game/features/iso2Building/index.ts";
import { viewFeature } from "@iso-game/features/view/index.ts";
import { queryFeature } from "@iso-game/features/query/index.ts";
import { worldViewFeature } from "@iso-game/features/worldView/index.ts";

export const FEATURES = [
  layerFeature,
  terrainFeature,
  colorFeature,
  assetFeature,
  itemsBoxFeature,
  inventoryFeature,
  buildingFeature,
  iso2BuildingFeature,
  potionFeature,
  viewFeature,
  queryFeature,
  inspectFeature,
  minimapFeature,
  clockFeature,
  worldViewFeature,
] as const;

export type GameFeatures = typeof FEATURES;
/** `ctx.tools.state(id)`: the state of each feature that has one. */
export type GameFeatureStates = FeatureStates<GameFeatures>;

/**
 * Every feature handler (the core handlers are in handlers/game/index.ts).
 * The tools are indexed from FEATURES by the ToolService (gameWorker.ts).
 */
export const FEATURE_HANDLERS = mergeFeatures(FEATURES).handlers;
