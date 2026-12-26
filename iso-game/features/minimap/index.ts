// The minimap feature: sends the page what the small map shows.
import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import type { TGameHandlerAction, TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type { GameTile } from "@iso-game/map/gameTile.ts";
import type { Minimap } from "../../core/types.ts";

// The minimap: the colours of a square around the player, one value per cell (pure).

/** A cell the map has not loaded. */
export const UNKNOWN_CELL = -1;
export const BUILDING_COLOUR = 0x9a6a45;

export type MiniTile = { color: number[]; building?: unknown; entities?: unknown[] } | null | undefined;

export type { Minimap };

export function sampleMinimap(at: (x: number, y: number) => MiniTile, x: number, y: number, radius: number, step: number): Minimap {
  const size = radius * 2 + 1;
  const cells: number[] = [];
  const citizens: number[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const tile = at(x + (col - radius) * step, y + (radius - row) * step);
      if (!tile) {
        cells.push(UNKNOWN_CELL);
        continue;
      }
      if (tile.entities?.length) citizens.push(cells.length);
      const [r, g, b] = tile.color;
      cells.push(tile.building ? BUILDING_COLOUR : (r << 16) | (g << 8) | b);
    }
  }
  return { size, step, x, y, cells, citizens };
}

// -------------------------------------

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
