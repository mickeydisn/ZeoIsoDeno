import { assert, assertEquals } from "@std/assert";
import { checkRules, formatRules, say } from "../rules.ts";
import { rules } from "./helpers.ts";
import { harvestRuleFor } from "../rules/lookup.ts";

const raw = () => JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));

Deno.test("rules: the fixture has no problem and formats to its own text", () => {
  const text = Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url));
  const r = checkRules(JSON.parse(text));
  assertEquals(r.problems, []);
  assertEquals(formatRules(r.rules), text.replace(/\r\n/g, "\n"));
  // format then check again: nothing moves
  assertEquals(formatRules(checkRules(JSON.parse(formatRules(r.rules))).rules), formatRules(r.rules));
});

Deno.test("rules: garbage gives a usable rules and a list of problems", () => {
  for (const bad of [null, 5, [], "x", {}]) {
    const r = checkRules(bad);
    assert(r.problems.length > 0);
    assertEquals(r.rules.items, []);
    assert(r.rules.settings.bagSize > 0);
  }
});

Deno.test("rules: a bad entry is dropped and named, the others stay", () => {
  const f = raw();
  f.items.push({ id: "wood", name: "Doublon" }); // twice
  f.recipes[0].in = [{ id: "ghost", n: 1 }]; // unknown item
  f.settings.carry = "beaucoup";
  f.builds[1].role = "wizard";
  const r = checkRules(f);
  const all = r.problems.join("\n");
  assert(all.includes('item id "wood"'), all);
  assert(all.includes('unknown item "ghost"'), all);
  assert(all.includes("settings.carry"), all);
  assert(all.includes("unknown role"), all);
  assertEquals(r.rules.items.filter((i) => i.id === "wood").length, 1);
  assertEquals(r.rules.settings.carry, 4); // the default
  assert(r.rules.recipes.some((x) => x.id === "tablet"));
});

Deno.test("rules: a missing text is reported", () => {
  const f = raw();
  delete f.texts.bag_full;
  assert(checkRules(f).problems.some((p) => p.includes("texts.bag_full")));
});

Deno.test("rules: a chain of objectives needs one head, no loop, no unknown next", () => {
  const f = raw();
  f.objectives[0].next = "nowhere";
  assert(checkRules(f).problems.some((p) => p.includes('"nowhere" does not exist')));
  const g = raw();
  g.objectives.find((o: { id: string }) => o.id === "m_research").next = "m_wood";
  assert(checkRules(g).problems.some((p) => p.includes("first objective") || p.includes("loop")));
});

Deno.test("rules: the game cannot get stuck, a need with no way back is a problem", () => {
  const f = raw();
  // stone only from rocks that never come back
  f.harvest = f.harvest.filter((h: { label?: string }) => !(h.label ?? "").includes("small") && !(h.label ?? "").includes("rockSmall"));
  const problems = checkRules(f).problems;
  assert(problems.some((p) => p.includes("item stone") && p.includes("stuck")), problems.join("\n"));
  // the same item from something that regrows: fine again
  assertEquals(checkRules(raw()).problems, []);
});

Deno.test("rules: the most precise harvest rule wins", () => {
  const pick = (sheet: string, label: string) => harvestRuleFor(rules, sheet, label);
  assertEquals(pick("VoxTree", "vox_tree_oak")?.gives, { id: "wood", n: 3 });
  assertEquals(pick("VoxTree", "vox_tree_bushRound")?.gives, { id: "fiber", n: 2 }); // bush*
  assertEquals(pick("VoxTree", "vox_tree_fern")?.regrow, 60); // exact
  assertEquals(pick("VoxTree", "vox_cactus_tall")?.gives, null); // cactus: nothing
  assertEquals(pick("VoxRock", "vox_rockLarge")?.regrow, null); // big rock: never
  assertEquals(pick("VoxRock", "vox_stone_smallC")?.regrow, 300); // small stones come back
  assertEquals(pick("VoxFlower", "vox_grass")?.gives, { id: "fiber", n: 2 });
  assertEquals(pick("Unknown", "x"), undefined);
});

Deno.test("rules: say fills the holes and shows an unknown code as itself", () => {
  assertEquals(say(rules, "not_enough", { item: "Bois", need: 3, have: 1 }), "Pas assez de bois : il en faut 3, tu en as 1.");
  assertEquals(say(rules, "no_such_code"), "no_such_code");
});
