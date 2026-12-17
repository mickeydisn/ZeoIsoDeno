import { defineFeature } from "@iso-game/tools/feature.ts";
import { layerTools } from "@iso-game/features/layer/layer.tools.ts";

/** Set or clear the blocked and frise flags of tiles. */
export const layerFeature = defineFeature({
  id: "layer",
  tools: layerTools,
});
