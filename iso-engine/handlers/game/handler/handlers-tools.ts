// Core tool messages: which tool is active, the brush size, and a click
// given by the page. Feature settings (colour, asset, building…) are handled
// in features/<id>/<id>.handlers.ts.
import { gobalGameState } from "@iso-game/handlers/game/states/gameState.ts";
import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import { clickTile } from "@iso-game/handlers/game/handler/tileInput.ts";

// -------------------------------------
export interface EventSetActiveTool extends TBaseMessage<"setActiveTool"> {
  toolId: string;
  potionId?: string | null; // optional potion ID for potion tools
}
export const setActiveTool: TGameHandlerAction<EventSetActiveTool> = gameAction<
  EventSetActiveTool
>("setActiveTool", (data: EventSetActiveTool, _ctx: TGameHandlerContext) => {
  console.log("setActiveTool received:", data.toolId, data.potionId);
  // Fresh tool state (a plateau started with the old tool does not finish
  // with the next one); a tool without brush puts the brush back to 1.
  _ctx.tools.setActive(data.toolId);
  // If a potionId is provided, store it so the use_potion tool can read it
  if (data.potionId !== undefined) {
    _ctx.tools.state("potion").setActivePotionId(data.potionId);
  }
});

// -------------------------------------
export interface EventSetBrushSize extends TBaseMessage<"setBrushSize"> {
  size: number;
}
export const setBrushSize: TGameHandlerAction<EventSetBrushSize> = gameAction<
  EventSetBrushSize
>("setBrushSize", (data: EventSetBrushSize, _ctx: TGameHandlerContext) => {
  _ctx.tools.brushStates.setBrushSize(data.size);
});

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

// -------------------------------------

export const toolHandlers = [
  toolClick,
  setActiveTool,
  setBrushSize,
] as const;
