/** Improvements ordered without their materials (rise.ts): brought by citizens or from the bag, made when all is there. */
import { assert, assertEquals } from "@std/assert";
import { count } from "../goods/inventory.ts";
import { capacityOf } from "../sites/levels.ts";
import { parse, serialize } from "../saves/save.ts";
import { stepCitizens } from "../people/workers.ts";
import { levelOffer } from "../sites/upgrade.ts";
import { def, game, rules } from "./growGame.ts";
import { reduce } from "../state.ts";
import type { Action, GameState, Placed } from "../types.ts";

const stand = (id: number, build: string, x: number, o: Partial<Placed> = {}): Placed => ({
  id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...o,
});

/** A woodpile to raise, a reserve holding what it asks, a home with one idle person, an empty bag. */
function camp(stock = true): GameState {
  const g = game(3);
  g.s.player = { x: 0, y: 0 };
  const price = def("woodpile").levels![0].cost;
  g.s.placed = [stand(1, "woodpile", 0, { store: [{ id: "wood", n: 7 }] }), stand(2, "woodpile", 4, { store: stock ? price.map((c) => ({ ...c })) : [] }), stand(3, "hut", -3)];
  g.s.citizens = [{ id: 10, home: 3, job: null, x: -3, y: 0, phase: "idle", route: [], leg: 0, timer: 9, carry: null, worker: null, depot: null }] as unknown as GameState["citizens"];
  g.s.nextId = 100;
  g.s.inventory = { ...g.s.inventory, slots: [] };
  return g.s;
}

const act = (s: GameState, a: Action) => {
  const r = reduce(s, a, rules);
  const no = r.events.find((e) => e.type === "refused");
  assert(!no, no?.type === "refused" ? no.reason : "");
  return r.state;
};
const why = (s: GameState, a: Action) => {
  const no = reduce(s, a, rules).events.find((e) => e.type === "refused");
  return no?.type === "refused" ? no.reason : undefined;
};
const at = (s: GameState, id = 1) => s.placed.find((p) => p.id === id)!;
/** The citizens alone walk and carry. */
function carry(s: GameState, seconds = 600): GameState {
  const c = { s: structuredClone(s), rules, events: [] };
  for (let t = 0; t < seconds && at(c.s).rise; t += 0.5) c.s.time += 0.5, stepCitizens(c, 0.5);
  return c.s;
}
const give = (s: GameState, id: string, n: number): GameState => ({ ...s, inventory: { ...s.inventory, slots: [...s.inventory.slots, { id, n }] } });
const price = () => def("woodpile").levels![0].cost;
const held = (s: GameState, item: string) => count(s.inventory, item) + s.placed.reduce((n, p) => n + [...p.store, ...p.rise?.got ?? []].reduce((a, x) => a + (x.id === item ? x.n : 0), 0), 0) + s.citizens.reduce((n, z) => n + (z.carry?.id === item ? z.carry.n : 0), 0);

Deno.test("rise: ordered with an empty bag, a citizen brings from the reserve, and it is made by itself", () => {
  const s = act(camp(), { type: "levelUp", id: 1 });
  assertEquals([at(s).level, at(s).rise?.due, at(s).rise?.got], [undefined, price(), []]);
  // meanwhile it stores as before
  assertEquals([at(s).store, capacityOf(def("woodpile"), at(s))], [[{ id: "wood", n: 7 }], def("woodpile").capacity]);
  const done = carry(s);
  assertEquals([at(done).level, at(done).rise, at(done).store], [2, undefined, [{ id: "wood", n: 7 }]]);
  assertEquals(at(done, 2).store, []);
});

Deno.test("rise: the bag gives what it has at once, the player brings the rest", () => {
  const [a, b] = price();
  let s = act(give(camp(false), a.id, a.n), { type: "levelUp", id: 1 });
  assertEquals([at(s).rise!.got, at(s).rise!.due, count(s.inventory, a.id)], [[a], [b], 0]);
  s = act(give(s, b.id, b.n), { type: "riseBring", id: 1 });
  assertEquals([at(s).level, at(s).rise], [2, undefined]);
});

Deno.test("rise: one at a time; cancelled or demolished, all that was brought comes back", () => {
  const [a] = price();
  const s = act(give(camp(false), a.id, a.n), { type: "levelUp", id: 1 });
  assertEquals(why(s, { type: "levelUp", id: 1 }), "rise_busy");
  assertEquals(levelOffer(s, rules, at(s))!.why?.code, "rise_busy");
  for (const end of [{ type: "riseCancel", id: 1 }, { type: "dismantle", id: 1 }] as Action[]) {
    const t = act(s, end);
    assertEquals(count(t.inventory, a.id), a.n + (end.type === "dismantle" ? count(act(camp(false), end).inventory, a.id) : 0));
  }
});

Deno.test("rise: what is on the way is not lost when cancelled", () => {
  const s0 = camp(), total = price().map((c) => held(s0, c.id));
  const s = act(s0, { type: "levelUp", id: 1 });
  const half = carry(s, 6);
  const t = carry(act(half, { type: "riseCancel", id: 1 }), 60);
  assertEquals(price().map((c) => held(t, c.id)), total);
});

Deno.test("rise: the save keeps an order in progress", () => {
  const [a] = price();
  const s = act(give(camp(false), a.id, 1), { type: "levelUp", id: 1 });
  const back = parse(serialize(s)).state!;
  assertEquals(at(back).rise, at(s).rise);
});

Deno.test("rise: an age lost at the end makes it wait and say why; it is made once back", () => {
  let s = act(camp(), { type: "levelUp", id: 1 });
  s.age = 1;
  s = carry(s);
  assertEquals([at(s).level, at(s).rise?.due, at(s).rise?.why?.code], [undefined, [], "level_age"]);
  s.age = 3;
  const c = { s: structuredClone(s), rules, events: [] };
  c.s.time += 1, stepCitizens(c, 1);
  assertEquals([at(c.s).level, at(c.s).rise], [2, undefined]);
});

Deno.test("rise: a change of building is ordered without materials, and made when they are brought", () => {
  const into = rules.builds.find((b) => b.id === "grow_research1")!;
  let s = camp(false);
  s.placed.push(stand(50, "school", 10));
  s.player = { x: 10, y: 0 };
  s.unlocks = rules.unlocks.map((u) => u.id);
  s = act(s, { type: "upgrade", id: 50, build: into.id });
  const rise = at(s, 50).rise;
  if (!rise) return assertEquals(at(s, 50).build, into.id); // nothing to pay: made at once
  assertEquals([at(s, 50).build, rise.kind, rise.into], ["school", "upgrade", into.id]);
  for (const c of rise.due) s = give(s, c.id, c.n);
  s = act(s, { type: "riseBring", id: 50 });
  assertEquals([at(s, 50).build, at(s, 50).rise, !!at(s, 50).grow], [into.id, undefined, true]);
});

Deno.test("rise: a building is placed without its materials, what the bag holds is paid", () => {
  const s = camp(false), cost = def("woodpile").cost;
  const t = act(give(s, cost[0].id, 1), { type: "place", build: "woodpile", x: 2, y: 2, r: 0, cells: [{ x: 2, y: 2 }] });
  const p = t.placed.at(-1)!;
  assertEquals([p.built, p.due![0], count(t.inventory, cost[0].id)], [false, { id: cost[0].id, n: cost[0].n - 1 }, 0]);
});
