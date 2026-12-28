/** The reusable parts of the proposal, and the quarters, cities and links rules. Pure, on the real rules where needed. */
import { assert, assertEquals } from "@std/assert";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { rulesFrom } from "../web/model/load.ts";
import { assignWorkers, makersOf, resourcePlan, tierShares } from "../web/model/proposal.ts";
import { packQuarters, quarterKindOf, quarterSpeed, type Slot } from "../web/model/quarters.ts";
import { rawCity, citiesAt } from "../web/model/cities.ts";
import { bestLink, linkPerMin, linksFor } from "../web/model/flows.ts";
import { DEFAULT_SCENARIO } from "../web/model/scenario.ts";

const files = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
const rules = rulesFrom(files);

Deno.test("assignWorkers: same tier first, then one tier off at most, the rest unfilled", () => {
  // jobs indexed by age (0 unused), beds indexed by tier - 1: 3 jobs of age 2, beds T1 1 and T2 2
  const r = assignWorkers([0, 0, 3], [1, 2], 1);
  assertEquals(r.matched[2], 2);
  assertEquals(r.gap[2], 1);
  assertEquals(r.unfilled[2], 0);
  const none = assignWorkers([0, 0, 0, 5], [0, 1, 0], 0);
  assertEquals(none.unfilled[3], 5);
});

Deno.test("tierShares sum to one for every age", () => {
  for (let a = 1; a <= 7; a++) {
    const s = tierShares(a);
    assertEquals(s.length, a);
    assert(Math.abs(s.reduce((t, n) => t + n, 0) - 1) < 1e-9, `age ${a}`);
  }
});

Deno.test("resourcePlan: every item has a class today and a proposed one", () => {
  const plan = resourcePlan(rules);
  assertEquals(plan.length, rules.items.length);
  for (const p of plan) assert(["Flux continu", "Une fois", "Sans usage"].includes(p.proposed), p.id);
});

Deno.test("makersOf: the items of age 1 have a maker with a finite rate", () => {
  for (const item of ["root", "wood", "stone"]) {
    const m = makersOf(rules, item, 1);
    assert(m.length > 0 && Number.isFinite(m[0].rate) && m[0].rate > 0, item);
  }
});

Deno.test("quarters: the kind comes from the builds, the craft needs three workshops", () => {
  assertEquals(quarterKindOf(["smelter_iron", "kiosk"]), "smoke");
  assertEquals(quarterKindOf(["kiosk"]), "market");
  assertEquals(quarterKindOf(["carpenter", "loom"]), null);
  assertEquals(quarterKindOf(["carpenter", "loom", "bakery"]), "craft");
  assertEquals(quarterSpeed("bakery", "craft", DEFAULT_SCENARIO), 1 + DEFAULT_SCENARIO.craftBonus);
});

Deno.test("packQuarters: persons are the rounded-up sum of the loads, six workplaces at most", () => {
  const slots: Slot[] = Array.from({ length: 8 }, (_, i) => ({ item: `x${i}`, build: "carpenter", load: 0.2, age: 1, city: 0 }));
  const packs = packQuarters(slots, 6, 4);
  assertEquals(packs.length, 2);
  assertEquals(packs[0].workplaces, 6);
  assertEquals(packs[0].persons, 2); // 6 x 0.2 = 1.2 -> 2
  assertEquals(packs[1].persons, 1); // 2 x 0.2 = 0.4 -> 1
});

Deno.test("cities: a raw item goes to its biome when open, else the prairie", () => {
  assertEquals(rawCity("fish", 1), 0);
  assertEquals(rawCity("fish", 6), 4); // côte
  assertEquals(rawCity("wood", 2), 0); // prairie is first in the list
  assertEquals(rawCity("unknown_item", 6), 0);
  assertEquals(citiesAt(7), 6);
});

Deno.test("links: the best link of the age, and the links a flow needs", () => {
  assertEquals(bestLink(rules, 1, 20), null);
  assertEquals(bestLink(rules, 3, 20)?.id, "horse");
  assertEquals(bestLink(rules, 7, 20)?.id, "plane");
  assertEquals(linkPerMin(12, 4, 20), 90);
  assertEquals(linksFor(0, null), 0);
  assertEquals(linksFor(100, bestLink(rules, 3, 20)), 2);
  assertEquals(linksFor(1, null), Infinity);
});
