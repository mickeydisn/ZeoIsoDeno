import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import type {
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";

/** The colour used by paint_color and random_shade, set by `setColor`. */
export class ColorState {
  private activeColor: [number, number, number] = [128, 128, 128]; // Default gray

  setActiveColor(r: number, g: number, b: number): void {
    this.activeColor = [r, g, b];
  }

  getActiveColor(): [number, number, number] {
    return this.activeColor;
  }
}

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
