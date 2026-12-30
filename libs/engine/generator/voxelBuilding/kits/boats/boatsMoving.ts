/** The moving parts of the boats (see MOVING in hameau.ts for the frame and the meaning). */
import type { Moving } from "../village/hameau.ts";
import { SAIL_MAIN } from "./boats.ts";

/** A sail swinging a little about its mast, at x along the boat. */
const sway = (part: number, x: number, speed: number) => ({ part, pivot: [x, 0, 0] as [number, number, number], axis: [0, 0, 1] as [number, number, number], speed, swing: 0.09 });

export const BOATS_MOVING: Record<string, Moving> = {
  barque_peche: { parts: [sway(SAIL_MAIN, 0.18, 1.1)] },
};
