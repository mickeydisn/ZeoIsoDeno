/** Every tab renders for every age with the real rules: no NaN, undefined or Infinity in the HTML, and the escaping holds. */
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { chain } from "../../../libs/engine/game/chain.ts";
import { ageOf } from "../../../libs/engine/game/research.ts";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { rulesFrom } from "../web/model/load.ts";
import { ageDemand, resourceRows } from "../web/model/resources.ts";
import { bedsByAge, homeRows } from "../web/model/homes.ts";
import { scienceAges } from "../web/model/science.ts";
import { DEFAULT_PARAMS, balanceVillage, defaultVillage, village } from "../web/model/village.ts";
import { bonusRows } from "../web/model/bonuses.ts";
import { filterRows, itemTrees, resourcesTable } from "../web/view/resources.ts";
import { agesTab } from "../web/view/ages.ts";
import { homesTab } from "../web/view/homes.ts";
import { scienceTab } from "../web/view/science.ts";
import { proposalReport } from "../web/model/report.ts";
import { proposalTab } from "../web/view/proposal.ts";
import { esc, fmt } from "../web/view/html.ts";

const files = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
const rules = rulesFrom(files);
const ch = chain(rules);
const rows = resourceRows(rules);
const demand = ageDemand(rules);

/** No NaN, undefined or Infinity text in a rendered tab. */
function assertClean(html: string, where: string): void {
  for (const bad of ["NaN", "undefined", "Infinity"]) assert(!html.includes(bad), `${where}: "${bad}" in the html`);
}

Deno.test("escaping: text from the rules never becomes markup", () => {
  assertEquals(esc(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  assertEquals(fmt(Number.NaN), "—");
  assertEquals(fmt(Infinity), "—");
  assertStringIncludes(fmt(1234.5), "1");
});

Deno.test("the resources tab: every filter, every item's two trees, no NaN", () => {
  assertClean(resourcesTable(rows, null), "table");
  assertClean(resourcesTable(filterRows(rows, { age: 2, flag: "", q: "" }), null), "age 2");
  assertEquals(filterRows(rows, { age: null, flag: "noSource", q: "" }).every((r) => r.flags.includes("noSource")), true);
  assertEquals(filterRows(rows, { age: null, flag: "", q: "BOIS" }).some((r) => r.id === "wood"), true);
  for (const r of rows) assertClean(itemTrees(rules, ch, r.id), `trees of ${r.id}`);
});

Deno.test("the ages tab renders for every age, default and balanced villages", () => {
  const homes = rules.ages.map((a) => a.id);
  for (const age of homes) {
    const d = defaultVillage(rules, age);
    const input = { age, counts: d.counts, growth: d.growth, params: { ...DEFAULT_PARAMS } };
    const report = village(rules, input);
    const dem = demand.find((x) => x.age === age) ?? { age, once: [], raw: [] };
    const html = agesTab(rules, { age, counts: d.counts, growth: d.growth, params: { ...DEFAULT_PARAMS } }, { report, demand: dem, bonuses: bonusRows(rules, input) });
    assertClean(html, `ages ${age}`);
    const plan = balanceVillage(rules, age);
    const planHtml = agesTab(rules, { age, counts: plan.counts, growth: plan.growth, params: { ...DEFAULT_PARAMS } }, { report: plan.report, demand: dem, bonuses: [] });
    assertClean(planHtml, `balanced ${age}`);
  }
});

Deno.test("the homes tab renders", () => {
  assertClean(homesTab(rules, homeRows(rules), bedsByAge(rules)), "homes");
});

Deno.test("the science tab renders for every age, with and without the bonuses", () => {
  const ages = rules.ages.map((a) => ({ id: a.id }));
  const all = scienceAges(rules);
  const bonus = scienceAges(rules, { postBonus: 0.5 });
  for (const s of all) {
    assertClean(scienceTab({ schools: 1, workers: 1, producers: 1, bag: false, homeBonus: 0 }, ages, s, { without: s, with: bonus.find((b) => b.age === s.age)! }), `science ${s.age}`);
  }
});

Deno.test("the proposal tab renders for every age selected, with no NaN and escaped text", () => {
  const rep = proposalReport(rules);
  for (const age of rules.ages.map((a) => a.id)) {
    const html = proposalTab(rules, rep, { age });
    assertClean(html, `proposal ${age}`);
    assert(!html.includes("<script"), "no script from the rules");
  }
  assert(ageOf(rules, rules.unlocks[0]) >= 1);
});
