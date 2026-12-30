/** The biomes of the game's own rules: their resources, and the craft levels they make. Taking a building back. */
import { assert, assertEquals } from "@std/assert";
import { biomeLevel } from "@iso-engine/game/land/biomeTiers.ts";
import { add, count } from "@iso-engine/game/goods/inventory.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const R = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("each biome gives three resources of its own, no two biomes the same three", () => {
  const sets = R.biomes!.map((b) => [...new Set(b.gives.map((g) => g.id))].sort());
  for (const [i, s] of sets.entries()) assertEquals(s.length, 3, R.biomes![i].id);
  assertEquals(new Set(sets.map(String)).size, sets.length);
});

Deno.test("craft levels: from the camp's land alone up to several biomes", () => {
  const levels = R.recipes.map((r) => biomeLevel(R, r.out.id));
  assertEquals(Math.min(...levels), 1);
  assert(Math.max(...levels) >= 3, `highest level ${Math.max(...levels)}`);
});

Deno.test("taking a building back gives all its materials", () => {
  const hut = R.builds.find((b) => b.id === "grow_home1")!;
  let s = newGame(R);
  for (const st of hut.cost) s.inventory = add(s.inventory, R.items, st.id, st.n).inv;
  s = reduce(s, { type: "place", build: "grow_home1", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }] }, R).state;
  for (const st of hut.cost) assertEquals(count(s.inventory, st.id), 0);
  s = reduce(s, { type: "dismantle", id: s.placed[0].id }, R).state;
  for (const st of hut.cost) assertEquals(count(s.inventory, st.id), st.n);
});
