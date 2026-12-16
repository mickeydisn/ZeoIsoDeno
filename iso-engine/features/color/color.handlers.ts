import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";

// -------------------------------------
export interface EventSetColor extends TBaseMessage<"setColor"> {
  r: number;
  g: number;
  b: number;
}
export const setColor: TGameHandlerAction<EventSetColor> = gameAction<
  EventSetColor
>(
  "setColor",
  (data: EventSetColor, _ctx: TGameHandlerContext) => {
    _ctx.tools.state("color").setActiveColor(data.r, data.g, data.b);
  },
);

// -------------------------------------

export const colorHandlers = [
  setColor,
] as const;
