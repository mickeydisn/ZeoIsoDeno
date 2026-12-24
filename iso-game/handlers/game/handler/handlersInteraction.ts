import type { GameTile } from "@iso-game/map/gameTile.ts";
import type { TypeKeysActionUpdate } from "@iso-game/protocol/input.ts";

import { generateCity } from "@iso-game/generators/city/cityAdapter.ts";
import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import { tickUpdateKeyboard } from "@iso-game/handlers/game/handler/tickUpdateKeyboard.ts";
import { isSolidTile, type SolidAt } from "@iso-game/handlers/game/handler/collision.ts";
import { tileLvlOn } from "@iso-game/handlers/game/handler/playerClimb.ts";
import {
  clickTile,
  mouseTileOnScreen,
  screenToWorldTile,
} from "@iso-game/handlers/game/handler/tileInput.ts";
import { log } from "@iso-engine/core/log.ts";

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
  log.debug("####################### gridClick CITY ");
  log.debug(data);
  generateCity(_ctx.services, x, y);
});

// -------------------------------------
export interface EventUpdateKeyboard extends TBaseMessage<"updateKeyboard"> {
  keys: TypeKeysActionUpdate;
}
const updateKeyboard: TGameHandlerAction<EventUpdateKeyboard> = gameAction<
  EventUpdateKeyboard
>("updateKeyboard", (data: EventUpdateKeyboard, _ctx: TGameHandlerContext) => {
  const { map, options, state } = _ctx.services;
  const solid: SolidAt = (x, y) => isSolidTile(map.getTileNoGen(x, y) as GameTile | undefined);
  tickUpdateKeyboard(state, data.keys, tileLvlOn(map), options.collision ? solid : undefined, options.settle);
});

// -------------------------------------

export interface EventMouseScreen extends TBaseMessage<"mouseMove"> {
  x: number;
  y: number;
}
const mouseMove: TGameHandlerAction<EventMouseScreen> = gameAction<
  EventMouseScreen
>("mouseMove", (data: EventMouseScreen, _ctx: TGameHandlerContext) => {
  const { state, map } = _ctx.services;
  const drawCtx = _ctx.gameloop.canvasMapDrawer._drawCtx;
  state.playerUIState.setMouseScreen(() =>
    mouseTileOnScreen(drawCtx, data.x as number, data.y as number)
  );

  // Send the hovered tile info back to the screen
  const at = screenToWorldTile(drawCtx, state);
  if (!at) return;
  const tile = map.getTileNoGen(at.x, at.y) as GameTile;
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
  const state = _ctx.services.state;
  state.playerUIState.setMouseScreen(() =>
    mouseTileOnScreen(drawCtx, data.x as number, data.y as number)
  );
  const tile = screenToWorldTile(drawCtx, state);
  if (!tile) return;
  log.debug("Mouse Click Worker x:", tile.x, "y:", tile.y);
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
