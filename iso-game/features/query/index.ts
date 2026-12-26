import type { GameTile } from "@iso-game/map/gameTile.ts";
import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type {
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";

// -------------------------------------

export interface EventQueryInfoCell extends TBaseMessage<"query_infoCell"> {
  x: number;
  y: number;
}
const query_infoCell: TGameHandlerAction<EventQueryInfoCell> = gameAction<
  EventQueryInfoCell
>("query_infoCell", (data: EventQueryInfoCell, _ctx: TGameHandlerContext) => {
  const { state, map } = _ctx.services;
  const x = data.x !== undefined ? data.x : state.playerState.x;
  const y = data.y !== undefined ? data.y : state.playerState.y;
  const tile = map.getTile(x, y) as GameTile;
  return tile.toJsonInfo();
});

// -------------------------------------

export const queryHandlers = [
  query_infoCell,
] as const;

/** Questions the page asks about the map (tile info). */
export const queryFeature = defineFeature({
  id: "query",
  handlers: queryHandlers,
});
