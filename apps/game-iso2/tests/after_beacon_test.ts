/** After the beacon of a world, in Iso game 2: people who live there, then the beacon of the other one; nothing of it in the other games. */
import { assertEquals } from "@std/assert";
import { currentObjective, progressOf } from "../../../libs/engine/game/goals/objectives.ts";
import { rulesOn } from "../../../libs/engine/game/land/planets.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { nextLine, planetGoals } from "../../../libs/web/gameUi/travel/planetGoals.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";

const base = checkRules(JSON.parse(await readGameText())).rules, rules = isoRules(base);
/** On a planet with its beacon up: `people` there, and what the other worlds have. */
const at = (planet: string, people: number, worlds: object = {}) => ({
  planet, flag: true, worlds: { home: {}, ...worlds }, done: [`m_${planet}`, `l_${planet}`, `p_${planet}`], unlocks: [], placed: [], citizens: Array.from({ length: people }, () => ({})),
  inventory: { size: 10, slots: [] }, queue: [], tools: [], stats: { produced: {}, consumed: {}, crafted: {}, recent: [] }, age: 9, time: 0, harvested: {}, paths: {},
}) as unknown as GameState;

for (const [planet, other] of [["lune", "oceane"], ["oceane", "lune"]]) {
  Deno.test(`${planet}: eight people, then the beacon of ${other}`, () => {
    const on = rulesOn(rules, planet), s = at(planet, 4), first = currentObjective(s, on, "phase")!;
    assertEquals([first.id, progressOf(first.when, s, on)], [`c_${planet}`, { have: 4, need: 8 }]);
    const settled = at(planet, 8);
    settled.done.push(`c_${planet}`);
    const next = currentObjective(settled, on, "phase")!;
    assertEquals([next.id, progressOf(next.when, settled, on)], [`o_${planet}`, { have: 1, need: 2 }]);
    assertEquals(progressOf(next.when, at(planet, 8, { [other]: { flag: true } }), on).have, 2);
    assertEquals(planetGoals(settled, on).map((g) => g.done), [true, true, true, true, false]);
    assertEquals(typeof nextLine(settled, on), "string");
    assertEquals(nextLine(settled, rulesOn(base, planet)), null);
    assertEquals(currentObjective(settled, rulesOn(base, planet), "phase"), null);
  });
}
