// Mouse → world tile, and the one click pipeline.
// Used by `mouseMove`, `mouseClick`, `toolClick` and
// `GameWorker.sendHoveredTileInfo`.

import type { DrawContext } from "@iso-game/mapIso/render/type.ts";
import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import type { ToolResult } from "@iso-game/tools/type.ts";
import {
  gobalGameState,
  type GameState,
} from "@iso-game/handlers/game/states/gameState.ts";
import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";

/**
 * The world tile under the mouse, from the last position stored by
 * `playerUIState.setMouseScreen`. `null` before the first frame is drawn.
 */
export function screenToWorldTile(
  drawCtx: DrawContext | undefined,
  state: GameState = gobalGameState,
): { x: number; y: number } | null {
  if (!drawCtx?.tilesMatrix) return null;
  const half = drawCtx.tilesMatrix.size / 2;
  return {
    x: state.playerUIState.mouseWorldX + state.playerState.x - half,
    y: state.playerUIState.mouseWorldY + state.playerState.y - half,
  };
}

/**
 * The one click pipeline: tile → `tools.click(tile)` → `toolExecuted`.
 * While the menu waits for an ItemsBox picked on the map, the click picks it
 * instead of running the tool.
 */
export async function clickTile(
  tile: { x: number; y: number },
  ctx: TGameHandlerContext,
): Promise<ToolResult | null> {
  const itemsBoxStates = ctx.tools.itemsBoxStates;
  if (itemsBoxStates.isSelectingFromMap()) {
    const picked = FactoryMap.getInstance().getTile(tile.x, tile.y);
    if (picked.itemsBox) {
      itemsBoxStates.setSelectedItemsBox(picked.itemsBox);
      itemsBoxStates.setSelectingTile(false);
      ctx.emit("itemsBoxPicked", { box: picked.itemsBox });
    }
    return null;
  }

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
