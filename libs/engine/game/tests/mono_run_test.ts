/** The monorail trains on hand-made tracks (mono/run.ts). */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { Ctx } from "../ctx.ts";
import { holds, inShed, orderOf, signalFree, stepMono } from "../mono/run.ts";
import type { Mono, MonoStation, MonoTrain, Side } from "../mono/types.ts";
import { lineOf, sideTo } from "../mono/way.ts";

type XY = [number, number];
const empty = (): Mono => ({ track: {}, signals: {}, stations: [], trains: [], lines: [] });

/** Lays straight runs through the points, each tile linked to the next. */
function lay(m: Mono, ...points: XY[]) {
  let [x, y] = points[0];
  for (const [tx, ty] of points.slice(1)) {
    while (x !== tx || y !== ty) {
      const a = `${x},${y}`;
      x += Math.sign(tx - x);
      if (a === `${x},${y}`) y += Math.sign(ty - y);
      const b = `${x},${y}`;
      (m.track[a] ??= { h: 3, links: 0 }).links |= 1 << sideTo(a, b);
      (m.track[b] ??= { h: 3, links: 0 }).links |= 1 << sideTo(b, a);
    }
  }
}

/** A stop of 2 tiles going +x from (x, y). */
function stop(m: Mono, id: number, x: number, y: number) {
  m.stations.push({ id, kind: "stop", name: `${id}`, of: 1, x, y, turn: 0, level: 0 });
  for (const k of [`${x},${y}`, `${x + 1},${y}`]) m.track[k].station = id;
}

/** A train on these tiles, head at the end, calling at the stations in turn. */
function train(m: Mono, id: number, tiles: XY[], calls: number[], wagons = 1): void {
  m.trains.push({
    id,
    name: `${id}`,
    wagons,
    tiles: tiles.map(([x, y]) => `${x},${y}`),
    at: tiles.length - 1,
    clear: tiles.length - 1,
    speed: 0,
    cargo: [],
    ...(calls.length ? { line: 100 + id } : {}),
    order: 0,
    waiting: false,
    waited: 0,
    acc: 0,
  });
  if (calls.length) m.lines.push({ id: 100 + id, name: "", colour: 0, orders: calls.map((station) => ({ station, take: "none", drop: false, until: "time", seconds: 3 })) });
}

/** A depot of 3 tiles from (x, y), open towards `turn`, joined to what is laid there. */
function depot(m: Mono, id: number, x: number, y: number, turn: Side) {
  const st: MonoStation = { id, kind: "depot", name: "D", of: 0, x, y, turn, level: 3 };
  m.stations.push(st);
  for (const k of lineOf(st)) m.track[k].station = id;
}

const row = (from: number, to: number, y = 0): XY[] => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => [from + Math.sign(to - from) * i, y]);
const ctx = (mono: Mono) => ({ s: { mono, placed: [] }, rules: { settings: { mono: { speed: 4, loadRate: 4, wagonCap: 10 } } }, events: [] }) as unknown as Ctx;

/** Runs, checking that no two trains ever share a tile; returns the stations each train stopped at, in order. */
function play(c: Ctx, seconds: number, seen: Record<number, number[]> = {}): Record<number, number[]> {
  for (let t = 0; t < seconds; t += 0.25) {
    stepMono(c, 0.25);
    const mono = c.s.mono!, taken = new Map<string, number>();
    for (const tr of mono.trains) {
      for (const k of holds(mono.track, tr)) {
        assert((taken.get(k) ?? tr.id) === tr.id, `tile ${k} shared at ${t} s`);
        taken.set(k, tr.id);
      }
      const at = (seen[tr.id] ??= []), station = orderOf(mono, tr)?.station;
      if (tr.waiting && station !== undefined && at.at(-1) !== station) at.push(station);
    }
  }
  return seen;
}
const only = (c: Ctx): MonoTrain => c.s.mono!.trains[0];
const headTile = (t: MonoTrain) => t.tiles[Math.ceil(t.at - 0.5 - 1e-9)];

function line(): Mono {
  const m = empty();
  lay(m, [-8, 0], [30, 0]);
  stop(m, 1, 0, 0);
  stop(m, 2, 20, 0);
  return m;
}

Deno.test("a line with two ends: there and back again, leaving by either end", () => {
  const m = line();
  train(m, 1, row(-6, 1), [2, 1]);
  const c = ctx(m), seen = play(c, 120);
  assert(seen[1].length >= 6, `${seen[1]}`);
  assertEquals(seen[1].slice(0, 4), [2, 1, 2, 1]);
  assert(c.s.mono!.track === m.track && c.s.mono!.signals === m.signals);
});

Deno.test("two trains on a loop with block signals never share a tile", () => {
  const m = empty();
  lay(m, [0, 0], [30, 0], [30, 10], [0, 10], [0, 0]);
  stop(m, 1, 12, 0);
  stop(m, 2, 12, 10);
  const signal = (key: string, side: Side) => m.signals[key] = { side, kind: "block" };
  signal("8,0", 0), signal("24,0", 0), signal("30,5", 1), signal("24,10", 2), signal("8,10", 2), signal("0,5", 3);
  train(m, 1, row(2, 7), [2, 1]);
  train(m, 2, row(24, 17, 10), [1, 2]);
  const seen = play(ctx(m), 600);
  assert(seen[1].length > 20 && seen[2].length > 20, `${seen[1].length} ${seen[2].length}`);
});

Deno.test("a passing place lets two trains cross on a single track", () => {
  const m = empty();
  lay(m, [-8, 0], [48, 0]);
  lay(m, [15, 0], [15, 1], [25, 1], [25, 0]);
  stop(m, 1, 0, 0);
  stop(m, 2, 39, 0);
  m.signals["24,0"] = { side: 0, kind: "path" };
  m.signals["16,1"] = { side: 2, kind: "path" };
  train(m, 1, row(-5, 1), [2, 1]);
  train(m, 2, row(46, 39), [1, 2]);
  const seen = play(ctx(m), 600);
  assert(seen[1].length > 10 && seen[2].length > 10, `${seen[1]} / ${seen[2]}`);
});

Deno.test("a one-way signal is not passed from its back, unless it lets both", () => {
  const m = line();
  m.signals["10,0"] = { side: 2, kind: "path" };
  train(m, 1, row(-6, 1), [2]);
  const c = ctx(m);
  play(c, 20);
  assertEquals(only(c).why, "no_way");
  c.s.mono = { ...c.s.mono!, signals: { "10,0": { side: 2, kind: "path", both: true } } };
  assertEquals(play(c, 30)[1], [2]);
  assertEquals(only(c).why, "no_orders");
});

Deno.test("a train waits at a red signal, is stuck after a while, then goes", () => {
  const m = line();
  m.signals["10,0"] = { side: 0, kind: "path" };
  train(m, 1, row(-6, 1), [2]);
  train(m, 2, row(10, 14), []);
  const c = ctx(m);
  play(c, 15);
  assertEquals([only(c).why, headTile(only(c)), signalFree(c.s.mono!, "10,0")], ["signal", "10,0", false]);
  play(c, 45);
  assertEquals(only(c).why, "stuck");
  c.s.mono = { ...c.s.mono!, trains: [only(c)] };
  assert(signalFree(c.s.mono!, "10,0"));
  assertEquals(play(c, 30)[1], [2]);
});

Deno.test("a long train goes on a diagonal and back", () => {
  const m = empty(), stairs: XY[] = [[3, 0]];
  for (let i = 1; i <= 8; i++) stairs.push([3 + i, i - 1], [3 + i, i]);
  lay(m, [-12, 0], ...stairs, [24, 8]);
  stop(m, 1, 0, 0);
  stop(m, 2, 16, 8);
  train(m, 1, row(-10, 1), [2, 1], 4);
  const c = ctx(m);
  assertEquals(play(c, 120)[1].slice(0, 4), [2, 1, 2, 1]);
  assert(holds(m.track, only(c)).length >= 8);
});

Deno.test("track taken away ahead or under a train stops it", () => {
  const m = line();
  train(m, 1, row(-6, 1), [2]);
  const c = ctx(m);
  stepMono(c, 3);
  const { "15,0": _, ...cut } = c.s.mono!.track;
  c.s.mono = { ...c.s.mono!, track: cut };
  play(c, 20);
  assertEquals([only(c).why, only(c).speed], ["no_way", 0]);
  assert(Number(headTile(only(c)).split(",")[0]) < 15);
  c.s.mono = { ...c.s.mono!, track: {} };
  stepMono(c, 2);
  assertEquals(only(c).why, "no_way");
});

Deno.test("a train whose first stop is against a one-way signal leaves its depot for the next one", () => {
  const m = line();
  m.signals["10,0"] = { side: 0, kind: "path" };
  lay(m, [12, 6], [12, 0]);
  depot(m, 3, 12, 6, 3);
  m.lines.push({ id: 50, name: "", colour: 0, orders: [1, 2].map((station) => ({ station, take: "none", drop: false, until: "time", seconds: 3 })) });
  m.trains.push({ id: 1, name: "", wagons: 1, line: 50, depot: 3, tiles: [], at: 0, clear: 0, speed: 0, cargo: [], order: 0, waiting: false, waited: 0, acc: 0 });
  assertEquals(play(ctx(m), 40)[1]?.[0], 2);
});

/** Two stations joined by a loop of two one-way tracks, each cut by signals, a depot on a branch, and `n` trains in it. */
function network(n: number): Mono {
  const m = empty();
  lay(m, [0, 0], [40, 0], [40, 8], [0, 8], [0, 0]);
  lay(m, [20, 14], [20, 8]);
  stop(m, 1, 10, 0);
  stop(m, 2, 28, 8);
  depot(m, 3, 20, 14, 3);
  const signal = (key: string, side: Side) => m.signals[key] = { side, kind: "path" };
  signal("8,0", 0), signal("22,0", 0), signal("36,0", 0), signal("40,4", 1), signal("36,8", 2), signal("22,8", 2), signal("8,8", 2), signal("0,4", 3);
  m.lines.push({ id: 50, name: "L", colour: 0, orders: [1, 2].map((station) => ({ station, take: "none", drop: false, until: "time", seconds: 3 })) });
  for (let i = 0; i < n; i++) m.trains.push({ id: 60 + i, name: `${i}`, wagons: 1, line: 50, depot: 3, tiles: [], at: 0, clear: 0, speed: 0, cargo: [], order: 0, waiting: false, waited: 0, acc: 0 });
  return m;
}

Deno.test("trains come out of the depot one after the other, run on one line, and go back in when called", () => {
  const c = ctx(network(4)), seen = play(c, 600);
  for (let i = 0; i < 4; i++) assert(seen[60 + i]?.length > 6, `train ${i}: ${seen[60 + i]}`);
  c.s.mono = { ...c.s.mono!, trains: c.s.mono!.trains.map((t) => ({ ...t, home: true as const })) };
  play(c, 200);
  assertEquals(c.s.mono!.trains.map((t) => [t.depot, t.tiles.length]), [[3, 0], [3, 0], [3, 0], [3, 0]]);
});

Deno.test("the cars of a train that comes out are seen through the door, not at the far end", () => {
  const c = ctx(network(1));
  play(c, 1);
  const t = only(c), mono = c.s.mono!;
  assertEquals(t.depot, undefined);
  assert(!inShed(mono, t, 3) && !inShed(mono, t, 1) && inShed(mono, t, 0) && inShed(mono, t, -3));
});

Deno.test("two trains face to face name each other, and are said stuck", () => {
  const m = line();
  m.signals["9,0"] = { side: 0, kind: "path" };
  m.signals["15,0"] = { side: 2, kind: "path" };
  m.signals["9,0"].both = m.signals["15,0"].both = true;
  train(m, 1, row(-6, 1), [2]);
  train(m, 2, row(28, 21), [1]);
  const c = ctx(m);
  play(c, 40);
  assertEquals(c.s.mono!.trains.map((t) => [t.by, t.why]), [[2, "stuck"], [1, "stuck"]]);
});
