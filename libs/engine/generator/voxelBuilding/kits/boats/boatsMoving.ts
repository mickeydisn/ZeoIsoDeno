/** The moving parts of the boats (see MOVING in hameau.ts for the frame and the meaning). */
import type { Moving } from "../village/hameau.ts";
import { CRANE, SAIL_AFT, SAIL_MAIN, WHEEL_LEFT, WHEEL_RIGHT } from "./ships.ts";

/** A sail swinging a little about its mast, at x along the boat. */
const sway = (part: number, x: number, speed: number) => ({ part, pivot: [x, 0, 0] as [number, number, number], axis: [0, 0, 1] as [number, number, number], speed, swing: 0.09 });

export const BOATS_MOVING: Record<string, Moving> = {
  barque_peche: { parts: [sway(SAIL_MAIN, 0.18, 1.1)] },
  voilier: { parts: [sway(SAIL_MAIN, 0.3, 0.8), sway(SAIL_AFT, -0.62, 1)] },
  vapeur: { parts: [WHEEL_LEFT, WHEEL_RIGHT].map((part, i) => ({ part, pivot: [-0.1, i ? 0.71 : -0.71, 0.31], axis: [0, 1, 0], speed: 3 })) },
  cargo: { parts: [{ part: CRANE, pivot: [0.18, 0, 1.3], axis: [0, 0, 1], speed: 0.5, swing: 0.5 }] },
};
