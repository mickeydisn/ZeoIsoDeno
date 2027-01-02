/**
 * The station of two platforms, as one place: two halls, their two lines side by side between them, closed at one end; in
 * front, as long as a train, then the crossover, then the way in and the way out, one way each, with their signals.
 * Every train comes in by one line, stops at the free platform, and leaves by the other line. Pure.
 */
import type { GameState, Rules, Why, WorldView } from "../types.ts";
import { groundOk, monoClosed } from "./look.ts";
import { besideOutpost, spotFor } from "./outpostSpot.ts";
import { DECK_LEVELS, stationCells, xyOf } from "./net.ts";
import { EARTH, planLand } from "./plan.ts";
import { lengthOf } from "./shape.ts";
import type { Mono, MonoSignal, MonoStep, Side, StationKind } from "./types.ts";

type State = GameState & { mono?: Mono };

export interface Yard {
  /** The two platforms: the first tile and the turn of each. The line of the second runs beside the first. */
  halls: { x: number; y: number; turn: Side }[];
  /** The track in front, to the two open ends (the way in, then the way out). */
  steps: MonoStep[];
  signals: { key: string; signal: MonoSignal }[];
  /** The ends one joins the network to. */
  way: { in: string; out: string };
  /** The most wagons a train may have there without its tail on the crossover. */
  wagons: number;
}

const long = (kind: StationKind) => (kind === "stop" ? 2 : 3);
/** The tiles from the closed end to the crossover that a train of `wagons` needs. */
const roomFor = (wagons: number) => Math.ceil(lengthOf({ wagons }));

/** The place, its first platform at (x, y) turned `turn` (its lines open on that side), `wagons` a train; `h`: the level of its lines. */
export function yardAt(kind: StationKind, x: number, y: number, turn: Side, wagons: number, h: number): Yard {
  const at = (i: number, j: number) => {
    for (let n = 0; n < turn; n++) [i, j] = [0 - j, i];
    return { x: x + i, y: y + j };
  };
  const key = (i: number, j: number) => { const p = at(i, j); return `${p.x},${p.y}`; };
  const n = long(kind), cross = Math.max(n + 1, roomFor(wagons)), end = cross + 2, back = ((turn + 2) % 4) as Side, line = (1 << turn) | (1 << back);
  const steps: MonoStep[] = [];
  for (const j of [0, -1]) {
    for (let i = n - 1; i <= end; i++) {
      // over the crossover the two lines are joined
      const beside = i === cross ? 1 << ((turn + (j ? 1 : 3)) % 4) : 0;
      steps.push({ key: key(i, j), tile: { h, links: (i === end ? 1 << back : line) | beside } });
    }
  }
  const signal = (i: number, j: number, side: Side, both = false) => ({ key: key(i, j), signal: { side, kind: "path" as const, ...(both ? { both: true as const } : {}) } });
  return {
    halls: [{ ...at(0, 0), turn }, { ...at(n - 1, -1), turn: back }],
    steps,
    // before the crossover for who comes, after it for who goes, and at the head of each platform
    signals: [signal(cross + 1, 0, back), signal(cross + 1, -1, turn), signal(cross - 1, 0, turn, true), signal(cross - 1, -1, turn, true)],
    way: { in: key(end, 0), out: key(end, -1) },
    wagons,
  };
}

/** Where the station of two platforms of the quarter `of` stands at (x, y): with room for the longest trains there is, or why not. */
export function yardSpot(state: State, rules: Rules, view: WorldView | undefined, of: number, x: number, y: number, turn: Side, village?: string): Yard & { kind: StationKind; level: number } | Why {
  const closed = monoClosed(state, rules);
  if (closed) return closed;
  const first = spotFor(state, rules, view, of, x, y, turn, village);
  if ("code" in first) return first;
  const { kind } = first;
  for (let wagons = rules.settings.mono!.maxWagons; wagons >= 0; wagons--) {
    const yard = yardAt(kind, x, y, turn, wagons, 0), [a, b] = yard.halls;
    const cells = [a, b].flatMap((p) => stationCells(kind, p.x, p.y, p.turn));
    const off = village === undefined ? null : besideOutpost(state, rules, view, village, cells);
    if (off) return off;
    const level = groundOk(state, rules, view, cells);
    if (typeof level !== "number") return level;
    if (frontOf(state, rules, view, yard, kind, level)) return { ...yardAt(kind, x, y, turn, wagons, level + DECK_LEVELS), kind, level };
  }
  return { code: "mono_station_room", vars: { n: yardAt(kind, 0, 0, 0, 0, 0).steps.length / 2 + long(kind) - 1 } };
}

/** The tiles in front of the halls (raised line), those whose ground is too high brought down to `level`; null: no line there. */
export function frontOf(state: State, rules: Rules, view: WorldView | undefined, yard: Yard, kind: StationKind, level: number): Map<string, number> | null {
  const land = planLand(state, rules, view), own = new Set(yard.halls.flatMap((p) => stationCells(kind, p.x, p.y, p.turn)).map((c) => `${c.x},${c.y}`)), dig = new Map<string, number>();
  for (const { key } of yard.steps) {
    if (own.has(key)) continue;
    const [x, y] = xyOf(key), over = land.level(x, y) - level;
    if (land.track[key] || land.blocked(x, y) || over > EARTH || over < -EARTH || (over > 0 && (land.fixed!(x, y) || land.water(x, y)))) return null;
    if (over > 0) dig.set(key, level);
  }
  return dig;
}
