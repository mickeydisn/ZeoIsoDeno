import type { TypeKeysActionUpdate } from "@iso-game/protocol/input.ts";

import { City } from "@iso-game/map/generator/city/city.ts";
import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import { gobalGameState } from "@iso-game/handlers/game/states/gameState.ts";
import { tickUpdateKeyboard } from "@iso-game/handlers/game/handler/tickUpdateKeyboard.ts";
import {
  clickTile,
  screenToWorldTile,
} from "@iso-game/handlers/game/handler/tileInput.ts";

// -------------------------------------

export interface EventGridClick extends TBaseMessage<"gridClick"> {
  x: number;
  y: number;
}
const gridClick: TGameHandlerAction<EventGridClick> = gameAction<
  EventGridClick
>("gridClick", (data: EventGridClick, _ctx: TGameHandlerContext) => {
  const x = data.x as number;
  const y = data.y as number;
  console.log("####################### gridClick CITY ");
  console.log(data);
  const _city = new City(_ctx.world, x, y);
});

// -------------------------------------
export interface EventUpdateKeyboard extends TBaseMessage<"updateKeyboard"> {
  keys: TypeKeysActionUpdate;
}
const updateKeyboard: TGameHandlerAction<EventUpdateKeyboard> = gameAction<
  EventUpdateKeyboard
>("updateKeyboard", (data: EventUpdateKeyboard, _ctx: TGameHandlerContext) => {
  tickUpdateKeyboard(gobalGameState, data.keys);
});

// -------------------------------------

export interface EventMouseScreen extends TBaseMessage<"mouseMove"> {
  x: number;
  y: number;
}
const mouseMove: TGameHandlerAction<EventMouseScreen> = gameAction<
  EventMouseScreen
>("mouseMove", (data: EventMouseScreen, _ctx: TGameHandlerContext) => {
  gobalGameState.playerUIState.setMouseScreen(
    _ctx.gameloop.canvasMapDrawer._drawCtx,
    data.x as number,
    data.y as number,
  );

  // Send the hovered tile info back to the screen
  const at = screenToWorldTile(_ctx.gameloop.canvasMapDrawer?._drawCtx);
  if (!at) return;
  const tile = FactoryMap.getInstance().getTileNoGen(at.x, at.y);
  _ctx.emit("tileInfo", { tile: tile.toJsonInfo() });
});

// -------------------------------------

export interface EventMouseClick extends TBaseMessage<"mouseClick"> {
  x: number;
  y: number;
}
const mouseClick: TGameHandlerAction<EventMouseClick> = gameAction<
  EventMouseClick
>("mouseClick", async (
  data: EventMouseClick,
  _ctx: TGameHandlerContext,
) => {
  const drawCtx = _ctx.gameloop.canvasMapDrawer._drawCtx;
  gobalGameState.playerUIState.setMouseScreen(
    drawCtx,
    data.x as number,
    data.y as number,
  );
  const tile = screenToWorldTile(drawCtx);
  if (!tile) return;
  console.log("Mouse Click Worker x:", tile.x, "y:", tile.y);
  await clickTile(tile, _ctx);
});

// -------------------------------------
// -------------------------------------
// -------------------------------------

export const interactionHandlers = [
  gridClick,
  updateKeyboard,
  mouseMove,
  mouseClick,
] as const;
