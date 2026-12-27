/** The day of the inhabitants (dailyLife.ts, seats.ts) with the rules of this game, and the kept save of day 8 that had stopped growing. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { growthOf } from "../../../libs/engine/game/arrivals.ts";
import { clockOf } from "../../../libs/engine/game/clock.ts";
import { onBreak, paceOf } from "../../../libs/engine/game/dailyLife.ts";
import { homesNow, lodgedAt } from "../../../libs/engine/game/homes.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import { grownSeats, spotsOf, takenSeats } from "../../../libs/engine/game/seats.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { Citizen, GameEvent, GameState, Placed, WorldView } from "../../../libs/engine/game/types.ts";
import { readOldHousesText } from "../../../libs/engine/game/tests/oldHouses.ts";
import { isoRules } from "../web/js/play/isoRules.ts";

const base = checkRules(JSON.parse(await readOldHousesText())), rules = isoRules(base.rules);
const FOODS = new Set(rules.settings.foods);
const day8 = (): GameState => {
  const r = parse(JSON.stringify(JSON.parse(Deno.readTextFileSync(new URL("../../../iso-saves/iso2/partie2-vallee-age-2-jour-8.json", import.meta.url))).content.save));
  assertEquals(r.problems, []);
  return r.state!;
};
const run = (s: GameState, seconds: number, each?: (s: GameState, events: GameEvent[]) => void, view?: WorldView): GameState => {
  for (let t = 0; t < seconds; t += 0.5) {
    const r = reduce(s, { type: "tick", dt: 0.5 }, rules, view);
    s = r.state;
    each?.(s, r.events);
  }
  return s;
};
const hour = (s: GameState) => clockOf(s.time, rules.settings, s.clockStart).hour;
/** Game seconds until this hour. */
const until = (s: GameState, h: number) => ((h - hour(s) + 24) % 24) * 60;

const building = (id: number, build: string, x: number, y: number, more: Partial<Placed> = {}): Placed =>
  ({ id, build, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more }) as Placed;
const person = (id: number, home: number, x: number, y: number, more: Partial<Citizen> = {}): Citizen =>
  ({ id, name: `P${id}`, home, job: null, depot: null, phase: "idle", x, y, carry: null, route: [], leg: 0, timer: 0, why: null, ...more });
/** A street, huts on one side, a reserve with roots, and what is given; nobody comes (no fire). */
function camp(people: number, ...placed: Placed[]): GameState {
  const s = newGame(rules, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const huts = Array.from({ length: Math.ceil(people / 2) }, (_, i) => building(100 + i, "hut", -2 * i, -1));
  s.placed = [building(1, "woodpile", 4, 1, { store: [{ id: "root", n: 40 }] }), ...huts, ...placed];
  s.unlocks = rules.unlocks.filter((u) => (u.age ?? 1) === 1 && !u.effects.fed).map((u) => u.id);
  for (let x = -40; x <= 14; x++) s.paths[`${x},0`] = "earth" as never;
  s.citizens = Array.from({ length: people }, (_, i) => person(200 + i, 100 + Math.floor(i / 2), -2 * Math.floor(i / 2), -1));
  s.nextId = 1000;
  return s;
}
const food = (s: GameState) => s.placed.flatMap((p) => p.store).reduce((n, x) => n + (FOODS.has(x.id) ? x.n : 0), 0);

Deno.test("the rules say who receives people: builds and kinds, with no problem", () => {
  assertEquals(base.problems, []);
  for (const id of ["campfire", "hearth", "totem", "banc", "village_well"]) assert(rules.builds.find((b) => b.id === id)!.seats, id);
  const kinds = rules.builds.flatMap((b) => (b.grows?.kinds ?? []).filter((k) => k.id === "worker"));
  assert(kinds.length >= 4 && kinds.every((k) => k.seats!.does.includes("eat")));
  assert(rules.builds.filter((b) => b.tableOf === "hearth").every((b) => b.fire), "a kitchen is a hearth: a fire too");
});

Deno.test("day 8: the village grows again without a campfire, to its last bed", () => {
  const s = day8(), g = growthOf(s, rules);
  assertEquals([g.people, g.beds, g.blocks], [22, 36, []]);
  assert(!s.placed.some((p) => p.build === "campfire"));
  const after = run(s, 24 * 60);
  assertEquals([after.citizens.length, growthOf(after, rules).blocks.map((b) => b.code)], [36, ["beds_full"]]);
});

Deno.test("a meal: each takes one piece out of the reserve, eats it at a decoration, and nothing else goes", () => {
  let s = camp(6, building(2, "banc", 6, 2), building(3, "banc", 2, 2)), ate = 0, most = 0;
  const before = food(s);
  s = run(s, until(s, 15), (q, e) => {
    ate += e.filter((x) => x.type === "ate").length;
    for (const seats of takenSeats(q).values()) most = Math.max(most, seats.size);
    assert(q.citizens.filter((z) => z.phase === "seat" && z.day?.seat?.spot === "2:0").length <= 2, "a bench has two seats");
  });
  assertEquals([ate, before - food(s)], [6, 6]);
  assert(most <= 2);
  assert(s.citizens.filter((z) => z.day?.cosy).length >= 5, "most of them sat to eat");
  assert(s.citizens.every((z) => !z.day?.hungry && !z.day?.food));
});

Deno.test("no seat within reach: they eat beside the food, and it is kept for the panel; no food: hungry, no trip", () => {
  let s = camp(3);
  s = run(s, until(s, 15));
  assertEquals(s.citizens.map((z) => [z.day?.stood, !!z.day?.cosy]), [[1, false], [1, false], [1, false]]);
  let none = camp(3);
  none.placed[0].store = [{ id: "wood", n: 5 }];
  none = run(none, until(none, 15), (q) => assert(!q.citizens.some((z) => z.phase === "toFood")));
  assert(none.citizens.every((z) => z.day?.hungry));
  // age 1: no penalty; age 2: a small one
  none.age = 2;
  none = run(none, 3);
  assertEquals([none.needs!.food, none.needs!.sleep], [0, 1]);
});

Deno.test("they eat at the decoration of a composed building, on a tile one can walk on", () => {
  // a yard of 3 x 3 grown before the seats were written: "WorkerSingle" is solid, the rest is open
  const cells = Array.from({ length: 9 }, (_, i): [number, number] => [i % 3, Math.floor(i / 3)]);
  const yard = building(5, "grow_farm2", 5, 1, {
    cells: cells.map(([x, y]) => ({ x: 5 + x, y: 1 + y })),
    grow: { seed: 1, level: 0, names: ["HouseStart", "WorkerSingle", "YardIn"], grown: cells.map(([x, y], i) => [x, y, i === 0 ? 0 : i === 4 ? 1 : 2, 0, 0]), closed: [], done: [{ kind: "worker", n: 1 }], base: 1 },
  });
  const walk = new Set(cells.filter((_, i) => i !== 0 && i !== 4).map(([x, y]) => `${5 + x},${1 + y}`));
  assertEquals(grownSeats(rules, yard), [["worker", 1, 1]]);
  let s = camp(4, yard), sat = 0;
  s = run(s, until(s, 15), (q) => {
    for (const z of q.citizens) {
      if (z.phase !== "seat" || !z.day?.food || z.day.seat?.id !== 5) continue;
      sat++;
      assert(walk.has(`${z.x},${z.y}`) || !yard.cells.some((c) => c.x === z.x && c.y === z.y), `on a wall ${z.x},${z.y}`);
    }
    assert((takenSeats(q).get("5:g0")?.size ?? 0) <= 2);
  });
  assert(sat > 0, "nobody sat there");
});

Deno.test("night: most sleep at home and get up at dawn rested; one whose home is too far sleeps at its post, badly", () => {
  let s = camp(6, building(2, "gatherer", 12, 1, { supply: 9 }));
  s.citizens[0].job = 2, s.citizens[0].phase = "gather", s.citizens[0].x = 12, s.citizens[0].y = 1;
  s = run(s, until(s, 3));
  assert(s.citizens.filter((z) => z.phase === "sleep").length >= 5, JSON.stringify(s.citizens.map((z) => [z.phase, z.day])));
  for (const z of s.citizens) if (z.phase === "sleep") assertEquals([Math.round(z.x), Math.round(z.y)], [s.placed.find((p) => p.id === z.home)!.x, -1]);
  const saved = parse(serialize(s)).state!;
  assertEquals(saved.citizens.map((z) => [z.phase, z.day]), s.citizens.map((z) => [z.phase, z.day]));
  s = run(saved, until(saved, 9));
  assert(s.citizens.every((z) => z.phase !== "sleep"), JSON.stringify([hour(s), s.time, s.citizens.map((z) => [z.phase, z.day])]));
  assert(s.citizens.some((z) => z.day?.rest === 1 && paceOf(rules, z) > 1.3), JSON.stringify(s.citizens.map((z) => z.day)));
  // the hut goes far away
  let far = camp(2, building(2, "gatherer", 12, 1, { supply: 9 }));
  far.placed.push(building(9, "hut", -300, -1));
  Object.assign(far.citizens[0], { home: 9, job: 2, phase: "gather", x: 12, y: 1 });
  far = run(far, until(far, 4));
  assertEquals([far.citizens[0].phase, far.citizens[0].x], ["sleep", 12]);
  far = run(far, until(far, 9));
  assert(far.citizens[0].day!.rest! < 0.6, JSON.stringify(far.citizens[0]));
});

Deno.test("three days of the day 8 village: nobody is stuck in a break, every worker keeps its place, everybody eats and sleeps", () => {
  let s = day8();
  const since = new Map<number, [string, number]>(), ate = new Map<number, number>(), slept = new Set<number>();
  s = run(s, 3 * 1440, (q) => {
    for (const z of q.citizens) {
      const was = since.get(z.id);
      if (was?.[0] !== z.phase) since.set(z.id, [z.phase, q.time]);
      else if (onBreak(z)) assert(q.time - was[1] < 8 * 60, `${z.name} ${z.phase} for ${q.time - was[1]} s`);
      if (z.phase === "sleep") slept.add(z.id);
      if (z.day?.ate !== undefined) ate.set(z.id, z.day.ate);
      if (onBreak(z) && z.job !== null) assert(q.placed.some((p) => p.id === z.job));
    }
  });
  assertEquals(s.citizens.length, 36);
  const there = s.citizens.filter((z) => z.id <= 22 || slept.has(z.id));
  assert(slept.size >= 30, `${slept.size} slept`);
  assert(there.filter((z) => ate.has(z.id)).length >= 25, `${ate.size} ate`);
});

Deno.test("a crowd far from the player (computed by rate) eats and sleeps too, and brings its loads", () => {
  let s = camp(12, building(2, "gatherer", 12, 1, { supply: 9 }), building(3, "banc", 6, 2));
  for (const z of s.citizens.slice(0, 2)) Object.assign(z, { job: 2, phase: "gather", x: 12, y: 1 });
  s.player = { x: 500, y: 500 };
  const crowd = { ...rules, settings: { ...rules.settings, nearCitizens: 5 } };
  let far = 0, asleep = 0;
  for (let t = 0; t < until(s, 9) + 1440; t++) {
    s = reduce(s, { type: "tick", dt: 1 }, crowd).state;
    far += s.citizens.filter((z) => z.far).length;
    asleep += s.citizens.filter((z) => z.job === 2 && z.phase === "sleep").length;
  }
  assert(far > 500 && asleep > 60);
  assert(s.placed[0].store.some((x) => x.id === "wood" && x.n > 20));
  assert(s.citizens.filter((z) => z.job === 2).every((z) => z.day?.last?.length));
});

Deno.test("a game without days reads a save made in the middle of the night: everybody goes back to work", () => {
  let s = day8();
  s = run(s, until(s, 3));
  assert(s.citizens.some((z) => z.phase === "sleep"));
  for (let i = 0; i < 80; i++) s = reduce(s, { type: "tick", dt: 0.5 }, base.rules).state;
  assert(!s.citizens.some(onBreak));
});

Deno.test("day 8: the big house with goods is emptied, then taken down, and its goods are kept", () => {
  let s = day8();
  const house = s.placed.find((p) => p.build === "grow_timber")!, inside = lodgedAt(s, house.id);
  assert(inside > 0 && spotsOf(s, rules).some((q) => q.id === house.id));
  house.store = [{ id: "rope", n: 30 }];
  const act = (a: Parameters<typeof reduce>[1]) => (s = reduce(s, a, rules).state);
  act({ type: "configure", id: house.id, set: { beds: 0 } });
  s = run(s, 30 * inside + 1440);
  assertEquals([lodgedAt(s, house.id), s.placed.find((p) => p.id === house.id)!.conf], [0, { beds: 0 }]);
  assert(homesNow(s, rules).homeless.length + s.citizens.length > 9);
  const rope = (q: GameState) => [...q.inventory.slots, ...q.placed.flatMap((p) => [...p.store, ...p.input])].reduce((n, x) => n + (x?.id === "rope" ? x.n : 0), 0);
  s.inventory.size = 60;
  act({ type: "move", x: house.x, y: house.y });
  const had = rope(s), r = reduce(s, { type: "dismantle", id: house.id }, rules);
  assert(r.events.some((e) => e.type === "dismantled"), JSON.stringify(r.events));
  assert(rope(r.state) >= had, "the rope inside is kept");
});
