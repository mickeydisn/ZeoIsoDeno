/** The buildings of the later ages (6 to 9) and the moving things of the map. */
import { INDUSTRY } from "./industry.ts";
import { MOVING } from "./moving.ts";
import { RAILWAY } from "./railway.ts";
import { SIGNAL } from "./signal.ts";
import { TODAY } from "./today.ts";
import type { LaterSpec } from "./spec.ts";

export type { LaterSpec } from "./spec.ts";

export const LATER: LaterSpec[] = [...INDUSTRY, ...RAILWAY, ...SIGNAL, ...TODAY, ...MOVING];

/** Colour shades of the later ages, one per variant: brick, roof slate, white panels. */
export const LATER_COLORS = {
  brick: ["#a8533d", "#9c4a38", "#b25d42"], brickB: ["#934834", "#883f30", "#9d5039"],
  slate: ["#4d5662", "#545160", "#46585c"], slateB: ["#414955", "#474452", "#3b4a4e"], wall: ["#dfe4e9", "#e6e4dc", "#d5dde6"],
};
