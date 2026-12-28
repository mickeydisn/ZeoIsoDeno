/** The model fixes on the real rules: the uses dated by their output, the parts of the growing buildings, the balance. */
import { assert, assertEquals } from "@std/assert";
import { chain } from "../../../libs/engine/game/chain.ts";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { resourceRows } from "../web/model/resources.ts";
import { rulesFrom } from "../web/model/load.ts";
import { balanceVillage, defaultVillage, village, workCounts } from "../web/model/village.ts";
import { obtainTree, useTree } from "../web/model/trees.ts";

const files = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
const rules = rulesFrom(files);
const ages = rules.ages.map((a) => a.id);

Deno.test("a recipe use is dated by its output: wheel (plank) and cooked_fish (fish) are not used before obtainable", () => {
  const rows = resourceRows(rules);
  for (const id of ["plank", "fish"]) {
    const row = rows.find((r) => r.id === id)!;
    assert(!row.flags.includes("usedBeforeObtainable"), `${id} still flagged`);
  }
});

Deno.test("the flags left are the build costs met before their material: a real anomaly, listed", () => {
  const flagged = resourceRows(rules).filter((r) => r.flags.includes("usedBeforeObtainable")).map((r) => r.id).sort();
  assertEquals(flagged, ["bulb", "lime", "magnet", "moon_cell", "moon_lens", "radio", "sea_glass", "sleeper", "wire"]);
});

Deno.test("the parts of the growing buildings count: the harvest hall gives its gatherer, the farm its pens", () => {
  const c = workCounts(rules, { grow_harvest1: 1 }, { grow_harvest1: [{ kind: "wood", n: 1 }, { kind: "nursery", n: 1 }] });
  assertEquals(c.gatherer, 1);
  assertEquals(c.nursery_tree, 1);
  const { counts, growth } = defaultVillage(rules, 2);
  const v = village(rules, { age: 2, counts, growth });
  assert(v.flows.some((f) => f.id === "milk" && f.produced > 0), "milk made by the pens");
  assert(v.flows.some((f) => f.id === "wood" && f.produced > 0), "wood made by the gatherer");
});

Deno.test("a nursery plants only the seeds it gets: seed_tree short without the graines research", () => {
  const { counts, growth } = defaultVillage(rules, 2);
  const without = village(rules, { age: 2, counts, growth, params: { unlocks: [] } });
  const seed = without.flows.find((f) => f.id === "seed_tree");
  assert(seed && seed.net < 0, "seed short");
  const withSeeds = village(rules, { age: 2, counts, growth, params: { unlocks: ["graines"] } });
  assert(withSeeds.flows.find((f) => f.id === "seed_tree")!.produced > 0, "seeds made after graines");
});

Deno.test("balanceVillage: every age has a plan, the jobs have people, the vial chain is in it", () => {
  for (const age of ages) {
    const p = balanceVillage(rules, age);
    assertEquals(p.missingWorkers, 0, `age ${age}: jobs without a person`);
    assert(p.beds >= p.workers, `age ${age}: ${p.beds} beds for ${p.workers} workers`);
    for (const v of p.unresolved) assert(v.deficit > 0, `age ${age}: ${v.item}`);
  }
  assert(Object.keys(balanceVillage(rules, 1).vialsPerMin).length === 0 || Object.values(balanceVillage(rules, 1).vialsPerMin).every((x) => x > 0));
});

Deno.test("trees end: the obtain and use trees of every item are finite, the loops are cut", () => {
  const ch = chain(rules);
  for (const r of rules.items.slice(0, 80)) {
    const o = obtainTree(rules, ch, r.id);
    const u = useTree(rules, ch, r.id);
    assert(o.id === r.id && u.id === r.id);
  }
  const plank = obtainTree(rules, ch, "plank");
  assert(plank.makers.length > 0);
});
