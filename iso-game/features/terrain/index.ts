import { defineFeature } from "@iso-game/tools/feature.ts";
import { terrainTools } from "@iso-game/features/terrain/terrain.tools.ts";

/** Raise, lower, flatten and smooth the ground. */
export const terrainFeature = defineFeature({
  id: "terrain",
  tools: terrainTools,
});
