import { Growths } from "@iso-game/render/scene/growths.ts";

/** How much faster than in the game the growths of this worker play. */
export const setGrowPace = (times: number): void => void (Growths.speed = times);
