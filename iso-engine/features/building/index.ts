import { defineFeature } from "@iso-game/tools/feature.ts";
import { buildingTools } from "@iso-game/features/building/building.tools.ts";
import { buildingHandlers } from "@iso-game/features/building/building.handlers.ts";
import { BuildingState } from "@iso-game/features/building/building.state.ts";

/** Grow a building (wcBuilding2) at the clicked tile. */
export const buildingFeature = defineFeature({
  id: "building",
  tools: buildingTools,
  handlers: buildingHandlers,
  state: () => new BuildingState(),
});
