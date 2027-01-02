import { defineFeature } from "@iso-game/tools/feature.ts";
import { assetTools } from "@iso-game/features/asset/asset.tools.ts";
import { AssetState, assetHandlers } from "@iso-game/features/asset/asset.handlers.ts";

/** Place and clear item assets on tiles. */
export const assetFeature = defineFeature({
  id: "asset",
  tools: assetTools,
  handlers: assetHandlers,
  state: () => new AssetState(),
});
