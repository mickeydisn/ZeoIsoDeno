import { type AnyTool, defineTool } from "@iso-game/tools/type.ts";
import { log } from "@iso-engine/core/log.ts";

/**
 * Place Building Tool
 * Grows a building at the clicked tile with the active building config
 * (set by the menu: `setBuildingConfig`, `setBuildingParams`).
 */
export const placeBuildingTool = defineTool({
  key: "place_building",
  name: "Place Building",
  icon: "🏠",
  category: "structure",
  execute({ x, y }, ctx) {
    const configId = ctx.tools.state("building").getBuildingConfigId();
    const params = ctx.tools.state("building").getBuildingParams();

    log.debug(
      `Place Building: config=${configId}, growLoop=${params.growLoop}, pos=(${x}, ${y})`,
    );

    ctx.services.buildActions.doAction({
      func: "createBuilding",
      x,
      y,
      buildingType: configId,
      growLoopCount: params.growLoop ? params.growLoop : 50,
      endLoopMax: 2000,
    });
    return { ok: true };
  },
});

/** The feature's tools (typed: see `Feature` in tools/feature.ts). */
export const buildingTools: readonly AnyTool[] = [
  placeBuildingTool,
];
