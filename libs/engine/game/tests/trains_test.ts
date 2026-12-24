import { assert, assertEquals } from "@std/assert";
import { createRng } from "../../core/rng.ts";
import { parse } from "../save.ts";
import { holds, lengthOf } from "../trains.ts";
import { reduce } from "../state.ts";
import type { GameState, PathTile, Placed, Point } from "../types.ts";
import { act, game, pass, rules, why } from "./worldFixture.ts";

/** The tiles round a rectangle. */
const ring = (x: number, y: number, w: number, h: number): Point[] => [
  ...Array.from({ length: w }, (_, i) => [{ x: x + i, y }, { x: x + i, y: y + h - 1 }]).flat(),
  ...Array.from({ length: h }, (_, i) => [{ x, y: y + i }, { x: x + w - 1, y: y + i }]).flat(),
];

function world(rails: Point[]): GameState {
  const s = game();
  const paths: Record<string, PathTile> = {};
  for (const t of rails) paths[`${t.x},${t.y}`] = "rail";
  const depot = rules.builds.find((b) => b.role === "depot")!;
  const reserve = (id: number, x: number, y: number, store: Placed["store"]): Placed => ({ id, build: depot.id, x, y, r: 0, built: true, progress: 0, cells: [{ x, y }], input: [], store }) as unknown as Placed;
  // a reserve with iron, wood and coal to build with, far from the stations
  return { ...s, age: 7, paths, placed: [reserve(900, 200, 200, [{ id: "iron_ingot", n: 500 }, { id: "wood", n: 500 }, { id: "coal", n: 500 }])], nextId: 1000 };
}

const run = (s: GameState, a: Parameters<typeof act>[1]) => {
  const r = act(s, a);
  assertEquals(why(r.events), undefined);
  return r.state;
};

function station(s: GameState, x: number, y: number): [GameState, number] {
  const out = run(s, { type: "rail", op: "station", x, y });
  return [out, out.rail!.stations.at(-1)!.id];
}

/** No two trains on a same tile. */
function apart(s: GameState) {
  const all = s.rail!.trains.flatMap((t) => [...new Set(holds(t))]);
  assertEquals(new Set(all).size, all.length, `two trains on a tile at ${s.time}`);
}

/** Runs for `seconds`, checking every step; returns how often each train arrived. */
function watch(s: GameState, seconds: number) {
  const arrived = new Map<number, number>();
  for (let i = 0; i < seconds * 2; i++) {
    const before = new Map(s.rail!.trains.map((t) => [t.id, t.waiting]));
    s = pass(s, 0.5, 0.5).state;
    apart(s);
    for (const t of s.rail!.trains) if (t.waiting && !before.get(t.id)) arrived.set(t.id, (arrived.get(t.id) ?? 0) + 1);
  }
  return { state: s, arrived };
}

Deno.test("trains: a shuttle carries goods from one reserve to the other, turning round at the ends", () => {
  let s = world(Array.from({ length: 40 }, (_, x) => ({ x, y: 0 })));
  const depot = s.placed[0];
  s.placed.push({ ...depot, id: 1, x: 8, y: 1, cells: [{ x: 8, y: 1 }], store: [{ id: "stone", n: 100 }] }, { ...depot, id: 2, x: 36, y: 1, cells: [{ x: 36, y: 1 }], store: [] });
  let a: number, b: number;
  [s, a] = station(s, 8, 0);
  [s, b] = station(s, 36, 0);
  s = run(s, { type: "rail", op: "train", station: a, wagons: 2 });
  const id = s.rail!.trains[0].id;
  s = run(s, { type: "rail", op: "schedule", id, stops: [{ station: a, until: "full" }, { station: b, until: "empty" }] });
  const { state, arrived } = watch(s, 200);
  const got = state.placed.find((p) => p.id === 2)!.store.find((x) => x.id === "stone")?.n ?? 0;
  assert(got >= 40, `carried ${got}`); // the reserve at the far end is small
  assert((arrived.get(id) ?? 0) >= 2);
});

Deno.test("trains: refused without rail, room or age", () => {
  const s = world(ring(0, 0, 6, 6));
  assertEquals(why(act(s, { type: "rail", op: "station", x: 3, y: 3 }).events) !== undefined, true);
  assertEquals(why(act({ ...s, age: 3 }, { type: "rail", op: "station", x: 3, y: 0 }).events) !== undefined, true);
});

Deno.test("trains: taking a train or a station away gives back what it cost", () => {
  let s = world(ring(0, 0, 20, 10)), a: number;
  const total = (w: GameState, id: string) => (w.placed[0].store.find((x) => x.id === id)?.n ?? 0) + w.inventory.slots.reduce((n, x) => n + (x.id === id ? x.n : 0), 0);
  const [wood, iron] = [total(s, "wood"), total(s, "iron_ingot")];
  [s, a] = station(s, 10, 0);
  s = run(s, { type: "rail", op: "train", station: a, wagons: 2 });
  s = run(s, { type: "rail", op: "removeTrain", id: s.rail!.trains[0].id });
  s = run(s, { type: "rail", op: "removeStation", id: a });
  assertEquals([total(s, "wood"), total(s, "iron_ingot")], [wood, iron]);
});

Deno.test("trains: saved, and loaded the same; an older save has none", () => {
  let s = world(ring(0, 0, 20, 10)), a: number;
  [s, a] = station(s, 10, 0);
  s = run(s, { type: "rail", op: "train", station: a, wagons: 1 });
  assertEquals(parse(JSON.stringify(s)).state!.rail, s.rail);
  assertEquals(parse(JSON.stringify(game())).state!.rail, undefined);
});

// two loops that cross (two crossings), trains on them: they all keep arriving and never share a tile
for (let seed = 1; seed <= 6; seed++) {
  Deno.test(`trains: random crossing loops, seed ${seed}`, () => {
    const rng = createRng(seed), n = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo));
    const w = n(30, 45), h = n(14, 22);
    // the second loop sticks out of the first through its right side
    const x2 = n(12, w - 8), y2 = n(3, 6), h2 = n(6, h - y2 - 2);
    let s = world([...ring(0, 0, w, h), ...ring(x2, y2, w, h2)]);
    let a: number, b: number, c: number, d: number;
    [s, a] = station(s, 10, 0);
    [s, b] = station(s, 10, h - 1);
    [s, c] = station(s, w + 4, y2);
    [s, d] = station(s, w + 4, y2 + h2 - 1);
    s = run(s, { type: "rail", op: "train", station: a, wagons: n(1, 3) });
    s = run(s, { type: "rail", op: "train", station: c, wagons: n(1, 3) });
    const [one, two] = s.rail!.trains.map((t) => t.id);
    s = run(s, { type: "rail", op: "schedule", id: one, stops: [{ station: a, until: "time", seconds: n(1, 8) }, { station: b, until: "time", seconds: 2 }] });
    s = run(s, { type: "rail", op: "schedule", id: two, stops: [{ station: c, until: "time", seconds: n(1, 8) }, { station: d, until: "time", seconds: 2 }] });
    const { state, arrived } = watch(s, 600);
    for (const id of [one, two]) assert((arrived.get(id) ?? 0) >= 6, `train ${id} arrived ${arrived.get(id)} times; ${JSON.stringify(state.rail!.trains.map((t) => [t.why, t.tiles[Math.round(t.at)], t.waiting, t.aside, t.waited, t.stop, t.at, t.clear, t.tiles.length]))}`);
  });
}

/** A single line along y = 0 (x 0..59), with a passing loop (a side track) in its middle when asked. */
function single(loop: boolean): [GameState, number, number] {
  const side = [...Array.from({ length: 17 }, (_, i) => ({ x: 22 + i, y: 2 })), { x: 22, y: 1 }, { x: 38, y: 1 }];
  let s = world([...Array.from({ length: 60 }, (_, x) => ({ x, y: 0 })), ...(loop ? side : [])]), a: number, b: number;
  [s, a] = station(s, 8, 0);
  [s, b] = station(s, 52, 0);
  s = run(s, { type: "rail", op: "train", station: a, wagons: 2 });
  return [s, a, b];
}

Deno.test("trains: a second train is refused on a single track without a loop", () => {
  const [s, , b] = single(false);
  assertEquals(why(act(s, { type: "rail", op: "train", station: b, wagons: 2 }).events) !== undefined, true);
});

Deno.test("trains: two face to face pass each other at the loop, again and again", () => {
  let [s, a, b] = single(true);
  s = run(s, { type: "rail", op: "train", station: b, wagons: 2 });
  const [one, two] = s.rail!.trains.map((t) => t.id);
  const stops = (from: number, to: number) => [{ station: from, until: "time" as const, seconds: 2 }, { station: to, until: "time" as const, seconds: 2 }];
  s = run(s, { type: "rail", op: "schedule", id: one, stops: stops(a, b) });
  s = run(s, { type: "rail", op: "schedule", id: two, stops: stops(b, a) });
  const { state, arrived } = watch(s, 600);
  for (const id of [one, two]) assert((arrived.get(id) ?? 0) >= 8, `train ${id} arrived ${arrived.get(id)} times; ${JSON.stringify(state.rail!.trains.map((t) => [t.why, t.tiles[Math.round(t.at)], t.waiting, t.aside, t.waited, t.stop, t.at, t.clear, t.tiles.length]))}`);
});

Deno.test("trains: a train of an older save, one slot shorter, takes its tender and still runs", () => {
  let s = world(ring(0, 0, 30, 12)), a: number, b: number;
  [s, a] = station(s, 10, 0);
  [s, b] = station(s, 10, 11);
  s = run(s, { type: "rail", op: "train", station: a, wagons: 2 });
  const t = s.rail!.trains[0];
  // as saved before the tender: two tiles less behind it
  const old = { ...t, tiles: t.tiles.slice(2), at: t.at - 2, clear: t.clear - 2 };
  s = parse(JSON.stringify({ ...s, rail: { ...s.rail!, trains: [old] } })).state!;
  s = run(s, { type: "rail", op: "schedule", id: t.id, stops: [{ station: a, until: "time", seconds: 2 }, { station: b, until: "time", seconds: 2 }] });
  const { state, arrived } = watch(s, 100);
  assertEquals(state.rail!.trains[0].wagons, 2);
  assert((arrived.get(t.id) ?? 0) >= 2);
});

Deno.test("trains: two towns linked, ten minutes of the game's own loop: deliveries never stop", () => {
  let s = world(ring(0, 0, 60, 20)), a: number, b: number;
  const depot = s.placed[0];
  // a quarry town with stone, and a town that receives it
  for (let i = 0; i < 6; i++) s.placed.push({ ...depot, id: 10 + i, x: 6 + i, y: 1, cells: [{ x: 6 + i, y: 1 }], store: [{ id: "stone", n: 200 }] });
  for (let i = 0; i < 6; i++) s.placed.push({ ...depot, id: 20 + i, x: 36 + i, y: 18, cells: [{ x: 36 + i, y: 18 }], store: [] });
  [s, a] = station(s, 10, 0);
  [s, b] = station(s, 40, 19);
  s = run(s, { type: "rail", op: "train", station: a, wagons: 2 });
  s = run(s, { type: "rail", op: "schedule", id: s.rail!.trains[0].id, stops: [{ station: a, until: "full" }, { station: b, until: "empty" }] });
  const carried = (w: GameState) => w.placed.filter((p) => p.id >= 20 && p.id < 26).reduce((n, p) => n + p.store.reduce((m, x) => m + x.n, 0), 0);
  const half = pass(s, 300).state;
  const end = pass(half, 300).state;
  assert(carried(half) >= 80, `after 5 min: ${carried(half)}`);
  assert(carried(end) > carried(half), `after 10 min: ${carried(end)}`);
});

Deno.test("trains: a game of longer cars keeps the trains of a save, spreads them on the line, nothing lost", () => {
  const long = { ...rules, settings: { ...rules.settings, carTiles: 3 } };
  const tick = (w: GameState, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.25) w = reduce(w, { type: "tick", dt: 0.25 }, long).state;
    return w;
  };
  let s = world(ring(0, 0, 40, 14)), a: number, b: number;
  [s, a] = station(s, 12, 0);
  [s, b] = station(s, 12, 13);
  s = run(s, { type: "rail", op: "train", station: a, wagons: 2 });
  s = run(s, { type: "rail", op: "train", station: b, wagons: 2 });
  assertEquals(s.rail!.trains.map((t) => [t.car, lengthOf(t)]), [[undefined, 8], [undefined, 8]]);
  for (const t of s.rail!.trains) s = run(s, { type: "rail", op: "schedule", id: t.id, stops: [{ station: a, until: "time", seconds: 2 }, { station: b, until: "time", seconds: 2 }] });
  const grown = tick(parse(JSON.stringify(s)).state!, 90);
  assertEquals(grown.rail!.trains.map((t) => [t.car, t.wagons, lengthOf(t), t.at >= lengthOf(t)]), [[3, 2, 12, true], [3, 2, 12, true]]);
  apart(grown);
  // back under the rules of 2, the slot goes back
  assertEquals(pass(grown, 0.25).state.rail!.trains.map((t) => t.car), [undefined, undefined]);
});
