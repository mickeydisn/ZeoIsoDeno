import { assertEquals } from "@std/assert";
import { outlineCentre, outlineOf } from "../../iso/pick.ts";
import { loadMode, madeBy, nextMode, recipeBoxes, savedMode, shownOrHeld, storeLists, storeRows, storeShown } from "../shownResources.ts";
import type { GameState, Placed } from "../types.ts";
import { rules } from "./helpers.ts";

const building = (build: string, more: Partial<Placed> = {}) => ({ build, built: true, store: [], input: [], ...more }) as unknown as Placed;

Deno.test("resources of a building: what is set, else what is made, else the biggest stacks held", () => {
  const r = rules;
  const depot = r.builds.find((b) => b.role === "depot")!.id, maker = r.builds.find((b) => b.extractor)!;
  const store = [{ id: "wood", n: 2 }, { id: "stone", n: 9 }, { id: "fiber", n: 5 }, { id: "plank", n: 0 }];
  assertEquals(shownOrHeld(r, building(depot, { store, conf: { only: ["iron_ore"] } })), ["iron_ore"]);
  assertEquals(shownOrHeld(r, building(maker.id, { store })), [maker.extractor!.item]);
  assertEquals(shownOrHeld(r, building(depot, { store })), ["stone", "fiber"]);
  assertEquals(shownOrHeld(r, building(depot, { input: [{ id: "clay", n: 1 }] })), ["clay"]);
  assertEquals(shownOrHeld(r, building(depot)), []);
  assertEquals(shownOrHeld(r, building(depot, { built: false, store })), []);
});

Deno.test("the icon goes in the middle of what is drawn", () => {
  // 4 x 4 squares of 8 px, the lower half full
  const cell = { cw: 32, ch: 32 } as Parameters<typeof outlineOf>[0];
  assertEquals(outlineCentre(outlineOf(cell, 8, 4, Array.from({ length: 16 }, (_, i) => i < 8 ? 0 : 255))), [16, 24]);
});

Deno.test("detail view: Alt goes round three views, an old saved \"1\" is still one of them", () => {
  assertEquals([nextMode("off"), nextMode("stores"), nextMode("recipes")], ["stores", "recipes", "off"]);
  assertEquals([null, "0", "1", "2", "x"].map(loadMode), ["off", "off", "stores", "recipes", "off"]);
  assertEquals(loadMode(savedMode("recipes")), "recipes");
});

Deno.test("detail view: storages keep, the others make", () => {
  const depot = rules.builds.find((b) => b.role === "depot")!.id, post = rules.builds.find((b) => b.extractor)!;
  const store = [{ id: "stone", n: 9 }];
  assertEquals([storeShown(rules, building(depot, { store })), madeBy(rules, building(depot, { store }))], [["stone"], []]);
  assertEquals([storeShown(rules, building(post.id, { store })), madeBy(rules, building(post.id, { store }))], [[], [post.extractor!.item]]);
});

Deno.test("detail view: a building and its parts make one box, homes count who lives there and the free beds", () => {
  const post = rules.builds.find((b) => b.extractor)!, other = rules.builds.find((b) => b.extractor && b.extractor.item !== post.extractor!.item)!;
  const home = rules.builds.find((b) => b.houses)!;
  const at = (id: number, build: string, of?: number) => building(build, { id, cells: [{ x: id, y: 0 }], ...(of ? { part: { of, kind: "k", n: 1 } } : {}) });
  const s = { placed: [at(1, "slab"), at(2, post.id, 1), at(3, other.id, 1), at(4, post.id, 1), at(5, home.id)], citizens: [{ home: 5 }], unlocks: [] } as unknown as GameState;
  const boxes = recipeBoxes(rules, s);
  assertEquals(boxes.map((b) => [b.p.id, b.items]), [[1, [post.extractor!.item, other.extractor!.item]], [5, []]]);
  assertEquals(boxes[1].homes, { lived: 1, free: home.houses! - 1 });
});

Deno.test("list of a storage: chosen items as have / max, what is no longer chosen last and dimmed", () => {
  const depot = rules.builds.find((b) => b.role === "depot")!.id;
  const p = building(depot, { store: [{ id: "clay", n: 3 }, { id: "wood", n: 37 }], conf: { stacks: { wood: 3, stone: 1 } } });
  assertEquals(storeRows(rules, [p]).map((r) => [r.item, r.text, r.dim]), [["wood", "37 / 180", false], ["stone", "0 / 60", false], ["clay", "3", true]]);
});

Deno.test("list of a storage: nothing chosen, the five biggest then the total; empty, the total alone", () => {
  const def = rules.builds.find((b) => b.role === "depot" && b.capacity)!;
  const store = ["a", "b", "c", "d", "e", "f"].map((id, i) => ({ id, n: i + 1 }));
  const rows = storeRows(rules, [building(def.id, { store })]);
  assertEquals(rows.map((r) => r.item), ["f", "e", "d", "c", "b", null]);
  assertEquals(rows.at(-1)!.text, `21 / ${def.capacity}`);
  assertEquals(storeRows(rules, [building(def.id)]).map((r) => r.text), [`0 / ${def.capacity}`]);
});

Deno.test("list of a storage: a long choice keeps every line, one list for a building and its parts", () => {
  const depot = rules.builds.find((b) => b.role === "depot")!.id;
  const stacks = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`i${i}`, 1]));
  const at = (id: number, more: Partial<Placed>) => building(depot, { id, cells: [{ x: id, y: 0 }], ...more });
  const lists = storeLists(rules, [at(1, { conf: { stacks } }), at(2, { part: { of: 1, kind: "k", n: 1 }, store: [{ id: "i0", n: 4 }] })]);
  assertEquals([lists.length, lists[0].rows.length, lists[0].rows[0].text, lists[0].cells.length], [1, 12, "4 / 60", 2]);
});
