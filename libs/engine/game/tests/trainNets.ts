/** Random rail networks for the trials of trains: a ring, chords between two switches, a siding and spurs. */
import { createRng } from "../../core/rng.ts";
import { junction, railNet, xyOf } from "../railNet.ts";
import { holds, stepTrains } from "../trains.ts";
import type { Ctx } from "../ctx.ts";
import type { GameState, PathTile, Placed, Point } from "../types.ts";
import { act, game, rules } from "./worldFixture.ts";

const span = (x: number, y: number, n: number, dx: number, dy: number): Point[] => Array.from({ length: n }, (_, i) => ({ x: x + i * dx, y: y + i * dy }));

export function railWorld(rails: Point[]): GameState {
  const paths: Record<string, PathTile> = {};
  for (const t of rails) paths[`${t.x},${t.y}`] = "rail";
  const depot = rules.builds.find((b) => b.role === "depot")!;
  const store = [{ id: "iron_ingot", n: 500 }, { id: "wood", n: 500 }, { id: "coal", n: 500 }];
  const reserve = { id: 900, build: depot.id, x: 200, y: 200, r: 0, built: true, progress: 0, cells: [{ x: 200, y: 200 }], input: [], store } as unknown as Placed;
  return { ...game(), age: 7, paths, placed: [reserve], nextId: 1000 };
}

export function randomRails(seed: number): GameState {
  const rng = createRng(seed), n = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo));
  const w = n(34, 60), h = n(14, 24);
  const rails = [...span(0, 0, w, 1, 0), ...span(0, h - 1, w, 1, 0), ...span(0, 0, h, 0, 1), ...span(w - 1, 0, h, 0, 1)];
  // chords across the ring
  for (let x = n(8, 16); x < w - 6; x += n(10, 20)) rails.push(...span(x, 0, h, 0, 1));
  // a siding above the top side, and a dead end below the bottom one
  if (rng() < 0.6) {
    const x = n(3, 10), len = n(12, w - x - 2);
    rails.push(...span(x, -3, len, 1, 0), ...span(x, -3, 3, 0, 1), ...span(x + len - 1, -3, 3, 0, 1));
  }
  if (rng() < 0.6) rails.push(...span(n(4, w - 4), h - 1, n(6, 14), 0, 1));
  return railWorld(rails);
}

/** Stations on plain tiles, then 2 to 6 trains, each with its own round of two or three stations. */
export function randomTrains(seed: number): GameState {
  let s = randomRails(seed);
  const rng = createRng(seed * 7919), n = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo));
  const net = railNet(s.paths);
  const plain = [...net.keys()].filter((k) => !junction(net, k) && net.get(k)!.every((x) => !junction(net, x)));
  for (let i = 0; i < 40 && (s.rail?.stations.length ?? 0) < 7; i++) {
    const p = xyOf(plain[n(0, plain.length)]);
    if (s.rail?.stations.some((st) => Math.abs(st.x - p.x) + Math.abs(st.y - p.y) < 10)) continue;
    s = act(s, { type: "rail", op: "station", ...p }).state;
  }
  const stations = s.rail!.stations, wanted = n(2, 7);
  for (let i = 0; i < stations.length && (s.rail!.trains.length) < wanted; i++) {
    const before = s.rail!.trains.length;
    s = act(s, { type: "rail", op: "train", station: stations[i].id, wagons: n(0, 3) }).state;
    if (s.rail!.trains.length === before) continue;
    const others = stations.filter((x) => x !== stations[i]);
    const a = others[n(0, others.length)].id, b = others[n(0, others.length)].id;
    const stops = [...new Set([a, stations[i].id, b])].map((station) => ({ station, until: "time" as const, seconds: n(1, 6) }));
    s = act(s, { type: "rail", op: "schedule", id: s.rail!.trains.at(-1)!.id, stops }).state;
  }
  return s;
}

/** Steps the trains only, on a clock of its own; returns when each train last arrived, and how often. */
export function runTrains(s: GameState, steps: number, dt = 0.25) {
  const seen = new Map(s.rail!.trains.map((t) => [t.id, { last: 0, count: 0 }]));
  const c = { s: { ...s }, rules, events: [] } as unknown as Ctx;
  const was = new Map(s.rail!.trains.map((t) => [t.id, t.waiting]));
  let shared = 0;
  for (let i = 1; i <= steps; i++) {
    stepTrains(c, dt);
    const trains = c.s.rail!.trains, all = trains.flatMap((t) => [...new Set(holds(t))]);
    if (new Set(all).size !== all.length) shared++;
    for (const t of trains) {
      if (t.waiting && !was.get(t.id)) Object.assign(seen.get(t.id)!, { last: i * dt, count: seen.get(t.id)!.count + 1 });
      was.set(t.id, t.waiting);
    }
  }
  return { state: c.s, seen, shared };
}
