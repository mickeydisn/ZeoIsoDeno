// Mouse → world tile, and the one click pipeline.
// Used by `mouseMove`, `mouseClick`, `toolClick` and
// `GameWorker.sendHoveredTileInfo`.

import type { DrawContext } from "@iso-game/mapIso/render/type.ts";
import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import type { ToolResult } from "@iso-game/tools/type.ts";
import type { GameState } from "@iso-game/runtime/state/gameState.ts";

/**
 * The grid cell under a screen point (`null` outside the map). Given to
 * `playerUIState.setMouseScreen`, which keeps it for `screenToWorldTile`.
 */
export function mouseTileOnScreen(
  drawCtx: DrawContext,
  screenX: number,
  screenY: number,
): { x: number; y: number } | null | undefined {
  return drawCtx.isoProject.screenToTileWithHeight(
    screenX,
    screenY,
    drawCtx.tilesMatrix,
  );
}

/**
 * The world tile under the mouse, from the last position stored by
 * `playerUIState.setMouseScreen`. `null` before the first frame is drawn.
 */
export function screenToWorldTile(
  drawCtx: DrawContext | undefined,
  state: GameState,
): { x: number; y: number } | null {
  if (!drawCtx?.tilesMatrix) return null;
  const half = drawCtx.tilesMatrix.size / 2;
  return {
    x: state.playerUIState.mouseWorldX + state.playerState.x - half,
    y: state.playerUIState.mouseWorldY + state.playerState.y - half,
  };
}

/**
 * The one click pipeline: tile → features' `beforeClick` → `tools.click(tile)`
 * → `toolExecuted`. A feature can use the click first (ItemsBox: pick a box
 * on the map); then the tool does not run.
 */
export async function clickTile(
  tile: { x: number; y: number },
  ctx: TGameHandlerContext,
): Promise<ToolResult | null> {
  if (ctx.tools.interceptClick(tile, ctx)) return null;

  // The tool saves its own changes (e.g. the potion tool saves the potion
  // and sends potionDBSynced).
  const result = await ctx.tools.click(tile, ctx);
  ctx.emit("toolExecuted", {
    toolId: ctx.tools.activeKey(),
    success: result.ok,
    reason: result.reason,
  });
  return result;
}
