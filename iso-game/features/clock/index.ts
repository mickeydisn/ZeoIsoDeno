// The clock feature: moves the game time and announces each new day.
import { emitNews } from "@iso-game/protocol/toScreen.ts";
import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import type { TGameHandlerAction, TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import { dayEvent } from "@iso-game/features/clock/dayClock.ts";

/** The time the page saved, sent back at start; answered by a `newDay` event. */
export interface EventSetClock extends TBaseMessage<"setClock"> {
  time: number;
}
export const setClock: TGameHandlerAction<EventSetClock> = gameAction<EventSetClock>(
  "setClock",
  (data: EventSetClock, ctx: TGameHandlerContext) => {
    const time = Number.isFinite(data.time) && data.time >= 0 ? data.time : 0;
    ctx.services.state.clockTime = time;
    const event = dayEvent(time);
    ctx.services.state.clockHour = event.hour;
    emitNews(ctx.emit, "newDay", event);
  },
);

export const clockFeature = defineFeature({ id: "clock", handlers: [setClock] as const });
