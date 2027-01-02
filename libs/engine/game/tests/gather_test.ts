import { assertEquals } from "@std/assert";
import { count } from "../goods/inventory.ts";
import { reduce } from "../state.ts";
import { act, game, rules } from "./helpers.ts";

const tree = { sheet: "VoxTree", label: "vox_tree_oak" };

Deno.test("held click: one gesture also takes the neighbours that give the same thing, two at most", () => {
  const near = [{ x: 1, y: 1, ...tree }, { x: 1, y: -1, ...tree }, { x: 0, y: 1, ...tree }];
  const after = act(game(), { type: "harvest", x: 1, y: 0, ...tree, near }).state;
  assertEquals(count(after.inventory, "wood"), 3);
  assertEquals([after.hits["1,0"], after.hits["1,1"], after.hits["1,-1"], after.hits["0,1"]], [1, 1, 1, undefined]);
  // too far, or another thing: left alone
  const other = [{ x: 4, y: 0, ...tree }, { x: 1, y: 1, sheet: "VoxRock", label: "vox_rockLarge" }];
  assertEquals(count(act(game(), { type: "harvest", x: 1, y: 0, ...tree, near: other }).state.inventory, "wood"), 1);
});

Deno.test("surprise: now and then a fallen plant gives something more, always the same plant", () => {
  const rich = { ...rules, harvest: rules.harvest.map((h) => h.sheet === "VoxTree" && h.gives ? { ...h, hits: 1, find: { id: "stone", n: 1, every: 1 } } : h) };
  const got = reduce(game(), { type: "harvest", x: 1, y: 0, ...tree }, rich);
  assertEquals(count(got.state.inventory, "stone"), 1);
  assertEquals(got.events.filter((e) => e.type === "found").length, 1);
});
