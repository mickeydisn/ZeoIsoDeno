/** How the citizens look and move, from their trade (trades.ts), the age and what they do. */
import type { Trade } from "@iso-engine/game/trades.ts";
import type { Citizen } from "@iso-engine/game/types.ts";
import type { Look } from "../../../libs/3d/character/people/outfit.ts";
import type { ClipName } from "../../../libs/3d/character/people/poser.ts";
import { TOOLS } from "../../../libs/3d/character/people/outfit.ts";

/** The same citizen, the same person; far away (`lod` 2) two faces are enough. */
export const lookOfCitizen = (trade: Trade, age: number, id: number, lod: number): Look => ({
  sex: id % 2 ? "female" : "male",
  trade,
  age,
  v: (id >> 1) % (lod < 2 ? 4 : 2),
});

/** What he is doing now. */
export function clipOf(z: Citizen, trade: Trade, moving: boolean): ClipName {
  if (moving) return z.carry?.n ? "carry" : "walk";
  const working = z.phase === "build" || ((z.phase === "gather" || z.phase === "cut") && !z.why);
  if (!working) return "idle";
  if (z.phase === "build" || trade === "smith" || trade === "cook") return "hammer";
  return TOOLS[trade] ? "swing" : "gather";
}
