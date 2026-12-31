/** The quests of this game: the chain of the minutes is that of the other games. */
import { assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { currentObjective } from "../../../libs/engine/game/goals/objectives.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";

Deno.test("the minutes go on as in the other games", async () => {
  const game = checkRules(JSON.parse(await readGameText())).rules, base = { ...game, settings: { ...game.settings, townTransport: true } }, rules = isoRules(base);
  const walk = (r: Rules) => {
    const done: string[] = [], s = { done } as unknown as GameState;
    for (let o = currentObjective(s, r, "minute"); o; o = currentObjective(s, r, "minute")) done.push(o.id);
    return done;
  };
  assertEquals(walk(rules), walk(base));
  assertEquals(rules.ages, base.ages);
});

Deno.test("without the town transport, no second town", async () => {
  const base = checkRules(JSON.parse(await readGameText())).rules, rules = isoRules(base);
  assertEquals(rules.unlocks.some((u) => u.id === "seconde_ville"), false);
});
