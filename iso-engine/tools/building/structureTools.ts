import { defineTool, ToolConfigBrush } from "@iso-game/tools/type.ts";
import { WcBuildActions } from "@iso-game/map/generator/wcBuilding2/wcBuildAction.ts";
import { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";

/**
 * Place Building Tool
 * Generates a building structure at the clicked position using the active building configuration.
 * Building type and parameters can be configured via the building config registry and tool registry.
 */
export const placeBuildingTool = defineTool<"place_building", ToolConfigBrush>(
  "place_building",
  "Place Building",
  "🏠",
  "structure",
  (conf: ToolConfigBrush, _ctx: TGameHandlerContext) => {
    // Get current building configuration from tool registry
    const configId = _ctx.toolState.buildingStates.getBuildingConfigId();
    const params = _ctx.toolState.buildingStates.getBuildingParams();

    console.log(
      `Place Building: config=${configId}, growLoop=${params.growLoop}, pos=(${conf.x}, ${conf.y})`,
    );

    WcBuildActions.getInstance().doAction({
      func: "createBuilding",
      x: conf.x,
      y: conf.y,
      buildingType: configId,
      growLoopCount: params.growLoop ? params.growLoop : 50,
      endLoopMax: 2000,
    });
  },
);

/**
 * Export all structure tools for registration
 */
export const structureTools = [
  placeBuildingTool,
];
