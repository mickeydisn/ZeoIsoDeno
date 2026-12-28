/** The levels of the buildings, with the game's own rules. */
import { assert, assertEquals } from "@std/assert";
import { add, count } from "@iso-engine/game/inventory.ts";
import { capacityOf, levelBeds, levelSpeed, nextLevel, sizeOf } from "@iso-engine/game/levels.ts";
import { growRoom } from "@iso-engine/game/growing.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { parse, serialize } from "@iso-engine/game/save.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { bedsOf } from "@iso-engine/game/effects.ts";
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
  // with an empty bag each one is ordered and waits for its materials
  s.inventory = newGame(R).inventory;
  const u = reduce(s, { type: "levelUpAll", build: "hut" }, R).state;
  assertEquals(u.placed.map((p) => [p.level, p.rise?.kind, p.rise?.due.length]), [[undefined, "level", 2], [undefined, "level", 2], [undefined, "level", 2]]);
});

const grown = (id: number, build: string, n: number, level?: number): Placed => ({
  ...stand(id, build), level: level as Placed["level"], grow: { seed: 1, done: n ? [{ kind: def(build).grows!.first ?? def(build).grows!.kinds[0].id, n }] : [], grown: [], names: [], closed: [] } as unknown as Placed["grow"],
});

Deno.test("levels: every growing building has sizes, each level raises the size, and its price exists at its age", () => {
  const growing = R.builds.filter((b) => b.grows);
  assert(growing.length >= 20);
  for (const d of growing) {
    const sizes = d.grows!.sizes!;
    // born at the last age: one size, nothing to rise to
    if (d.age === 7) {
      assertEquals([sizes, d.levels], [[d.grows!.max], undefined], d.id);
      continue;
    }
    assert(sizes?.length === 3 && sizes[2] === d.grows!.max, d.id);
    assert(sizes[0] < sizes[1] && sizes[1] < sizes[2], d.id);
    assertEquals(d.levels?.map((l) => [l.level, l.age, l.gain, l.bonus]), [[2, d.age + 1, "size", sizes[1]], [3, Math.min(d.age + 2, 7), "size", sizes[2]]], d.id);
    for (const l of d.levels!) {
      assertEquals(l.cost, R.levelCosts!.find((c) => Number(c.id) === l.age)!.cost.map((c) => ({ id: c.id, n: c.n * (l.level - 1) })), d.id);
      assertEquals(l.beds, d.houses ? l.level - 1 : undefined, d.id);
    }
    // with what is open from the start, the first size is reached (the manufacture opens with its researches)
    const open = d.grows!.kinds.flatMap((k) => k.unlock && (d.id === "grow_craft3" || k.unlock.startsWith("piece_")) ? [k.unlock] : []);
    let done: { kind: string; n: number }[] = [];
    for (let i = 0; i < sizes[0]; i++) {
      const next = growRoom(d.grows!, done, [], open, sizes[0]).next[0];
      if (!next) break;
      done = [...done, { kind: next, n: 1 }];
    }
    assertEquals(done.length, sizes[0], d.id);
  }
});

Deno.test("levels: a saved home keeps its beds and all that stands, whatever its level and size", () => {
  for (const d of R.builds.filter((b) => b.grows && b.houses)) {
    const s = game(9, d.id);
    for (const level of [1, 2, 3]) {
      for (let n = 1; n <= d.grows!.max; n++) {
        const p = grown(1, d.id, n, level);
        // as before the sizes: the beds of the level really bought
        assertEquals(levelBeds(d, p), level - 1, `${d.id} ${level} ${n}`);
        assert(sizeOf(d, p) >= n, `${d.id} ${level} ${n}`);
        assertEquals(bedsOf(s, R, p), bedsOf(s, R, { ...p, level: undefined }) + level - 1);
        const next = nextLevel(d, p);
        if (next) assert(next.bonus > sizeOf(d, p) && next.beds! >= levelBeds(d, p), `${d.id} ${level} ${n}`);
      }
    }
  }
});
