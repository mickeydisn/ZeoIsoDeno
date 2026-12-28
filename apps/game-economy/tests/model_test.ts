/** The economy model on the real rules: hand-checkable numbers, and every module for every age without NaN or Infinity. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { crewFactor } from "../../../libs/engine/game/conf.ts";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { ageDemand, resourceRows } from "../web/model/resources.ts";
import { bedsByAge, homeBeds, homeRows } from "../web/model/homes.ts";
import { bagRatePerMin, lessonSeconds, schoolRatePerMin, scienceAges } from "../web/model/science.ts";
import { defaultVillage, village } from "../web/model/village.ts";
import { rulesFrom } from "../web/model/load.ts";

const files = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
const rules = rulesFrom(files);
const ages = rules.ages.map((a) => a.id);

/** Every number in the value is finite (no NaN, no Infinity), at any depth. */
function assertFinite(v: unknown, path = "value"): void {
  if (typeof v === "number") assert(Number.isFinite(v), `${path} is ${v}`);
  else if (Array.isArray(v)) v.forEach((x, i) => assertFinite(x, `${path}[${i}]`));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) assertFinite(x, `${path}.${k}`);
}

Deno.test("crew: two people make a workshop 1.8 times faster, one person is one", () => {
  assertEquals(crewFactor(1), 1);
  assertAlmostEquals(crewFactor(2), 1.8);
  assertAlmostEquals(crewFactor(3), 2.6);
});

Deno.test("beds: cabane_a gives 3 beds (houses), a grown home more than its base", () => {
  assertEquals(homeBeds(rules, "cabane_a"), 3);
  assertEquals(homeBeds(rules, "cabane_a", [], ["pain"]), 3);
  const grown = homeRows(rules).find((h) => h.id === "grow_home1")!;
  assert(grown.bedsAtMax > grown.houses, `grow_home1 at max: ${grown.bedsAtMax}`);
});

Deno.test("teaching: 5 tablets with one study1 (3 s a vial) take 15 s; the bag adds 10 vials a minute", () => {
  const cost = [{ id: "tablet", n: 5 }];
  assertAlmostEquals(schoolRatePerMin(rules, "study1"), 20);
  assertAlmostEquals(lessonSeconds(rules, cost, { bag: false, schools: [{ build: "study1", workers: 1 }], homeBonus: 0 })!, 15);
  assertAlmostEquals(bagRatePerMin(rules), 10);
  // bag (10 a minute) + study1 (20 a minute) = 30 a minute = 0.5 vial a second: 5 vials take 10 s
  assertAlmostEquals(lessonSeconds(rules, cost, { bag: true, schools: [{ build: "study1", workers: 1 }], homeBonus: 0 })!, 10);
  assertEquals(lessonSeconds(rules, cost, { bag: false, schools: [], homeBonus: 0 }), null);
});

Deno.test("village: 2 cabane_a and no job: 6 beds, 6 people without work", () => {
  const v = village(rules, { age: 2, counts: { cabane_a: 2 } });
  assertEquals(v.beds, 6);
  assertEquals(v.population, 6);
  assertEquals(v.wanted, 0);
  assertEquals(v.surplusBeds, 6);
  assertEquals(v.missingWorkers, 0);
});

Deno.test("village: a fed village eats one meal of one piece a citizen every 180 s", () => {
  const v = village(rules, { age: 2, counts: { cabane_a: 2 }, params: { fed: true, unlocks: ["pain"] } });
  assertEquals(v.food.item, "bread");
  assertEquals(v.food.mealSize, 6);
  assertAlmostEquals(v.food.perMin, 6 * 60 / 180);
});

Deno.test("every module runs for every age, and nothing is NaN or Infinity", () => {
  assert(ages.length > 0);
  assertFinite(resourceRows(rules));
  assertFinite(ageDemand(rules));
  assertFinite(homeRows(rules));
  assertFinite(bedsByAge(rules));
  assertFinite(scienceAges(rules));
  for (const age of ages) {
    const { counts, growth } = defaultVillage(rules, age);
    const v = village(rules, { age, counts, growth, params: { fed: true, unlocks: [] } });
    assertFinite(v);
    assertFinite(village(rules, { age, counts, growth, params: { winter: true, grade: 2, homeBonus: 0.15, unlocks: rules.unlocks.map((u) => u.id) } }));
  }
});
