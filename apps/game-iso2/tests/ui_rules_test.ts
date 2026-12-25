/** The menu of Iso game 2 on the real rules: the tabs come with the needs, every building has its category and its reason. */
import { assert, assertEquals } from "@std/assert";
import { newGame } from "../../../libs/engine/game/state.ts";
import { checkRules, say as sayRule } from "../../../libs/engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { openTabs } from "../web/js/ui/shell/tabs.ts";
import { categoryOf } from "../../../libs/web/gameUi/build/category.ts";
import { CATEGORIES, openBuilds, opener } from "../web/js/ui/strips/buildStrip.ts";
import { missing } from "../web/js/ui/strips/card.ts";
import { mainQuest } from "../web/js/ui/hud/questCard.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules!;
const say = (code: string, vars?: Record<string, string | number>) => sayRule(rules, code, vars);
const start = () => newGame(rules, { seed: 1, start: { x: 0, y: 0 } });

Deno.test("a new game shows only the tabs it needs; an age later, all but the map", () => {
  const s = start();
  assertEquals(openTabs(s, rules, false), ["build", "bag", "quest", "view"]);
  s.age = 2;
  assertEquals(openTabs(s, rules, false), ["build", "path", "bag", "know", "quest", "town", "view"]);
  assertEquals(openTabs(s, rules, true).at(-2), "map");
});

Deno.test("every building is in a category, and none of the categories is empty", () => {
  const used = new Set(rules.builds.map((b) => categoryOf(b, rules.builds)));
  assertEquals([...used].filter((c) => !CATEGORIES.some((k) => k.id === c)), []);
  assertEquals(CATEGORIES.filter((c) => !used.has(c.id)), []);
});

Deno.test("a building that can be placed has no reason to be closed; the others say one", () => {
  const s = start(), open = openBuilds(s, rules);
  assert(open.length > 0);
  for (const b of open) assertEquals(opener(s, rules, say, b), "");
  assert(rules.builds.some((b) => /^Savoir : ./.test(opener(s, rules, say, b))));
});

Deno.test("what is missing is said with numbers and names", () => {
  const s = start();
  assertEquals(missing(s, rules, []), "");
  assert(/^Il manque 4 /.test(missing(s, rules, [{ id: "wood", n: 4 }])));
});

Deno.test("the quest shown first is the step-by-step one", () => {
  assertEquals(mainQuest(start(), rules)?.line, "minute");
});
