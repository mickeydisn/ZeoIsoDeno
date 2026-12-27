/** The quests of the water and of the viaduct: in the chain of the minutes, done by a canal, a high bridge, a train on the viaduct; absent from the other games. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { currentObjective, progressOf } from "../../../libs/engine/game/objectives.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { isoRules } from "../web/js/play/isoRules.ts";

Deno.test("a first canal at age 3, a first high bridge after the lighthouse, and the chain goes on", async () => {
  const game = checkRules(JSON.parse(await readGameText())).rules, base = { ...game, settings: { ...game.settings, townTransport: true } }, rules = isoRules(base), of = (id: string) => rules.objectives.find((o) => o.id === id)!;
  assertEquals(base.objectives.some((o) => o.id === "m_canal"), false);
  for (const [before, id] of [["m_bakery", "m_canal"], ["m_lighthouse", "m_high_bridge"], ["m_viaduct", "m_viaduct_train"]]) {
    const next = base.objectives.find((o) => o.id === before)!.next;
    assertEquals([of(before).next, of(id).next], [id, next]);
    assert(next);
  }
  // every quest reached in the other games still is, and the three new ones
  const walk = (r: Rules) => {
    const done: string[] = [], s = { done } as unknown as GameState;
    for (let o = currentObjective(s, r, "minute"); o; o = currentObjective(s, r, "minute")) done.push(o.id);
    return done;
  };
  assertEquals(walk(rules).filter((id) => !["m_canal", "m_high_bridge", "m_viaduct_train"].includes(id)), walk(base));
  assertEquals(walk(rules).length, walk(base).length + 3);
  assertEquals(progressOf(of("m_canal").when, { canals: { "0,0": 1, "1,0": 1 } } as unknown as GameState, rules), { have: 2, need: 3 });
  assertEquals(progressOf(of("m_high_bridge").when, { decks: { "0,0": 3 } } as unknown as GameState, rules), { have: 1, need: 1 });
  // the age opens with the viaduct built, never with the train; an older save past it does not wait
  assertEquals(rules.ages, base.ages);
  const train = of("m_viaduct_train").when, at = (more: object) => progressOf(train, { age: 6, done: [], placed: [], ...more } as unknown as GameState, rules).have;
  assertEquals([at({}), at({ age: 7 }), at({ done: ["m_fil_res"] })], [0, 1, 1]);
});

Deno.test("without the town transport, no high bridge nor viaduct train, and no second town", async () => {
  const base = checkRules(JSON.parse(await readGameText())).rules, rules = isoRules(base);
  const ids = rules.objectives.map((o) => o.id);
  assertEquals(ids.filter((id) => id === "m_high_bridge" || id === "m_viaduct_train"), []);
  assertEquals(rules.objectives.find((o) => o.id === "m_lighthouse")!.next, base.objectives.find((o) => o.id === "m_lighthouse")!.next);
  assertEquals(rules.unlocks.some((u) => u.id === "seconde_ville"), false);
});
