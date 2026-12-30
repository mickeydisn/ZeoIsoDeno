/** The quests of the water: in the chain of the minutes, done by a canal; absent from the other games. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { currentObjective, progressOf } from "../../../libs/engine/game/goals/objectives.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";

Deno.test("a first canal after the bakery, and the chain goes on", async () => {
  const game = checkRules(JSON.parse(await readGameText())).rules, base = { ...game, settings: { ...game.settings, townTransport: true } }, rules = isoRules(base), of = (id: string) => rules.objectives.find((o) => o.id === id)!;
  assertEquals(base.objectives.some((o) => o.id === "m_canal"), false);
  for (const [before, id] of [["m_bakery", "m_canal"]]) {
    const next = base.objectives.find((o) => o.id === before)!.next;
    assertEquals([of(before).next, of(id).next], [id, next]);
    assert(next);
  }
  // every quest reached in the other games still is, and the new one
  const walk = (r: Rules) => {
    const done: string[] = [], s = { done } as unknown as GameState;
    for (let o = currentObjective(s, r, "minute"); o; o = currentObjective(s, r, "minute")) done.push(o.id);
    return done;
  };
  assertEquals(walk(rules).filter((id) => id !== "m_canal"), walk(base));
  assertEquals(walk(rules).length, walk(base).length + 1);
  assertEquals(progressOf(of("m_canal").when, { canals: { "0,0": 1, "1,0": 1 } } as unknown as GameState, rules), { have: 2, need: 3 });
  assertEquals(rules.ages, base.ages);
});

Deno.test("without the town transport, no second town", async () => {
  const base = checkRules(JSON.parse(await readGameText())).rules, rules = isoRules(base);
  assertEquals(rules.unlocks.some((u) => u.id === "seconde_ville"), false);
});
