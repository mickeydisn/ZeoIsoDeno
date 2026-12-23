/** The quests of the water: in the chain of the minutes, done by a canal and by a high bridge, absent from the other games. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { currentObjective, progressOf } from "../../../libs/engine/game/objectives.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { isoRules } from "../web/js/play/isoRules.ts";

Deno.test("a first canal at age 3, a first high bridge at age 5, and the chain goes on", async () => {
  const base = checkRules(JSON.parse(await readGameText())).rules, rules = isoRules(base), of = (id: string) => rules.objectives.find((o) => o.id === id)!;
  assertEquals(base.objectives.some((o) => o.id === "m_canal"), false);
  for (const [before, id] of [["m_bread", "m_canal"], ["m_lighthouse", "m_high_bridge"]]) {
    const next = base.objectives.find((o) => o.id === before)!.next;
    assertEquals([of(before).next, of(id).next], [id, next]);
    assert(next);
  }
  // every quest reached in the other games still is, and the two new ones
  const walk = (r: Rules) => {
    const done: string[] = [], s = { done } as unknown as GameState;
    for (let o = currentObjective(s, r, "minute"); o; o = currentObjective(s, r, "minute")) done.push(o.id);
    return done;
  };
  assertEquals(walk(rules).filter((id) => id !== "m_canal" && id !== "m_high_bridge"), walk(base));
  assertEquals(walk(rules).length, walk(base).length + 2);
  assertEquals(progressOf(of("m_canal").when, { canals: { "0,0": 1, "1,0": 1 } } as unknown as GameState, rules), { have: 2, need: 3 });
  assertEquals(progressOf(of("m_high_bridge").when, { decks: { "0,0": 3 } } as unknown as GameState, rules), { have: 1, need: 1 });
});
