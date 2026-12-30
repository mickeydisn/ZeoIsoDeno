/**
 * The ways of a quarter laid out about a court (`Family.manners.network`), as streets and walks:
 *
 *   streets  two tiles wide, straight with a gentle bend here and there. Three may leave the court: one away from the
 *            gate, one to each side. Where they will go is known from the start (`planStreets`) and nothing is built
 *            there; each is laid only as far as the houses along it
 *   walks    one tile wide: to each door, then round the houses along their walls, from way to way, so that they close
 *            into loops. The oldest houses first, as far as the allowance goes. The rest is left to gardens
 *
 * All is laid anew each time, but a tile that was a way costs less: what is laid stays, what nobody uses goes. Pure.
 */
import { hash, key, type Spot, spot } from "../researchTiles.ts";

export interface StreetAsk {
  seed: number;
  reach: number;
  /** Where a way may go; it is all reached from the gate. */
  ground: Iterable<string>;
  /** What stands, house by house, the oldest first: cells side by side make one. Walks go round these. */
  built: Iterable<string>;
  /** The walk round the court, and the way in. */
  court: Iterable<string>;
  gate: Iterable<string>;
  /** What makes the way in two wide. */
  beside: Iterable<string>;
  /** Tiles that are ways already whatever happens: pieces of the player, ways through a house. */
  kept: Iterable<string>;
  /** The doors, in the order they get their way. */
  doors: readonly string[];
  /** The ways there were. */
  before: Iterable<string>;
  /** The streets there may be (`planStreets`). */
  plan: readonly Street[];
  /** Way tiles at most, the walk round the court apart. Only the walks round the houses mind it, and the streets do not count. */
  most: number;
}
export interface Streets {
  streets: Set<string>;
  walks: Set<string>;
}

/** The shortest street, in steps. */
const SHORT = 3;
/** A street goes as far as the last house this near to it. */
const NEAR = 2;
/** Tiles from one bend of a street to the next: this and up to as many more. */
const STRAIGHT = 8;
/** A house of fewer tiles has no walk round it and no street. */
const HOUSE = 9;
/** A bare stretch of wall shorter than this needs no walk. */
const BARE = 5;

/** A street as it goes: the tiles each step adds to it, two but at a bend. */
export type Street = string[][];
/** The start of a quarter, seen from the gate: the walk round its court goes from `u0` to `u1` and from `v0` to `v1`. */
export interface Start {
  seed: number;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  at(u: number, v: number): Spot;
  /** May a street go there. */
  open(p: Spot): boolean;
}

/** Where the streets of a quarter go, however far. The same all its life, unless something comes in the way. */
export function planStreets(s: Start): Street[] {
  const out: Street[] = [], roll = (...n: number[]) => hash(s.seed, 71, ...n);
  // the way it goes, across it, and its first square of two by two (the corner nearest the gate, on the left)
  const back = Math.floor((s.u1 - s.u0) * roll(0)), side = Math.min(1, s.v1 - s.v0 - 1);
  const arms = [
    { go: [0, 1], u: s.u0 + back, v: s.v1 + 1 },
    { go: [-1, 0], u: s.u0 - 2, v: s.v0 + side },
    { go: [1, 0], u: s.u1 + 1, v: s.v0 + side },
  ];
  arms.forEach(({ go: [gu, gv], ...from }, arm) => {
    const street: Street = [], had = new Set<string>();
    let { u, v } = from, next = STRAIGHT + Math.floor(STRAIGHT * roll(arm, 1)), aside = 0;
    const square = (u: number, v: number) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => s.at(u + i, v + j));
    /** The tiles this square adds. */
    const fresh = () => {
      const cells = square(u, v).map((p) => key(p.x, p.y)).filter((k) => !had.has(k));
      for (const k of cells) had.add(k);
      return cells;
    };
    if (!square(u, v).every(s.open)) return;
    street.push(fresh());
    for (let n = 1; n < 40; n++) {
      // straight on; past a bend, or round what stands in the way, two or three tiles to one side
      const bend = n === next ? [2, -2] : [], turn = arm && aside <= 0 || (!arm && roll(arm, n) < 0.5) ? 1 : -1;
      const ways = [...bend.map((b) => b * turn), 0, 1, -1, 2, -2, 3, -3];
      const to = ways.find((b) => {
        const d = Math.sign(b);
        for (let i = 1; i <= Math.abs(b); i++) if (!square(u + i * d * gv, v + i * d * gu).every(s.open)) return false;
        return [1, 2].every((i) => square(u + b * gv + i * gu, v + b * gu + i * gv).every(s.open));
      });
      if (to === undefined) break;
      const step: string[] = [];
      for (let i = 0; i < Math.abs(to); i++) u += Math.sign(to) * gv, v += Math.sign(to) * gu, step.push(...fresh());
      aside += to;
      if (to) next = n + STRAIGHT + Math.floor(STRAIGHT * roll(arm, n, 2));
      u += gu, v += gv, step.push(...fresh()), street.push(step);
    }
    out.push(street);
  });
  return out;
}

export function layStreets(ask: StreetAsk): Streets {
  const S = 2 * ask.reach + 7, O = ask.reach + 3, N = S * S, D = [-S, 1, S, -1], ROUND = [-S, -S + 1, 1, S + 1, S, S - 1, -1, -S - 1];
  const at = (k: string) => { const [x, y] = spot(k); return (y + O) * S + x + O; };
  const xOf = (i: number) => i % S - O, yOf = (i: number) => Math.floor(i / S) - O, name = (i: number) => key(xOf(i), yOf(i));
  const field = (cells: Iterable<string>) => { const f = new Uint8Array(N); for (const k of cells) f[at(k)] = 1; return f; };
  const ground = field(ask.ground), before = field(ask.before), keep = field([...ask.court, ...ask.gate, ...ask.kept]), way = keep.slice(), street = new Uint8Array(N);
  const near = new Float64Array(N);
  // what `walk` writes in, cleaned after each: only the tiles it met
  const cost = new Float64Array(N).fill(Infinity), back = new Int32Array(N).fill(-1);

  // the houses, and what lies along their walls
  const house = new Int16Array(N).fill(-1), size: number[] = [], solid = [...ask.built].map(at), stands = new Uint8Array(N);
  for (const i of solid) stands[i] = 1;
  for (const i of solid) {
    if (house[i] >= 0) continue;
    const all = [i];
    house[i] = size.length;
    for (const c of all) for (const d of D) if (stands[c + d] && house[c + d] < 0) house[c + d] = size.length, all.push(c + d);
    size.push(all.length);
  }
  const wall = new Uint8Array(N);
  for (const i of solid) for (const d of ROUND) if (ground[i + d]) wall[i + d] = 1;
  for (let i = 0; i < N; i++) near[i] = 1 + (wall[i] ? 0 : 0.45) + 0.35 * (ground[i] ? hash(ask.seed, xOf(i), yOf(i), 41) : 0);

  streetsOf();
  const doors = ask.doors.map(at), goal = new Uint8Array(N);
  for (const d of doors) goal[d] = 1;
  for (const d of doors) if (!way[d]) walk([d]);
  joinUp();
  roundHouses();
  tidy();
  const out: Streets = { streets: new Set(), walks: new Set() };
  for (let i = 0; i < N; i++) if (way[i]) out[street[i] ? "streets" : "walks"].add(name(i));
  return out;

  /** Would this tile make a paved square of two by two. */
  function block(i: number): boolean {
    for (let q = 0; q < 4; q++) if (way[i + D[q]] && way[i + D[(q + 1) % 4]] && way[i + D[q] + D[(q + 1) % 4]]) return true;
    return false;
  }
  /** Lays the cheapest walk from these tiles to a way (or to `goals`). `within`: gives up past this cost. */
  function walk(from: number[], goals?: Uint8Array, within = Infinity): number[] | null {
    const met = [...from], path = search(met, goals, within);
    for (const i of met) cost[i] = Infinity, back[i] = -1;
    return path;
  }
  /** `walk` itself; every tile it comes to is told to `met`. */
  function search(met: number[], goals: Uint8Array | undefined, within: number): number[] | null {
    const heap = new Heap();
    for (const i of met) cost[i] = 0, heap.push(i, 0);
    for (let i = heap.pop(); i >= 0; i = heap.pop()) {
      const c = cost[i];
      if (heap.last > c) continue;
      if (c > within) return null;
      if (goals ? goals[i] : way[i]) {
        const path: number[] = [];
        for (let k = i; k >= 0; k = back[k]) path.push(k);
        for (const k of path) way[k] = 1;
        return path;
      }
      for (const d of D) {
        const n = i + d;
        if (!ground[n] && !way[n]) continue;
        const on = back[i] >= 0 && i - back[i] === d;
        const next = c + (way[n] ? 0.2 : near[n] * (before[n] ? 0.55 : 1) + (block(n) ? 1.5 : 0) + (on ? 0 : 0.12));
        if (next < cost[n]) cost[n] = next, back[n] = i, met.push(n), heap.push(n, next);
      }
    }
    return null;
  }
  /** What hangs together apart from the way in (a way through a house, a piece of the player) gets a walk to the rest. */
  function joinUp(): void {
    const on = new Uint8Array(N), flood = (from: number[]) => {
      for (const i of from) on[i] = 1;
      for (const i of from) for (const d of D) if (way[i + d] && !on[i + d]) on[i + d] = 1, from.push(i + d);
    };
    flood([...ask.gate].map(at));
    for (let i = 0; i < N; i++) {
      if (!way[i] || on[i]) continue;
      const path = walk([i], on);
      flood(path ?? [i]);
    }
  }
  /** The streets as far as the last house along them; the way in is as wide where there is room. */
  function streetsOf(): void {
    const gate = [...ask.gate].map(at);
    const side = [...ask.beside].map(at);
    if (side.every((i) => ground[i])) for (const i of [...gate, ...side]) way[i] = street[i] = 1;
    const large = new Uint8Array(N);
    for (const i of solid) if (size[house[i]] >= HOUSE) for (let x = -NEAR; x <= NEAR; x++) for (let y = -NEAR; y <= NEAR; y++) large[i + x + y * S] = 1;
    for (const plan of ask.plan) {
      let end = 0;
      for (let n = 0; n < plan.length && plan[n].every((k) => ground[at(k)]); n++) if (plan[n].some((k) => large[at(k)])) end = n + 1;
      // it does not end just past a bend
      for (let n = end - 1; n > 0 && n >= end - 2; n--) if (plan[n].length > 2) end = n;
      if (end >= SHORT) for (const step of plan.slice(0, end)) for (const k of step) way[at(k)] = street[at(k)] = 1;
    }
  }
  /** A walk along each bare stretch of wall, from way to way. */
  function roundHouses(): void {
    let laid = 0;
    for (let i = 0; i < N; i++) if (way[i] && !keep[i] && !street[i]) laid++;
    const left = new Int32Array(N).fill(-1);
    // the tiles along the walls of each house, in the order of the grid
    const along: number[][] = size.map(() => []);
    for (let i = 0; i < N; i++) {
      if (!ground[i] || !wall[i]) continue;
      for (const d of ROUND) {
        const all = along[house[i + d]];
        if (all && all[all.length - 1] !== i) all.push(i);
      }
    }
    for (let h = 0; h < size.length; h++) {
      if (size[h] < HOUSE) continue;
      // the tiles along its walls with no way on them or beside them
      const bare = new Set<number>();
      for (const i of along[h]) if (!way[i] && !D.some((d) => way[i + d])) bare.add(i);
      for (const start of [...bare]) {
        if (!bare.has(start)) continue;
        const run = [start];
        bare.delete(start);
        for (const c of run) for (const d of D) if (bare.has(c + d)) bare.delete(c + d), run.push(c + d);
        if (run.length < BARE || laid + run.length > ask.most) continue;
        // its two ends: the farthest apart along it
        const run0 = new Set(run), farthest = (from: number) => {
          const line = [from];
          left[from] = 0;
          for (const c of line) for (const d of D) if (run0.has(c + d) && left[c + d] < 0) left[c + d] = left[c] + 1, line.push(c + d);
          for (const c of line) left[c] = -1;
          return line[line.length - 1];
        };
        const a = farthest(start), b = farthest(a), had = way.slice(), goal = new Uint8Array(N);
        goal[b] = 1;
        // to the ways at both ends first, then along the wall between them
        const joined = [walk([a]), walk([b])];
        const middle = joined.every(Boolean) && alongside(a, b, run0);
        if (!middle) { way.set(had); continue; }
        laid = 0;
        for (let i = 0; i < N; i++) if (way[i] && !keep[i] && !street[i]) laid++;
      }
    }
  }
  /** The walk along a wall, over the tiles of the run and those beside them. */
  function alongside(a: number, b: number, run: ReadonlySet<number>): boolean {
    const cost = new Map([[a, 0]]), back = new Map<number, number>(), heap = new Heap();
    heap.push(a, 0);
    for (let i = heap.pop(); i >= 0; i = heap.pop()) {
      const c = cost.get(i)!;
      if (heap.last > c) continue;
      if (i === b) {
        for (let k: number | undefined = b; k !== undefined; k = back.get(k)) way[k] = 1;
        return true;
      }
      for (const d of D) {
        const n = i + d;
        if (!ground[n] || !(run.has(n) || D.some((e) => run.has(n + e)))) continue;
        const next = c + near[n] * (before[n] ? 0.55 : 1) + (way[n] ? 0 : 0.2);
        if (next < (cost.get(n) ?? Infinity)) cost.set(n, next), back.set(n, i), heap.push(n, next);
      }
    }
    return false;
  }
  /** Takes off what makes a walk two wide, and the ends that lead nowhere. */
  function tidy(): void {
    const stays = (i: number) => keep[i] || street[i] || goal[i];
    for (const old of [0, 1]) for (let i = 0; i < N; i++) {
      if (!way[i] || stays(i) || before[i] !== old || !block(i)) continue;
      // the ways about it still hang together without it
      const by = D.filter((d) => way[i + d]), seen = new Set([by[0]]);
      for (const d of seen) for (const e of ROUND) if (way[i + e] && !seen.has(e) && D.includes(e - d)) seen.add(e);
      if (by.every((d) => seen.has(d))) way[i] = 0;
    }
    for (let i = 0; i < N; i++) for (let e = i; way[e] && !stays(e);) {
      const on = D.filter((d) => way[e + d]);
      if (on.length > 1) break;
      way[e] = 0;
      if (!on.length) break;
      e += on[0];
    }
  }
}

/** Of these ways, the tiles somebody needs to come from `start` to every door: the others only close loops. */
export function neededFor(ways: ReadonlySet<string>, start: Iterable<string>, doors: readonly string[]): Set<string> {
  const back = new Map([...start].map((k) => [k, ""])), out = new Set<string>();
  for (const k of back.keys()) {
    const [x, y] = spot(k);
    for (const n of [key(x, y - 1), key(x + 1, y), key(x, y + 1), key(x - 1, y)]) if (ways.has(n) && !back.has(n)) back.set(n, k);
  }
  for (const d of doors) for (let k = d; k && back.has(k) && !out.has(k); k = back.get(k)!) out.add(k);
  return out;
}

/** The tiles to look at, the cheapest first. */
export class Heap {
  private readonly items: number[] = [];
  private readonly costs: number[] = [];
  /** The cost of what was taken last. */
  last = 0;
  push(item: number, cost: number): void {
    const { items, costs } = this;
    let i = items.length;
    for (; i; ) {
      const up = (i - 1) >> 1;
      if (costs[up] <= cost) break;
      items[i] = items[up], costs[i] = costs[up], i = up;
    }
    items[i] = item, costs[i] = cost;
  }
  /** -1: none left. */
  pop(): number {
    const { items, costs } = this;
    if (!items.length) return -1;
    const top = items[0], was = costs[0], item = items.pop()!, cost = costs.pop()!, n = items.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && costs[c + 1] < costs[c]) c++;
        if (costs[c] >= cost) break;
        items[i] = items[c], costs[i] = costs[c], i = c;
      }
      items[i] = item, costs[i] = cost;
    }
    this.last = was;
    return top;
  }
}
