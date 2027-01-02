import { defineFeature } from "@iso-game/tools/feature.ts";
import { buildingTools } from "@iso-game/features/building/building.tools.ts";
import { BuildingState, buildingHandlers } from "@iso-game/features/building/building.handlers.ts";

/** Grow a building at the clicked tile. */
export const buildingFeature = defineFeature({
  id: "building",
  tools: buildingTools,
  handlers: buildingHandlers,
  state: () => new BuildingState(),
});
