/** After the beacon of a world, in Iso game 2: people who live there, then the beacon of the other one; nothing of it in the other games. */
import { assert, assertEquals } from "@std/assert";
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
  Deno.test(`${planet}: enough people, then the beacon of ${other}`, () => {
    const on = rulesOn(rules, planet), first = currentObjective(at(planet, 4), on, "phase")!;
    const { need } = progressOf(first.when, at(planet, 4), on);
    assert(need > 4);
    assertEquals([first.id, progressOf(first.when, at(planet, 4), on).have], [`c_${planet}`, 4]);
    const settled = at(planet, need);
    settled.done.push(`c_${planet}`);
    const next = currentObjective(settled, on, "phase")!;
    const worlds = progressOf(next.when, settled, on);
    assert(worlds.need > worlds.have);
    assertEquals([next.id, worlds.have], [`o_${planet}`, 1]);
    assertEquals(progressOf(next.when, at(planet, need, { [other]: { flag: true } }), on).have, 2);
    const done = planetGoals(settled, on).map((g) => g.done);
    assert(done.slice(0, -1).every(Boolean) && !done.at(-1), `${done}`);
    assertEquals(typeof nextLine(settled, on), "string");
    assertEquals(nextLine(settled, rulesOn(base, planet)), null);
    assertEquals(currentObjective(settled, rulesOn(base, planet), "phase"), null);
  });
}
