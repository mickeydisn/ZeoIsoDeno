import { assertEquals } from "@std/assert";
import { playRules } from "../../../server/play/playRules.ts";
import { loadHabits, HABITS } from "../mayor/know/habits.ts";
import { held, reserve } from "../mayor/know/reserve.ts";
import type { Knowledge } from "../mayor/know/knowledge.ts";

const rules = await playRules();
loadHabits(rules);

/** A city of one age with one line in mind, its price already counted. */
const city = (age: number) => ({ p: { rules, s: { age } }, memory: {}, planned: [{ id: "wood", n: 600 }] } as unknown as Knowledge);

Deno.test("mayor: before the age of the train only a part of a line is asked, and no order is held back", () => {
  const from = HABITS.lever.trainFrom, firm = Math.ceil(600 * (1 + HABITS.lever.lineMargin));
  assertEquals([held(city(from - 1)), held(city(from))], [false, true]);
  assertEquals(reserve(city(from))[0].n, firm);
  assertEquals(reserve(city(from - 1))[0].n, Math.ceil(600 * (1 + HABITS.lever.lineMargin) * HABITS.lever.lineEarly));
});
