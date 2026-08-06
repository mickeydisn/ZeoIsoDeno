import { TypeKeysActionUpdate } from "@iso-web/js/main/keyboad.ts";
import { toolRegistry } from "@iso-game/tools/toolRegistry.ts";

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
  keys: {
    up?: number | undefined;
    down?: number | undefined;
    left?: number | undefined;
    right?: number | undefined;
  };
}
const updateKeyboard: TGameHandlerAction<EventUpdateKeyboard> = gameAction<
  EventUpdateKeyboard
>("updateKeyboard", (data: EventUpdateKeyboard, _ctx: TGameHandlerContext) => {
  tickUpdateKeyboard(gobalGameState, data.keys as TypeKeysActionUpdate);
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

  // Compute world coordinates and send tile info back to screen
  const drawCtx = _ctx.gameloop.canvasMapDrawer?._drawCtx;
  if (!drawCtx?.tilesMatrix) return;

  const x = gobalGameState.playerUIState.mouseWorldX +
    gobalGameState.playerState.x -
    drawCtx.tilesMatrix.size / 2;
  const y = gobalGameState.playerUIState.mouseWorldY +
    gobalGameState.playerState.y -
    drawCtx.tilesMatrix.size / 2;

  const tile = FactoryMap.getInstance().getTileNoGen(x, y);
  _ctx.handler.send({
    action: "tileInfo",
    tile: tile.toJsonInfo(),
  });
});

// -------------------------------------

export interface EventMouseClick extends TBaseMessage<"mouseClick"> {
  x: number;
  y: number;
}
const mouseClick: TGameHandlerAction<EventMouseClick> = gameAction<
  EventMouseClick
>("mouseClick", (
  data: EventMouseClick,
  _ctx: TGameHandlerContext,
) => {
  const tilesMatrix = _ctx.gameloop.canvasMapDrawer._drawCtx.tilesMatrix;
  gobalGameState.playerUIState.setMouseScreen(
    _ctx.gameloop.canvasMapDrawer._drawCtx,
    data.x as number,
    data.y as number,
  );
  const x = gobalGameState.playerUIState.mouseWorldX +
    gobalGameState.playerState.x -
    tilesMatrix.size / 2;
  const y = gobalGameState.playerUIState.mouseWorldY +
    gobalGameState.playerState.y -
    tilesMatrix.size / 2;

  console.log("Mouse Click Worker x:", x, "y:", y);

  // If in "pick from map" mode, select the ItemsBox from the clicked tile
  if (_ctx.toolState.itemsBoxStates.isSelectingFromMap()) {
    const tile = FactoryMap.getInstance().getTile(x, y);
    if (tile.itemsBox) {
      _ctx.toolState.itemsBoxStates.setSelectedItemsBox(tile.itemsBox);
      _ctx.toolState.itemsBoxStates.setSelectingTile(false);
      _ctx.handler.send({
        action: "itemsBoxPicked",
        box: tile.itemsBox,
      });
    }
    return;
  }

  const result = toolRegistry.executeAt(x, y, _ctx);

  // Forward result data for persistence (potion data, etc.)
  const response: Record<string, unknown> = {
    action: "toolExecuted",
    toolId: toolRegistry.getActiveId(),
    success: true,
  };
  if (result && typeof result === "object" && "potionId" in result) {
    response.potionResult = result;
  }
  _ctx.handler.send(response);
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
