/**
 * Where a train line of the mayor goes: a stop at the mine, one at the workshops, a station at a store, the track
 * between them and a depot past the mine. All is tried on a copy of the game where it costs nothing: what the rules
 * accept there, in this order, they accept for good, and its price is counted from it. A search looks at so much ground
 * at most (`trains.most`), then gives up; and it stops now and then, so that who asks may breathe.
 */
import { depotSpot, stationKindFor } from "../../mono/look.ts";
import { outpostReach, spotFor } from "../../mono/outpostSpot.ts";
import { bill } from "../../mono/lay.ts";
import { DECK_LEVELS, stationCells, xyOf } from "../../mono/net.ts";
import { type LineMemo, planLand, planLine } from "../../mono/plan.ts";
import type { Mono, MonoOp, MonoOrder, MonoSettings, Side } from "../../mono/types.ts";
import { monoGround } from "../../mono/look.ts";
import { reduce } from "../../state.ts";
import type { GameState, Placed, Point, Rules, Stack, WorldView } from "../../types.ts";
import { farSteps } from "./farWay.ts";
import { dist } from "../../common.ts";
import { HABITS } from "../know/habits.ts";
import { ESWN } from "../../../core/sides.ts";

/** Places tried for each stop, and for a depot; the longest piece of track planned at once. */
const SPOTS = 6, DEPOTS = 24, PIECE = 90;
/** What a depot keeps between it and the stop it is joined to, and how far it may be. */
const NEAR = 5, FAR = 22;
/** Pieces tried along the far way, in its steps (farWay.ts), and how many times another way is looked for. */
const LONG = 300, AHEAD = [14, 9, 6, 4], TURNS = 12;
/** Tiles looked at between two stops of a search (some 150 ms, one piece of track more at worst). */
const SLICE = 90_000;

/** The outpost of a village, as a stop of a line. */
export interface OutpostStop {
  village: string;
  at: Point;
}
export type Stop = Placed | OutpostStop;
const villageOf = (q: Stop): string | undefined => "village" in q ? q.village : undefined;
const ofStop = (q: Stop): number => "village" in q ? 0 : q.id;
const nameOf = (q: Stop): string => "village" in q ? q.village : `${q.id}`;
/** The tiles beside which it stops: those of the quarter, or the ground of the outpost. */
const cellsOf = (s: GameState, view: WorldView | undefined, q: Stop): Point[] =>
  "village" in q ? [q.at, ...[...view?.outpostAt?.(q.village)?.plot ?? []].map((k) => xyOf(k)).map(([x, y]) => ({ x, y }))] : s.placed.filter((p) => p.id === q.id || p.part?.of === q.id).flatMap((p) => p.cells);

/** What was looked at since the last stop, shared by searches that follow each other. */
export type Pace = { nodes: number };

export interface LinePlan {
  ops: MonoOp[];
  /** The price of each. */
  prices: Stack[][];
  cost: Stack[];
  /** Tiles of track laid. */
  long: number;
  /** The stations, in the order asked for, then the depot. */
  stations: number[];
  depot: number;
}

export const middle = (cells: readonly Point[]): Point => ({ x: cells.reduce((n, c) => n + c.x, 0) / cells.length, y: cells.reduce((n, c) => n + c.y, 0) / cells.length });
const FREE: Partial<MonoSettings> = { ground: [], raised: [], signal: [], station: [], stop: [], depot: [], train: [], wagon: [] };

/** The game where lines are tried. */
class Trial {
  readonly ops: MonoOp[] = [];
  readonly rules: Rules;
  private stack: { s: GameState; n: number }[] = [];
  why = "";
  readonly spent = { nodes: 0 };
  private had: Mono["track"];

  constructor(public s: GameState, rules: Rules, readonly view: WorldView | undefined, private memo: LineMemo, private pace: Pace) {
    this.had = s.mono?.track ?? {};
    // no line asks anything of the people, and copying them is a third of the cost of a try
    this.s = { ...s, citizens: [] };
    this.rules = { ...rules, settings: { ...rules.settings, mono: { ...rules.settings.mono!, ...FREE } } };
  }

  send(op: MonoOp): boolean {
    const r = reduce(this.s, { type: "mono", ...op } as Parameters<typeof reduce>[1], this.rules, this.view), no = r.events.find((e) => e.type === "refused");
    if (no) return this.why = `${op.op}: ${no.type === "refused" ? no.reason : ""}`, false;
    this.s = r.state;
    this.ops.push(op);
    return true;
  }
  /** Has this search looked at all it may? */
  get over(): boolean {
    return this.spent.nodes >= HABITS.trains.most;
  }
  mark = () => void this.stack.push({ s: this.s, n: this.ops.length });
  /** Forgets what was tried since the mark. */
  back() {
    const at = this.stack.pop()!;
    this.s = at.s;
    this.ops.length = at.n;
  }
  keep = () => void this.stack.pop();
  get mono(): Mono {
    return this.s.mono!;
  }

  /** The land without the lines that stood before: a train that runs there would hold the way for ever. */
  private land() {
    const land = planLand(this.s, this.rules, this.view), { had } = this;
    return { ...land, memo: this.memo, spent: this.spent, blocked: (x: number, y: number) => had[`${x},${y}`] ? "blocked" : land.blocked(x, y), track: Object.fromEntries(Object.entries(land.track).filter(([k]) => !had[k])) };
  }

  /** The track between two tiles; a far one in several pieces, along the passes (farWay.ts). */
  *join(from: Point, to: Point): Generator<void, boolean> {
    const { pace, spent } = this;
    let at = from, land = this.land();
    const bad = new Set<string>(), rest = function* () {
      if (pace.nodes < SLICE) return;
      pace.nodes = 0;
      yield;
    }, short = (a: Point) => Math.abs(to.x - a.x) + Math.abs(to.y - a.y) <= PIECE;
    const lay = function* (this: Trial, t: Point) {
      if (this.over) return false;
      const had = spent.nodes, got = planLine(land, at, t, { level: "auto" });
      pace.nodes += spent.nodes - had;
      yield* rest();
      if (!("steps" in got)) return this.why = `line: ${got.why}`, false;
      return this.send({ op: "track", steps: got.steps });
    }.bind(this);
    if (short(at)) return yield* lay(to);
    for (let turns = 0; turns < TURNS && !this.over; turns++) {
      const shut = (x: number, y: number) => (pace.nodes += 2) < 0 || !!land.blocked(x, y) || !!land.track[`${x},${y}`] || bad.has(`${Math.floor(x / 8)},${Math.floor(y / 8)}`);
      const way = yield* farSteps({ level: land.level, water: land.water, shut }, at, to);
      yield* rest();
      if (!way) return this.why = "line: no way on", false;
      for (let k = 0;;) {
        if (short(at) && (yield* lay(to))) return true;
        let n: number | undefined;
        for (const ahead of AHEAD) {
          const t = way[k + ahead];
          if (t && !land.blocked(t.x, t.y) && !land.road(t.x, t.y) && (yield* lay(t))) {
            n = ahead;
            break;
          }
        }
        if (!n) {
          // round that place: another way from here
          for (const t of way.slice(k + 2, k + 5)) bad.add(`${Math.floor(t.x / 8)},${Math.floor(t.y / 8)}`);
          break;
        }
        k += n, at = way[k], land = this.land();
      }
    }
    return false;
  }
}

/** The places for a stop of this quarter, the nearest to where the line comes from and goes to first. */
function spotsOf(t: Trial, q: Stop, ways: Point[]): { x: number; y: number; turn: Side }[] {
  const own = cellsOf(t.s, t.view, q), reach = "village" in q ? outpostReach(t.rules, t.view, q.village) : t.rules.settings.mono!.reach;
  const xs = own.map((c) => c.x), ys = own.map((c) => c.y), out: { x: number; y: number; turn: Side; d: number }[] = [];
  const kind = "village" in q ? "station" : stationKindFor(t.rules, q);
  if (!kind) return [];
  for (let x = Math.min(...xs) - reach - 1; x <= Math.max(...xs) + reach + 1; x++) {
    for (let y = Math.min(...ys) - reach - 1; y <= Math.max(...ys) + reach + 1; y++) {
      for (const turn of [0, 1, 2, 3] as Side[]) {
        const m = middle(stationCells(kind, x, y, turn));
        out.push({ x, y, turn, d: ways.reduce((n, w) => n + dist(m, w), 0) });
      }
    }
  }
  out.sort((a, b) => a.d - b.d);
  const kept: typeof out = [];
  for (const c of out) {
    if (kept.length >= SPOTS) break;
    // not the same place again, one tile aside
    if (kept.some((k) => k.turn % 2 === c.turn % 2 && dist(k, c) < 4)) continue;
    if ("kind" in spotFor(t.s, t.rules, t.view, ofStop(q), c.x, c.y, c.turn, villageOf(q))) kept.push(c);
  }
  return kept;
}

/** Is there a free tile straight before each open end of what was just built? */
function openEnds(t: Trial, id: number): boolean {
  const land = planLand(t.s, t.rules, t.view), st = t.mono.stations.find((x) => x.id === id)!, step = ESWN[st.turn], long = st.kind === "stop" ? 2 : 3;
  const free = (x: number, y: number) => !land.blocked(x, y) || !!land.track[`${x},${y}`];
  return free(st.x - step[0], st.y - step[1]) && free(st.x + step[0] * long, st.y + step[1] * long);
}

/** `planSteps` in one go. */
export function planTrain(s: GameState, rules: Rules, view: WorldView | undefined, quarters: Stop[], memo: LineMemo = new Map()): LinePlan | string {
  const run = planSteps(s, rules, view, quarters, memo);
  let step = run.next();
  while (!step.done) step = run.next();
  return step.value;
}

/** A line through these quarters, the depot behind the first; a text: why there is none. `memo`: the pieces already searched. */
export function* planSteps(s: GameState, rules: Rules, view: WorldView | undefined, quarters: Stop[], memo: LineMemo = new Map(), pace: Pace = { nodes: 0 }): Generator<void, LinePlan | string> {
  const t = new Trial(s, rules, view, memo, pace), had = new Set(Object.keys(s.mono?.track ?? {})), at = quarters.map((q) => middle(cellsOf(s, view, q)));
  const ids: number[] = [], waysOf = (i: number) => [i ? at[i - 1] : at[1], ...(i + 1 < quarters.length && i ? [at[i + 1]] : [])];
  const gaveUp = () => t.over ? " (gave up)" : "";
  // a quarter with no place for a stop is known before any track is tried
  const full = quarters.find((q, i) => !spotsOf(t, q, waysOf(i)).length);
  if (full) return `no place for a stop at ${nameOf(full)}`;
  /** The stop number `i`, joined to the one before; then the next ones. */
  const from = function* (i: number): Generator<void, boolean> {
    if (i === quarters.length) return true;
    const q = quarters[i];
    const link = function* (id: number) {
      ids[i] = id;
      if (!i) return true;
      const a = t.mono.stations.find((x) => x.id === ids[i - 1])!, b = t.mono.stations.find((x) => x.id === id)!;
      return yield* t.join(a, b);
    };
    // a long line fails for what lies between, not for its first tile
    const spots = spotsOf(t, q, waysOf(i)).slice(0, !i && dist(at[0], at[1]) > LONG ? 2 : SPOTS);
    if (!spots.length) t.why = `no place for a stop at ${nameOf(q)}`;
    for (const c of spots) {
      if (t.over) break;
      t.mark();
      if (t.send({ op: "station", of: ofStop(q), x: c.x, y: c.y, turn: c.turn, village: villageOf(q) })) {
        const id = t.mono.stations.at(-1)!.id;
        if (openEnds(t, id) && (yield* link(id)) && (yield* from(i + 1))) return t.keep(), true;
      }
      t.back();
    }
    return false;
  };
  if (!(yield* from(0))) return (t.why || "no line") + gaveUp();
  // the depot, joined to the free end of the first stop
  const first = t.mono.stations.find((x) => x.id === ids[0])!, tries: { x: number; y: number; turn: Side; d: number }[] = [];
  for (let x = first.x - FAR; x <= first.x + FAR; x++) {
    for (let y = first.y - FAR; y <= first.y + FAR; y++) {
      const d = dist({ x, y }, first);
      if (d >= NEAR && d <= FAR && (x + y) % 2 === 0) for (const turn of [0, 1, 2, 3] as Side[]) tries.push({ x, y, turn, d });
    }
  }
  tries.sort((a, b) => a.d - b.d);
  let depot = 0, tried = 0;
  for (const c of tries) {
    if (depot || tried >= DEPOTS || t.over) break;
    if (!("level" in depotSpot(t.s, t.rules, view, c.x, c.y, c.turn))) continue;
    tried++;
    t.mark();
    if (t.send({ op: "depot", x: c.x, y: c.y, turn: c.turn })) {
      const id = t.mono.stations.at(-1)!.id, out = t.mono.stations.at(-1)!;
      if (yield* t.join(out, first)) depot = id;
    }
    if (depot) t.keep();
    else t.back();
  }
  if (!depot) return `depot: ${t.why || "no place"}${gaveUp()}`;
  const set = rules.settings.mono!, ground = monoGround(t.s, view), fresh = Object.entries(t.mono.track).filter(([k, x]) => !had.has(k) && x.station === undefined);
  const raised = (k: string, x: Mono["track"][string]) => x.h - ground(...xyOf(k)) > 0 && (x.up === undefined ? x.h - ground(...xyOf(k)) >= DECK_LEVELS : true);
  const high = fresh.filter(([k, x]) => raised(k, x)).length, paid = new Set(had);
  const built = t.mono.stations.filter((x) => !s.mono?.stations.some((y) => y.id === x.id));
  const cost = bill([set.ground, fresh.length - high], [set.raised, high], ...built.map((x) => [set[x.kind], 1] as [Stack[], number]));
  const prices = t.ops.map((op): Stack[] => {
    if (op.op === "station") return set[built.find((x) => x.of === op.of && x.village === op.village)?.kind ?? "stop"];
    if (op.op !== "track") return op.op === "depot" ? set.depot : [];
    const own = op.steps.filter((x) => !paid.has(x.key) && x.tile.station === undefined), up = own.filter((x) => raised(x.key, x.tile)).length;
    for (const x of own) paid.add(x.key);
    return bill([set.ground, own.length - up], [set.raised, up]);
  });
  return { ops: t.ops, prices, cost, long: fresh.length, stations: ids, depot };
}

/** The price of a train of `wagons`. */
export const trainCost = (rules: Rules, wagons: number): Stack[] => bill([rules.settings.mono!.train, 1], [rules.settings.mono!.wagon, wagons]);
export type { MonoOrder };
