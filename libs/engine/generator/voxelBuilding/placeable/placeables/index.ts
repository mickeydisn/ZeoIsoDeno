/** The buildings of the later ages (6 to 9) and the moving things of the map. */
import { BOATS, SHORE } from "./boats.ts";
import { INDUSTRY } from "./industry.ts";
import { MOVING } from "./moving.ts";
import { PLANETS } from "./planets.ts";
import { RAILWAY } from "./railway.ts";
import { SIGNAL } from "./signal.ts";
import { TOWN } from "./town.ts";
import { TODAY } from "./today.ts";
import type { LaterSpec } from "./spec.ts";

export type { LaterSpec } from "./spec.ts";

export const LATER: LaterSpec[] = [...INDUSTRY, ...RAILWAY, ...SIGNAL, ...TODAY, ...MOVING, ...BOATS, ...SHORE, ...PLANETS, ...TOWN];

/** Colour shades of the later ages, one per variant: brick, roof slate, white panels. */
export const LATER_COLORS = {
  brick: ["#a8533d", "#9c4a38", "#b25d42"], brickB: ["#934834", "#883f30", "#9d5039"],
  slate: ["#4d5662", "#545160", "#46585c"], slateB: ["#414955", "#474452", "#3b4a4e"], wall: ["#d3ccbb", "#d6c9ae", "#c6cbc6"],
  roof: ["#878c8a", "#7a8c84", "#8f8578"], roofGreen: ["#6e8a66", "#57807a", "#7f8a58"], roofRed: ["#a35a45", "#b06a3c", "#8a4a48"],
};
