/** The station of two platforms (yard.ts), the single track with a passing place, and the ground moved for the line. */
import { assert, assertEquals } from "@std/assert";
import type { Ctx } from "../ctx.ts";
import { monoGround } from "../mono/look.ts";
import { nextKey, sidesOf } from "../mono/net.ts";
import { planLand, planLine } from "../mono/plan.ts";
import { holds, stepMono } from "../mono/run.ts";
import { piece } from "../mono/shape.ts";
import type { MonoOp, MonoOrder, Side } from "../mono/types.ts";
import { lineOf, sideTo } from "../mono/way.ts";
import { reduce } from "../state.ts";
import type { Action, BuildDef, GameState, Placed, Rules } from "../types.ts";
import { game, give, refused, rules as base } from "./helpers.ts";

const wood = (n: number) => [{ id: "wood", n }];
const R: Rules = structuredClone(base);
R.settings.mono = { needs: "mono", ground: wood(1), raised: wood(1), signal: wood(1), station: wood(1), stop: wood(1), depot: wood(1), depotAway: 3, train: wood(1), wagon: wood(1), maxWagons: 4, wagonCap: 20, loadRate: 4, speed: 3, reach: 6, perQuarter: 2 };
R.builds.push({ ...R.builds.find((b) => b.id === "woodpile")!, id: "q_store", grows: { config: "q_store", family: "store", reach: 8, kinds: [] } } as unknown as BuildDef);
const quarter = (id: number, x: number, y: number): Placed => ({
  id, build: "q_store", x, y, r: 0, cells: [{ x, y }], age: 1, progress: 1, built: true, worker: null, supply: null, input: [], store: [],
  grow: { seed: 1, level: 0, names: [""], grown: [[0, 0, 0, 0, 0]], closed: [], done: [] },
} as unknown as Placed);

/** Two storages far apart, on ground `level` (what the player's earth says). */
function world(earth: Record<string, number> = {}) {
  let s: GameState = give(game(), { wood: 900 });
  s.unlocks.push("mono"), s.nextId = 1000, s.earth = earth;
  s.placed.push(quarter(901, -3, 0), quarter(902, 63, 0));
  const act = (op: MonoOp) => reduce(s, { type: "mono", ...op } as Action, R);
  return {
    get s() { return s; },
    act,
    does(op: MonoOp) {
      const r = act(op);
      assertEquals(refused(r.events), undefined, JSON.stringify(op).slice(0, 200));
      s = r.state;
    },
    line(from: string, to: string) {
      const p = (k: string) => { const [x, y] = k.split(",").map(Number); return { x, y }; };
      const got = planLine(planLand(s, R, undefined), p(from), p(to), { level: "auto" });
      assert("steps" in got, `${from} -> ${to}: ${JSON.stringify(got)}`);
      this.does({ op: "track", steps: got.steps });
      return got.steps.map((x) => x.key);
    },
  };
}
const stay = (station: number): MonoOrder => ({ station, take: "none", drop: false, until: "time", seconds: 6 });

/** Runs the trains; the stops of each, the longest wait at a signal, the platforms used. Fails if two trains share a tile. */
function play(start: GameState, seconds: number) {
  const c: Ctx = { s: structuredClone(start), rules: R, events: [] }, stops: Record<number, number> = {}, was: Record<number, number> = {}, wait: Record<number, number> = {}, used = new Set<number>();
  let longest = 0;
  for (let i = 0; i < seconds * 4; i++) {
    stepMono(c, 0.25);
    const taken = new Set<string>(), track = c.s.mono!.track;
    for (const t of c.s.mono!.trains) {
      for (const k of holds(track, t)) assert(!taken.has(k), `two trains on ${k}`), taken.add(k);
      if (t.waiting) used.add(track[t.tiles.at(-1)!].station!);
      if (was[t.id] !== undefined && was[t.id] !== t.order) stops[t.id] = (stops[t.id] ?? 0) + 1;
      was[t.id] = t.order;
      // (in the depot it only waits for its turn)
      longest = Math.max(longest, wait[t.id] = t.depot !== undefined ? 0 : t.why === "signal" || t.why === "stuck" ? (wait[t.id] ?? 0) + 0.25 : 0);
    }
  }
  return { stops, longest, used, mono: c.s.mono! };
}

/** Two stations of two platforms face to face, joined by two one-way tracks, a depot on a branch, `n` trains. */
function classic(n: number) {
  const w = world();
  w.does({ op: "station", of: 901, x: 0, y: 0, turn: 0, two: true });
  w.does({ op: "station", of: 902, x: 60, y: 0, turn: 2, two: true });
  const [a, , b] = w.s.mono!.stations, ends = (s: number) => Object.keys(w.s.mono!.track).filter((k) => sidesOf(w.s.mono!.track[k].links).length === 1 && w.s.mono!.track[k].station === undefined && (Number(k.split(",")[0]) < 30) === (s === a.id));
  // the way out of a station is the end whose signal looks out
  const out = (s: number) => ends(s).find((k) => { const back = nextKey(k, sidesOf(w.s.mono!.track[k].links)[0]); return w.s.mono!.signals[back].side === sideTo(back, k); })!;
  const into = (s: number) => ends(s).find((k) => k !== out(s))!;
  const go = w.line(out(a.id), into(b.id)), home = [out(b.id), into(a.id)], come = w.line(home[0], home[1]);
  w.does({ op: "depot", x: 30, y: 20, turn: 3 });
  const depot = w.s.mono!.stations.at(-1)!;
  // joined to the nearer of the two tracks
  const near = [...go, ...come].filter((k) => k.startsWith("30,")).sort((p, q) => Number(q.split(",")[1]) - Number(p.split(",")[1]))[0];
  w.line(lineOf(depot)[2], near);
  const plain = (k: string) => { const t = w.s.mono!.track[k]; return t.up === undefined && t.station === undefined && sidesOf(t.links).length === 2; };
  const every = (keys: string[]) => keys.flatMap((key, i) => i % 9 === 4 && plain(key) && keys[i + 1] ? [{ key, signal: { side: sideTo(key, keys[i + 1]), kind: "path" as const } }] : []);
  w.does({ op: "signals", set: [...every(go), ...every(come)] });
  w.does({ op: "newLine", orders: [stay(a.id), stay(b.id)] });
  for (let i = 0; i < n; i++) w.does({ op: "train", depot: depot.id, wagons: i % 3 + 1, line: w.s.mono!.lines[0].id });
  return { w, a, b };
}

Deno.test("two stations of two platforms, a way in, a way out: five trains go round, on every platform, and none is stuck", () => {
  const { w } = classic(5), end = play(w.s, 900);
  assertEquals(w.s.mono!.stations.filter((x) => x.kind === "station").length, 4);
  assertEquals(end.used.size, 4);
  for (const t of end.mono.trains) assert(end.stops[t.id] >= 12, `${t.name}: ${JSON.stringify(end.stops)}`);
  assert(end.longest < 45, `${end.longest} s at a signal`);
});

Deno.test("the crossover is two slanting lines, and no train turns back on it", () => {
  const { w } = classic(0), { track } = w.s.mono!, cross = Object.keys(track).filter((k) => sidesOf(track[k].links).length === 3 && Math.abs(Number(k.split(",")[0]) - 30) > 5);
  assertEquals(cross.length, 4);
  for (const k of cross) {
    const s = sidesOf(track[k].links), third = s.find((x) => !s.includes((x + 2) % 4 as Side))!;
    for (const from of s) if (from !== third) assert(piece(track, k, from, third).name.startsWith("raccord"));
  }
});

Deno.test("a single track with two tracks in the middle, one way each: two trains cross there", () => {
  const w = world();
  w.does({ op: "station", of: 901, x: 0, y: 0, turn: 0 });
  w.does({ op: "station", of: 902, x: 60, y: 0, turn: 2 });
  const [a, b] = w.s.mono!.stations;
  const main = w.line(lineOf(a)[2], lineOf(b)[2]);
  // the second track of the middle, beside the first
  const [i, j] = [main.findIndex((k) => k.startsWith("24,")), main.findIndex((k) => k.startsWith("38,"))], [x0, y0] = main[i].split(",").map(Number), [x1] = main[j].split(",").map(Number);
  const h = w.s.mono!.track[main[i]].h, side = Array.from({ length: x1 - x0 + 1 }, (_, n) => `${x0 + n},${y0 + 1}`);
  w.does({ op: "track", steps: [
    ...[main[i], main[j]].map((key) => ({ key, tile: { ...w.s.mono!.track[key], links: 0b111 } })),
    ...side.map((key, n) => ({ key, tile: { h, links: n === 0 ? 0b1001 : n === side.length - 1 ? 0b1100 : 0b101 } })),
  ] });
  w.does({ op: "signals", set: [{ key: main[j - 1], signal: { side: 0, kind: "path" } }, { key: side[1], signal: { side: 2, kind: "path" } }] });
  w.does({ op: "depot", x: 12, y: 20, turn: 3 });
  w.line(lineOf(w.s.mono!.stations[2])[2], main.find((k) => k.startsWith("12,"))!);
  w.does({ op: "newLine", orders: [stay(b.id), stay(a.id)] });
  for (let n = 0; n < 2; n++) w.does({ op: "train", depot: w.s.mono!.stations[2].id, wagons: 1, line: w.s.mono!.lines[0].id });
  const end = play(w.s, 900);
  for (const t of end.mono.trains) assert(end.stops[t.id] >= 10, JSON.stringify([end.stops, end.mono.trains.map((x) => [x.why, x.by])]));
  assert(end.longest < 60, `${end.longest} s at a signal`);
});

Deno.test("the line goes straight through a bump and a hollow, and gives the ground back when undone", () => {
  const earth: Record<string, number> = {};
  for (let y = -4; y <= 4; y++) for (const [x, h] of [[24, 1], [25, 2], [26, 1], [32, -1]]) earth[`${x},${y}`] = h;
  const w = world(earth), at = (x: number, y = 20) => monoGround(w.s, undefined)(x, y);
  for (let y = 16; y <= 24; y++) for (const [x, h] of [[24, 1], [25, 2], [26, 1], [32, -1]]) w.s.earth![`${x},${y}`] = h;
  const keys = w.line("20,20", "38,20");
  assert(keys.every((k) => w.s.mono!.track[k].h === 0 && w.s.mono!.track[k].up === undefined && k.endsWith(",20")), "level and straight");
  assertEquals([at(25), at(32)], [0, 0]);
  // beside it the bump comes down by steps of one level
  assertEquals([at(25, 21), at(25, 22)], [1, 2]);
  w.does({ op: "erase", tiles: keys, earth: [[25, 20, 2], [32, 20, -1]] });
  assertEquals([at(25), at(32)], [2, -1]);
});
