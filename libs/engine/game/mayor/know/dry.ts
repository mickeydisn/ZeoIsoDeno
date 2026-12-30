import type { Placed } from "../../types.ts";

/** A reserve that fetches what it holds (engine: storeFlow.ts), set so by the player: the mayor leaves it its goods. */
export const isLarder = (d: Placed): boolean => d.conf?.flow === "in";
