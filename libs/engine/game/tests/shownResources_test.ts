import { assertEquals } from "@std/assert";
import { stateOf } from "../people/crewShown.ts";
import { outlineCentre, outlineOf } from "../../iso/pick.ts";
import { evolutionOf, loadMode, madeBy, nextMode, recipeBoxes, savedMode, shownOrHeld, storeLists, storeRows, storeShown } from "../goods/shownResources.ts";
import type { Citizen, GameState, Placed } from "../types.ts";
import { parse, serialize } from "../saves/save.ts";
import { game, rules } from "./helpers.ts";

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

Deno.test("detail view: a building and its parts make one box, homes count who lives there and the beds", () => {
  const post = rules.builds.find((b) => b.extractor)!, other = rules.builds.find((b) => b.extractor && b.extractor.item !== post.extractor!.item)!;
  const home = rules.builds.find((b) => b.houses)!;
  const at = (id: number, build: string, of?: number) => building(build, { id, cells: [{ x: id, y: 0 }], ...(of ? { part: { of, kind: "k", n: 1 } } : {}) });
  const s = { placed: [at(1, "slab"), at(2, post.id, 1), at(3, other.id, 1), at(4, post.id, 1), at(5, home.id)], citizens: [{ home: 5 }], unlocks: [] } as unknown as GameState;
  const boxes = recipeBoxes(rules, s);
  assertEquals(boxes.map((b) => [b.p.id, b.lines.map((l) => l.items)]), [[1, [[post.extractor!.item], [other.extractor!.item]]], [5, []]]);
  assertEquals(boxes[1].homes, { lived: 1, beds: home.houses! });
  assertEquals(boxes[0].lines[0].crew!.here, 0);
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

// the fixture rules have no workshop, relay nor goods of a second age: these are added to them
const def = (id: string, more: object) => ({ ...rules.builds[0], id, name: id, role: "other", houses: 0, extractor: undefined, workshop: undefined, ...more });
const crewed = {
  ...rules,
  items: [...rules.items, ...["a", "b", "c", "d", "e"].map((id) => ({ id, name: id, age: 1 })), { id: "late", name: "late", age: 2 }],
  builds: [
    ...rules.builds,
    def("shop", { role: "workshop", workshop: { in: [], out: [{ id: "a", n: 1 }] } }),
    def("cutter", { role: "workshop", workshop: { in: [], out: [{ id: "b", n: 1 }] } }),
    def("porterage", { role: "relay", porters: 2 }),
    def("shed", { role: "depot", capacity: 100 }),
    def("aged", { role: "depot", capacity: 100, storeAge: 1 }),
    def("barn", { role: "depot", capacity: 100, storeAge: 1, grows: { kinds: [{ id: "stock", name: "Tas couverts", accepts: ["late"], gives: { capacity: 50 } }] } }),
  ],
} as unknown as typeof rules;
const citizen = (job: number, phase: string, more: Partial<Citizen> = {}) => ({ job, phase, home: 0, why: null, ...more }) as unknown as Citizen;
const code = (c: string) => ({ why: { code: c, vars: {} } });

Deno.test("worker state: resting, blocked, waiting, at work, walking", () => {
  const states = [citizen(1, "sleep", code("output_full")), citizen(1, "work", code("output_full")), citizen(1, "wait", { stuck: true }), citizen(1, "work", code("input_empty")), citizen(1, "gather", code("enough_stock")), citizen(1, "wait"), citizen(1, "cut"), citizen(1, "toStore")].map(stateOf);
  assertEquals(states, ["rest", "stuck", "stuck", "wait", "wait", "wait", "work", "walk"]);
});

Deno.test("detail view: a composed workshop, places of the same product merged, empty and off places", () => {
  const part = (id: number, build: string, n: number, more: Partial<Placed> = {}) => building(build, { id, part: { of: 1, kind: "k", n }, ...more });
  const s = {
    placed: [building("slab", { id: 1, cells: [] }), part(2, "shop", 2), part(3, "shop", 1), part(4, "cutter", 3), part(5, "cutter", 1, { conf: { off: true } })],
    citizens: [citizen(2, "work"), citizen(3, "sleep")],
    unlocks: [],
  } as unknown as GameState;
  const [box] = recipeBoxes(crewed, s);
  const [made, idle] = box.lines;
  assertEquals([box.lines.length, made.crew], [2, { here: 2, places: 3, dots: ["work", "rest", "empty"], off: false }]);
  assertEquals([idle.crew!.here, idle.crew!.places, idle.crew!.off], [0, 3, false]);
  const off = recipeBoxes(crewed, { ...s, placed: [s.placed[0], s.placed[4]] })[0].lines[0].crew!;
  assertEquals([off.here, off.places, off.off], [0, 1, true]);
});

Deno.test("detail view: a relay shows its carriers, one blocked with its load holds no place", () => {
  const s = { placed: [building("porterage", { id: 1, cells: [] })], citizens: [citizen(1, "toSource"), citizen(1, "wait", { stuck: true })], unlocks: [] } as unknown as GameState;
  const [box] = recipeBoxes(crewed, s);
  assertEquals(box.lines, []);
  assertEquals(box.carriers, { here: 1, places: 2, dots: ["walk", "stuck", "empty"], off: false });
});

Deno.test("detail view: a home counts its beds, all of them lived in too", () => {
  const home = rules.builds.find((b) => b.houses)!;
  const s = { placed: [building(home.id, { id: 1, cells: [] })], citizens: Array(home.houses).fill({ home: 1, job: null }), unlocks: [] } as unknown as GameState;
  assertEquals(recipeBoxes(rules, s)[0].homes, { lived: home.houses!, beds: home.houses! });
});

Deno.test("list of a storage by age: a line per age summed over the depots, six items then the rest, goods with no place dimmed", () => {
  const a = building("aged", { store: [..."abcdefg"].map((id, i) => ({ id, n: i + 1 })).concat({ id: "late", n: 7 }) });
  const rows = storeRows(crewed, [a, building("aged", { store: [{ id: "a", n: 10 }] })]);
  assertEquals(rows.map((x) => [x.text, x.dim, x.more]), [["Âge 1  38 / 200", false, 1], ["Sans place", true, 0]]);
  assertEquals(rows[0].held![0], { item: "a", n: 11 });
  assertEquals(rows[1].held, [{ item: "late", n: 7 }]);
  // with a depot for any age beside it, the goods of another age go there
  assertEquals(storeRows(crewed, [a, building("shed")]).map((x) => x.text.split("  ")[0]), ["Âge 1", "Tous âges", "Sans place"]);
  // the places of a block with a list have the name of the block
  const barn = building("barn", { grow: { done: [{ kind: "stock", n: 1 }] } as Placed["grow"], store: [{ id: "a", n: 5 }, { id: "late", n: 7 }] });
  assertEquals(storeRows(crewed, [barn]).map((x) => [x.text, x.held!.map((h) => h.item)]), [["Âge 1  5 / 100", ["a"]], ["Tas couverts  7 / 50", ["late"]]]);
  // chosen items win over the ages
  assertEquals(storeRows(crewed, [building("aged", { conf: { stacks: { a: 1 } } })]).map((x) => x.text), ["0 / 60"]);
});

Deno.test("a relay that is part of a storage keeps its places when the game is read again", () => {
  const s = game(), at = { r: 0, progress: 1, built: true, store: [], input: [], worker: null, supply: null };
  s.placed = [{ ...at, id: 1, build: "woodpile", x: 0, y: 0, cells: [{ x: 0, y: 0 }] }, { ...at, id: 2, build: "relay", x: 1, y: 0, cells: [{ x: 1, y: 0 }], part: { of: 1, kind: "relay", n: 2, porters: 4 } }];
  s.nextId = 3;
  assertEquals(parse(serialize(s)).state!.placed.find((p) => p.id === 2)?.part?.porters, 4);
});

// a composed building of one kind of piece, and two buildings of one size with something better
const grows = { config: "c", max: 8, sizes: [4, 8], reach: 3, kinds: [{ id: "k", name: "k", target: "H", steps: 1, cost: [], seconds: 1 }] };
const plank = [{ id: "plank", n: 2 }];
const evolving = {
  ...rules,
  builds: [
    ...rules.builds,
    def("evo_big", { grows, levels: [{ level: 2, age: 1, cost: plank, gain: "size", bonus: 8 }] }),
    def("evo_small", { levels: [{ level: 2, age: 1, cost: plank, gain: "speed", bonus: 0.25 }, { level: 3, age: 9, cost: plank, gain: "speed", bonus: 0.5 }] }),
    def("evo_store", { role: "depot", capacity: 10, upgrades: ["evo_better"], cost: [] }),
    def("evo_better", { role: "depot", capacity: 20, age: 1, cost: plank }),
  ],
} as unknown as typeof rules;
const town = (placed: Placed[], planks = 0) => ({ placed, citizens: [], unlocks: [], age: 1, inventory: { size: 9, slots: planks ? [{ id: "plank", n: planks }] : [] } }) as unknown as GameState;
const grown = (n: number, order?: number, more: Partial<Placed> = {}) =>
  building("evo_big", { id: 1, cells: [], grow: { done: [{ kind: "k", n }], grown: [[0, 0, 0, 0, -1]], ...(order ? { order: { units: [{ kind: "k", n: order }], got: [] } } : {}) } as unknown as Placed["grow"], ...more });
const evo = (s: GameState) => evolutionOf(evolving, s).get(1);

Deno.test("evolution: a composed building with a free slot, full, with an order under way", () => {
  assertEquals(evo(town([grown(2)], 2)), { slots: { done: 2, ordered: 0, max: 4, open: true }, rise: "ready", busy: false });
  // full until its size rises: the arrow says it, hollow while the bag does not hold the price
  assertEquals(evo(town([grown(4)])), { slots: { done: 4, ordered: 0, max: 4, open: false }, rise: "lacking", busy: false });
  assertEquals(evo(town([grown(2, 1)]))!.busy, true);
  assertEquals(evo(town([grown(2, 1)]))!.slots, { done: 2, ordered: 1, max: 4, open: false });
});

Deno.test("evolution: a single building has the arrow alone, none for an age not reached, a sign while ordered", () => {
  const small = (more: Partial<Placed> = {}) => building("evo_small", { id: 1, cells: [], ...more });
  assertEquals(evo(town([small()], 2)), { slots: null, rise: "ready", busy: false });
  assertEquals(evo(town([small()])), { slots: null, rise: "lacking", busy: false });
  // the builders take it from the reserves: the bag may be empty, or hold a part of it
  const reserve = (n: number) => building("evo_better", { id: 2, cells: [], store: [{ id: "plank", n }] });
  assertEquals([evo(town([small(), reserve(2)]))!.rise, evo(town([small(), reserve(1)], 1))!.rise, evo(town([small(), reserve(1)]))!.rise], ["ready", "ready", "lacking"]);
  assertEquals(evo(town([small({ level: 2 })], 2)), undefined);
  assertEquals(evo(town([small({ rise: { kind: "level", level: 2, due: plank, got: [] } })], 2)), { slots: null, rise: null, busy: true });
  assertEquals(evo(town([small({ built: false })], 2)), undefined);
});

Deno.test("evolution: a storage gets the line alone, a part none of its own, nothing to do gives no box", () => {
  const store = building("evo_store", { id: 1, cells: [] });
  const [box] = recipeBoxes(evolving, town([store]), evolutionOf(evolving, town([store])));
  assertEquals([box.lines, box.evo], [[], { slots: null, rise: "lacking", busy: false }]);
  // the storages view is as before, and without the evolution there is no box
  assertEquals(recipeBoxes(evolving, town([store])), []);
  const s = town([grown(4, 0, { level: 2 }), building("evo_store", { id: 2, cells: [], part: { of: 1, kind: "k", n: 1 } })], 2);
  const all = evolutionOf(evolving, s);
  assertEquals([...all.keys()], [1]);
  // as in the tab: a part is not changed alone
  assertEquals(all.get(1)!.rise, null);
  const full = town([grown(8, 0, { level: 2 })]);
  assertEquals(recipeBoxes(evolving, full, evolutionOf(evolving, full)), []);
});
