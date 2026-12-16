import { gobalGameState } from "../states/gameState.ts";

import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import { clickTile } from "@iso-game/handlers/game/handler/tileInput.ts";

// -------------------------------------
// Click a tile given by the page (grid cell around the player, or world
// x/y; default: the player's tile). Same pipeline as `mouseClick`.
export interface EventToolClick extends TBaseMessage<"toolClick"> {
  gridX?: number;
  gridY?: number;
  x?: number;
  y?: number;
}
export const toolClick: TGameHandlerAction<EventToolClick> = gameAction<
  EventToolClick
>("toolClick", async (data: EventToolClick, _ctx: TGameHandlerContext) => {
  const player = gobalGameState.playerState;
  const x = data.gridX !== undefined
    ? data.gridX + player.x - 1
    : data.x ?? player.x;
  const y = data.gridY !== undefined
    ? data.gridY + player.y - 1
    : data.y ?? player.y;
  await clickTile({ x, y }, _ctx);
});
