import { toolRegistry } from "@iso-game/tools/toolRegistry.ts";

import { gobalGameState } from "../states/gameState.ts";

import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";

// -------------------------------------
export interface EventToolClick extends TBaseMessage<"toolClick"> {
  gridX?: number;
  gridY?: number;
  x?: number;
  y?: number;
}
export const toolClick: TGameHandlerAction<EventToolClick> = gameAction<
  EventToolClick
>("toolClick", async (data: EventToolClick, _ctx: TGameHandlerContext) => {
  const x = data.gridX !== undefined
    ? data.gridX + gobalGameState.playerState.x - 1
    : data.x !== undefined
    ? data.x
    : gobalGameState.playerState.x;
  const y = data.gridY !== undefined
    ? data.gridY + gobalGameState.playerState.y - 1
    : data.y !== undefined
    ? data.y
    : gobalGameState.playerState.y;

  // The tool saves its own changes (e.g. the potion tool saves the potion
  // and sends potionDBSynced), so nothing to persist here.
  await toolRegistry.executeAt(x, y, _ctx);

  _ctx.handler.send({
    action: "toolExecuted",
    toolId: _ctx.toolState.getActiveId(),
    success: true,
  });
});
