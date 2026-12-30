/** The rules the robot plays with: those of the game the player opens (Iso game 2: life of the town, help of the hands, lighter costs). */
import { withHandHelp } from "../../../../libs/engine/game/work/handHelp.ts";
import { livelyRules } from "../../../../libs/engine/game/people/lively.ts";
import { shorterGame } from "../../../../libs/engine/game/day/pace.ts";
import { checkRules } from "../../../../libs/engine/game/rules.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";
import { readGameText } from "../../../../libs/server/rules/gameRules.ts";

export const played = (rules: Rules): Rules => shorterGame(withHandHelp(livelyRules(rules)));

/** `REGLES`: another folder of rules, to compare two sets on the same games. */
export async function playRules(): Promise<Rules> {
  const { rules, problems } = checkRules(JSON.parse(await readGameText(Deno.env.get("REGLES") || undefined))) as { rules: Rules | null; problems?: string[] };
  if (!rules) throw new Error(`the rules do not read: ${problems?.join(", ")}`);
  return played(rules);
}

/** The land the robot plays on: one the game itself draws for a new game, a flat valley. */
export const LAND = "V-YC8FEY3H";
