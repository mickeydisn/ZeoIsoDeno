/** Tools by age: a better tool is faster and has its extra, old saves load, posts can be given tools. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { parse, serialize } from "../../../libs/engine/game/saves/save.ts";
import { bestTool, gearFactor, gesture, hammerFactor, postFamily, postOffer } from "../../../libs/engine/game/work/tools.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules, problems } = checkRules(JSON.parse(await readGameText()));
const use = (id: string) => rules.items.find((i) => i.id === id)!.use!;
const ruleOf = (label: string | undefined, sheet: string) => rules.harvest.find((h) => h.sheet === sheet && h.label === label)!;

Deno.test("tools: the real rules have no problem", () => assertEquals(problems, []));

Deno.test("tools: the best owned tool of the family speeds up a gesture, with its extra", () => {
  const s = newGame(rules), tree = ruleOf(undefined, "VoxTree");
  assertEquals(gesture(tree, s, rules).speed, 1);
  s.tools.push("axe");
  assertEquals(gesture(tree, s, rules).speed, use("axe").speed);
  s.tools.push("steel_axe", "iron_axe");
  assertEquals(gesture(tree, s, rules), { speed: use("steel_axe").speed, more: use("steel_axe").more ?? 0, reach: use("steel_axe").reach ?? 0, item: "steel_axe" });
  assertEquals(bestTool(s, rules, "pickaxe"), undefined);
});

Deno.test("tools: iron, coal and copper veins need a pickaxe of iron or more", () => {
  const s = newGame(rules), coal = ruleOf("vox_ore_coal", "VoxRock");
  s.tools.push("pickaxe");
  assertEquals(gesture(coal, s, rules).speed, 1);
  s.tools.push("iron_pickaxe");
  assertEquals(gesture(coal, s, rules).speed, use("iron_pickaxe").speed);
});

Deno.test("tools: every family has a tool to craft, and each tier is faster than the one before", () => {
  for (const family of ["axe", "pickaxe", "knife", "hammer", "shovel"]) {
    const tiers = rules.items.filter((i) => i.use?.family === family).sort((a, b) => a.use!.tier - b.use!.tier);
    assert(tiers.length > 0, family);
    tiers.forEach((t, i) => {
      assert(rules.recipes.some((r) => r.out.id === t.id), t.id);
      if (i) assert(t.use!.speed > tiers[i - 1].use!.speed, t.id);
    });
  }
});

Deno.test("tools: a hammer builds faster", () => {
  const s = newGame(rules);
  assertEquals(hammerFactor(s, rules).speed, 1);
  s.tools.push("bronze_hammer");
  assertEquals(hammerFactor(s, rules), { speed: use("bronze_hammer").speed, reach: use("bronze_hammer").reach ?? 0 });
});

Deno.test("tools: a recipe of a later age asks for its research", () => {
  const s = newGame(rules);
  const r = reduce(s, { type: "craft", recipe: "iron_axe", n: 1 }, rules);
  assert(r.events.some((e) => e.type === "refused" && e.reason === "needs_first"), JSON.stringify(r.events));
});

Deno.test("tools: a post is given a spare set, paid once; it survives a save", () => {
  assertEquals(postFamily(rules, "gatherer"), "axe");
  assertEquals(postFamily(rules, "claypit"), "shovel");
  const s = newGame(rules);
  s.player = null;
  const post = { id: 7, build: "gatherer", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
  s.placed.push(post);
  assertEquals(postOffer(s, rules, post), undefined);
  s.tools.push("axe");
  s.inventory = { size: 12, slots: rules.recipes.find((r) => r.out.id === "axe")!.in.map((x) => ({ ...x })) };
  const after = reduce(s, { type: "equip", id: 7 }, rules).state;
  const given = after.placed[0];
  assertEquals(given.gear, "axe");
  assertEquals(after.inventory.slots.length, 0);
  assertEquals(gearFactor(rules, given), 1 + 0.1 * use("axe").tier);
  assertEquals(postOffer(after, rules, given), undefined); // nothing better
  assertEquals(parse(serialize(after)).state!.placed[0].gear, "axe");
});

Deno.test("paths: gravel is laid, then upgraded, and walked faster", () => {
  const s = newGame(rules);
  s.player = null;
  const kinds = ["gravel", "flagstone"].map((k) => rules.settings.pathKinds[k as "earth"]);
  s.age = Math.max(...kinds.map((k) => k.age ?? 1));
  const bill = kinds.flatMap((k) => [{ id: k.item!, n: k.n! * 2 }, ...(k.also ?? []).map((x) => ({ id: x.id, n: x.n * 2 }))]);
  s.inventory = { size: 12, slots: bill };
  const tiles = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
  const laid = reduce(s, { type: "path", tiles, on: true, kind: "gravel" }, rules).state;
  assertEquals(laid.paths["0,0"], "gravel");
  const better = reduce(laid, { type: "path", tiles, on: true, kind: "flagstone" }, rules).state;
  assertEquals(better.paths["0,0"], "flagstone");
  assertEquals(parse(serialize(better)).state!.paths["1,0"], "flagstone");
  const speeds = ["earth", "planks", "gravel", "stone", "flagstone", "asphalt"].map((k) => rules.settings.pathKinds[k as "earth"].speed);
  speeds.forEach((v, i) => i && assert(v > speeds[i - 1], String(speeds)));
});
