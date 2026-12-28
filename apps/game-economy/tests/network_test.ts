/** The network of cities on the real rules: every age settles, nothing is NaN, the solved factor fills the target. */
import { assert, assertEquals } from "@std/assert";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { rulesFrom } from "../web/model/load.ts";
import { compareAge, simulateNetwork, solveFactor } from "../web/model/network.ts";
import { citiesAt } from "../web/model/cities.ts";
import { DEFAULT_SCENARIO } from "../web/model/scenario.ts";

const files = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
const rules = rulesFrom(files);
const ages = rules.ages.map((a) => a.id);

function assertFinite(v: unknown, path = "value"): void {
  if (typeof v === "number") assert(Number.isFinite(v), `${path} is ${v}`);
  else if (Array.isArray(v)) v.forEach((x, i) => assertFinite(x, `${path}[${i}]`));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) assertFinite(x, `${path}.${k}`);
}

Deno.test("every age settles at factor 1, with persons above zero and no unresolved item", () => {
  for (const a of ages) {
    const n = simulateNetwork(rules, a, DEFAULT_SCENARIO);
    assert(n.converged && !n.diverged, `age ${a} converges`);
    assert(n.persons > 0, `age ${a} has persons`);
    assertEquals(n.unresolved.length, 0, `age ${a} unresolved`);
    assertEquals(n.cities.length, citiesAt(a));
  }
});

Deno.test("no city silently over the cap at factor 1", () => {
  for (const a of ages) {
    const n = simulateNetwork(rules, a, DEFAULT_SCENARIO);
    for (const c of n.cities) assertEquals(c.overCap, c.persons > DEFAULT_SCENARIO.cityCap, `age ${a} city ${c.index}`);
  }
});

Deno.test("the solved factor converges and no city is over the cap, every age", () => {
  for (const a of ages) {
    const s = solveFactor(rules, a, DEFAULT_SCENARIO);
    assert(s.net !== null && s.net.converged && !s.net.diverged, `age ${a} converges at the solved factor`);
    for (const c of s.net!.cities) assert(c.persons <= DEFAULT_SCENARIO.cityCap, `age ${a} city ${c.index}: ${c.persons} persons`);
    assert(s.occMax >= s.occMin, `age ${a} occupancy range`);
  }
});

Deno.test("the solved factor fills the open cities to the target", () => {
  for (const a of ages) {
    const s = solveFactor(rules, a, DEFAULT_SCENARIO);
    assert(s.factor !== null && s.net !== null, `age ${a} has a factor: ${s.reason}`);
    const total = s.net!.persons;
    assert(total >= s.target * 0.9 && total <= s.target * 1.25, `age ${a}: ${total} vs ${s.target}`);
  }
});

Deno.test("the comparison: sharing never needs more persons than one per building", () => {
  for (const a of ages) {
    const c = compareAge(rules, a, DEFAULT_SCENARIO);
    assert(c.shared <= c.onePerBuilding, `age ${a}: ${c.shared} > ${c.onePerBuilding}`);
  }
});

Deno.test("the network results have only finite numbers", () => {
  for (const a of ages) {
    const n = simulateNetwork(rules, a, DEFAULT_SCENARIO);
    assertFinite({ persons: n.persons, cities: n.cities.map((c) => ({ p: c.persons, b: c.bedsByTier, bonus: c.networkBonus })), flows: n.flows.map((f) => f.perMin) }, `age ${a}`);
  }
});
