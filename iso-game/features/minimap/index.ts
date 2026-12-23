// The minimap feature: sends the page what the small map shows.
import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import type { TGameHandlerAction, TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type { GameTile } from "@iso-game/map/gameTile.ts";
import { sampleMinimap } from "./minimap.ts";

const RADIUS = 20;

/** Asked by the page a few times a second; the answer is the message's result. */
export interface EventGetMinimap extends TBaseMessage<"getMinimap"> {
  /** Tiles per cell, 1 to 8. */
  step: number;
}
export const getMinimap: TGameHandlerAction<EventGetMinimap> = gameAction<EventGetMinimap>(
  "getMinimap",
  (data: EventGetMinimap, ctx: TGameHandlerContext) => {
    const { map, state } = ctx.services;
    const step = Math.min(8, Math.max(1, Math.round(data.step) || 1));
    return sampleMinimap((x, y) => map.getTileNoGen(x, y) as GameTile | undefined, state.playerState.x, state.playerState.y, RADIUS, step);
  },
);

export const minimapFeature = defineFeature({ id: "minimap", handlers: [getMinimap] as const });
