/** How the citizens look and move, from their trade (trades.ts), the age and what they do. */
import type { Trade } from "@iso-engine/game/trades.ts";
import type { Citizen } from "@iso-engine/game/types.ts";
import type { Look } from "../../../libs/3d/character/people/outfit.ts";
import type { ClipName } from "../../../libs/3d/character/people/poser.ts";
import { TOOLS } from "../../../libs/3d/character/people/outfit.ts";

/** The same citizen, the same person. */
export const lookOfCitizen = (trade: Trade, age: number, id: number): Look => ({ sex: id % 2 ? "female" : "male", trade, age, v: Math.floor(id / 2) % 12 });

/** What he is doing now. */
export function clipOf(z: Citizen, trade: Trade, moving: boolean): ClipName {
  if (moving) return z.carry?.n ? "carry" : "walk";
  const working = z.phase === "build" || ((z.phase === "gather" || z.phase === "cut") && !z.why);
  if (!working) return "idle";
  if (z.phase === "build" || trade === "smith" || trade === "cook") return "hammer";
  return TOOLS[trade] ? "swing" : "gather";
}
