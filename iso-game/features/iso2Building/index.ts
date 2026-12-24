import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import { type AnyTool, defineTool } from "@iso-game/tools/type.ts";
import type { TGameHandlerAction, TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { MAX_SIDE, placeIso2, removeIso2 } from "./iso2Building.ts";

/** The building place_iso2 puts down, set by the menu. */
export class Iso2BuildingState {
  chosen?: { label: string; w: number; h: number; turn: number };
}

export interface EventSetIso2Building extends TBaseMessage<"setIso2Building"> {
  /** Sheet label without direction (`bld_hutte`). */
  label: string;
  w: number;
  h: number;
  turn: number;
}

const side = (n: number) => Math.max(1, Math.min(MAX_SIDE, Math.floor(n) || 1));

/** Chooses the building; answers once its sheet is loaded. */
const setIso2Building: TGameHandlerAction<EventSetIso2Building> = gameAction<EventSetIso2Building>(
  "setIso2Building",
  async (data: EventSetIso2Building, ctx: TGameHandlerContext) => {
    ctx.tools.state("iso2Building").chosen = { label: data.label, w: side(data.w), h: side(data.h), turn: data.turn };
    await ctx.gameloop.assetLoader?.loadMissing(new Set([data.label]));
    return true;
  },
);

const tools: readonly AnyTool[] = [
  defineTool({
    key: "place_iso2",
    name: "Place Iso game 2 building",
    icon: "🏘️",
    category: "structure",
    execute({ x, y }, ctx) {
      const b = ctx.tools.state("iso2Building").chosen;
      if (!b) return { ok: false, reason: "No building selected" };
      return { ok: placeIso2(ctx.services.map, ctx.services.actions, { x, y, w: b.w, h: b.h }, b.label, b.turn) };
    },
  }),
  defineTool({
    key: "remove_iso2",
    name: "Remove Iso game 2 building",
    icon: "🧹",
    category: "structure",
    execute({ x, y }, ctx) {
      return { ok: removeIso2(ctx.services.map, ctx.services.actions, x, y) };
    },
  }),
];

/** Buildings of Iso game 2, as decor. */
export const iso2BuildingFeature = defineFeature({
  id: "iso2Building",
  tools,
  handlers: [setIso2Building] as const,
  state: () => new Iso2BuildingState(),
});
