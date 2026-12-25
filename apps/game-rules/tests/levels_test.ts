/** The levels of the buildings, with the game's own rules. */
import { assert, assertEquals } from "@std/assert";
import { add, count } from "@iso-engine/game/inventory.ts";
import { capacityOf, levelSpeed } from "@iso-engine/game/levels.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { parse, serialize } from "@iso-engine/game/save.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { bedsOf } from "@iso-engine/game/walking.ts";
import type { GameState, Placed } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const R = checkRules(JSON.parse(await readGameText())).rules;
const def = (id: string) => R.builds.find((b) => b.id === id)!;

const stand = (id: number, build: string): Placed => ({
  id, build, x: id * 3, y: 0, r: 0, cells: [{ x: id * 3, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null,
});

function game(age: number, ...builds: string[]): GameState {
  const s = newGame(R);
  s.age = age;
  s.placed = builds.map((b, i) => stand(i + 1, b));
  for (const c of R.levelCosts!) for (const st of c.cost) s.inventory = add(s.inventory, R.items, st.id, 40).inv;
  return s;
}

Deno.test("levels: every workshop, post, depot and house may rise, the others not", () => {
  const rising = R.builds.filter((b) => ["post", "workshop", "depot", "home", "house"].includes(b.role) && !b.tableOf && !b.shop && b.age < 9);
  for (const b of rising) assert((b.levels?.length ?? 0) >= 1, b.id);
  assertEquals(def("totem").levels, undefined);
  assertEquals(def("campfire").levels, undefined);
  assertEquals(def("hut").levels!.map((l) => [l.level, l.age, l.gain]), [[2, 2, "beds"], [3, 3, "beds"]]);
});

Deno.test("levels: an age is asked, the materials are paid, people and stock stay", () => {
  const young = game(1, "hut");
  assertEquals(reduce(young, { type: "levelUp", id: 1 }, R).state, young);
  const s = game(3, "woodpile");
  s.placed[0].store = [{ id: "wood", n: 7 }];
  const two = reduce(s, { type: "levelUp", id: 1 }, R).state;
  assertEquals(two.placed[0].level, 2);
  assertEquals(two.placed[0].store, [{ id: "wood", n: 7 }]);
  const paid = def("woodpile").levels![0].cost[0];
  assertEquals(count(two.inventory, paid.id), count(s.inventory, paid.id) - paid.n);
  assertEquals(capacityOf(def("woodpile"), two.placed[0]), def("woodpile").capacity! * 1.5);
  const three = reduce(two, { type: "levelUp", id: 1 }, R).state;
  assertEquals(three.placed[0].level, 3);
  assertEquals(reduce(three, { type: "levelUp", id: 1 }, R).state, three);
});

Deno.test("levels: a house gets beds, a post gets speed, and the save keeps it", () => {
  const s = game(3, "hut", "gatherer");
  const beds = bedsOf(s, R, s.placed[0]);
  let t = reduce(s, { type: "levelUp", id: 1 }, R).state;
  t = reduce(t, { type: "levelUp", id: 2 }, R).state;
  assertEquals(bedsOf(t, R, t.placed[0]), beds + 1);
  assertEquals(levelSpeed(def("gatherer"), t.placed[1]), 1.25);
  assertEquals(parse(serialize(t)).state!.placed.map((p) => p.level), [2, 2]);
  assertEquals(parse(serialize(s)).state!.placed[0].level, undefined);
});

Deno.test("levels: all of one kind rise while the materials last", () => {
  const s = game(2, "hut", "hut", "hut");
  const t = reduce(s, { type: "levelUpAll", build: "hut" }, R).state;
  assertEquals(t.placed.map((p) => p.level), [2, 2, 2]);
  s.inventory = newGame(R).inventory;
  assertEquals(reduce(s, { type: "levelUpAll", build: "hut" }, R).state, s);
});
