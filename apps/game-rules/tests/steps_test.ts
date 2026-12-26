/** The small steps on the real rules: one never done must not hide those of the later ages. */
import { assert, assertEquals } from "@std/assert";
import { chainsOf, visibleObjectives } from "@iso-engine/game/objectives.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse } from "@iso-engine/game/save.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { keptGames, recall } from "../tools/robot/checkpoints.ts";
import { readGameText, readRules } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const ageOf = new Map(Object.entries(await readRules()).flatMap(([name, text]) => (JSON.parse(text).objectives ?? []).map((o: { id: string }) => [o.id, parseInt(name.slice(3))] as const)));
/** The small step shown after one tick of the game. */
const stepOf = (s: GameState) => visibleObjectives(reduce(s, { type: "tick", dt: 0.1 }, rules).state, rules).find((o) => o.line === "minute");

for (const name of keptGames().filter((n) => /^age\d$/.test(n))) {
  Deno.test(`steps: ${name}, the card shows a step of this age or of the one before`, () => {
    const s = parse(recall(rules, name).save).state!, step = stepOf(s);
    assert(step, "no step at all");
    assert(ageOf.get(step.id)! >= s.age - 1, `${step.id} is a step of age ${ageOf.get(step.id)}`);
  });
}

Deno.test("steps: an ore the village digs already is known, nobody has to go and touch it", () => {
  const s = parse(recall(rules, "age3").save).state!;
  s.age = 2;
  s.seen = [];
  // every step before it is done (the composed buildings of the first age are among them)
  const chain = chainsOf(rules, "minute")[0].map((o) => o.id);
  s.done = [...new Set([...s.done.filter((id) => id !== "m_ironfind"), ...chain.slice(0, chain.indexOf("m_ironfind"))])];
  s.stats.produced.iron_ore = 5;
  assertEquals(reduce(s, { type: "tick", dt: 0.1 }, rules).state.done.includes("m_ironfind"), true);
});
