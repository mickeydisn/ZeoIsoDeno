
import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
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
  const tile = map.getTile(x, y);
  return tile.toJsonInfo();
});

// -------------------------------------

export const queryHandlers = [
  query_infoCell,
] as const;
