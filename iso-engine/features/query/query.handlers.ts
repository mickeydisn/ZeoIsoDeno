import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { gobalGameState } from "@iso-game/handlers/game/states/gameState.ts";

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
  const x = data.x !== undefined ? data.x : gobalGameState.playerState.x;
  const y = data.y !== undefined ? data.y : gobalGameState.playerState.y;
  const tile = FactoryMap.getInstance().getTile(x, y);
  return tile.toJsonInfo();
});

// -------------------------------------

export const queryHandlers = [
  query_infoCell,
] as const;
