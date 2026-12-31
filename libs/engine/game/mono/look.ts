/** What the page and the rules ask of the monorail: is it open, where a station may stand, which tiles it takes. Pure. */
import { builtTiles } from "../sites/built.ts";
import { siteRefused } from "../land/clearing.ts";
import { revealed } from "../land/fog.ts";
import { buildOf, unlockOf } from "../rules/lookup.ts";
import { isBelt } from "../roads/roads.ts";
import type { GameState, Placed, Rules, Why, WorldView } from "../types.ts";
import { EARTH, earthHeld } from "./plan.ts";
import { DECK_LEVELS, nextKey, opposite, pylonAt, sidesOf, stationCells, xyOf } from "./net.ts";
import type { Mono, Side, StationKind } from "./types.ts";

type State = GameState & { mono?: Mono };

/** Why the monorail is not open, or null. */
export function monoClosed(state: GameState, rules: Rules): Why | null {
  const set = rules.settings.mono;
  if (!set) return { code: "unknown" };
  return state.unlocks.includes(set.needs) ? null : { code: "mono_closed", vars: { need: unlockOf(rules, set.needs)?.name ?? set.needs } };
}

/** The station a quarter may have (built and started), or null. */
export function stationKindFor(rules: Rules, placed: Placed): StationKind | null {
  if (!placed.built || placed.part || !placed.grow?.grown.length) return null;
  const family = buildOf(rules, placed.build)?.grows?.family;
  return family === "store" ? "station" : family === "mine" || family === "harvest" || family === "farm" || family === "craft" ? "stop" : null;
}

/** The level of the ground as the monorail reads it. */
export function monoGround(state: GameState, view?: WorldView): (x: number, y: number) => number {
  const land = view?.growLand?.(state);
  return (x, y) => state.canals?.[`${x},${y}`] ?? land?.level(x, y) ?? state.earth?.[`${x},${y}`] ?? 0;
}

interface Taken {
  stations: Mono["stations"];
  all: Set<string>;
  halls: Set<string>;
}
const TAKEN = new WeakMap<Mono["track"], Taken>();
const NONE: Taken = { stations: [], all: new Set(), halls: new Set() };
function takenOf(mono: Mono | undefined): Taken {
  if (!mono) return NONE;
  let known = TAKEN.get(mono.track);
  if (known?.stations !== mono.stations) {
    const halls = new Set(mono.stations.flatMap((s) => stationCells(s.kind, s.x, s.y, s.turn).map((c) => `${c.x},${c.y}`)));
    TAKEN.set(mono.track, known = { stations: mono.stations, halls, all: new Set([...Object.keys(mono.track), ...halls]) });
  }
  return known;
}

/** Every tile of track and of station: nothing is built or grown there. Cached: the rules replace `track`, never change it. */
export const monoTaken = (state: State): Set<string> => takenOf(state.mono).all;

/** Tiles nobody walks through: stations, and with the ground given, pylons and climbs lower than the deck. */
export function monoWalls(state: State, ground?: (x: number, y: number) => number): ReadonlySet<string> {
  const { halls } = takenOf(state.mono);
  if (!state.mono || !ground) return halls;
  const out = new Set(halls);
  for (const [k, t] of Object.entries(state.mono.track)) {
    const g = ground(...xyOf(k)), up = t.h - g;
    if (pylonAt(state, k, g) || (t.up !== undefined && up < DECK_LEVELS)) out.add(k);
  }
  return out;
}

/**
 * May a road be on this tile? Under a raised line, or across flat straight track on the ground at a right angle (a road
 * two wide at most: longer along the line, it runs on it).
 */
export function roadMayPass(state: State, x: number, y: number, ground: number): boolean {
  const k = `${x},${y}`, mono = state.mono;
  if (takenOf(mono).halls.has(k)) return false;
  const tile = mono?.track[k];
  if (!tile || tile.h - ground >= DECK_LEVELS) return true;
  const sides = sidesOf(tile.links);
  if (tile.up !== undefined || tile.h !== ground || sides.length !== 2 || sides[1] !== opposite(sides[0])) return false;
  let run = 1;
  for (const s of sides) {
    for (let at = nextKey(k, s); run <= 2; at = nextKey(at, s)) {
      const next = mono!.track[at];
      if (!next || next.h !== tile.h || next.up !== undefined || !state.paths[at] || isBelt(state.paths[at])) break;
      run++;
    }
  }
  return run <= 2;
}

/** The tiles of a quarter and of its parts. */
const quarterCells = (s: GameState, id: number) => s.placed.filter((p) => p.id === id || p.part?.of === id).flatMap((p) => p.cells);

/** The level a hall may stand at on these tiles, the ground moved a little to be flat; or why not: seen, dry, free. */
export function groundOk(state: State, rules: Rules, view: WorldView | undefined, cells: { x: number; y: number }[]): number | Why {
  if (!cells.every((c) => revealed(state, rules, c.x, c.y))) return { code: "in_fog" };
  const ground = monoGround(state, view), held = earthHeld(state), levels = cells.map((c) => ground(c.x, c.y)).sort((a, b) => a - b), level = levels[levels.length >> 1];
  const moves = (c: { x: number; y: number }) => ground(c.x, c.y) !== level;
  if (cells.some((c) => Math.abs(ground(c.x, c.y) - level) > EARTH || (moves(c) && held(c.x, c.y)) || state.canals?.[`${c.x},${c.y}`] !== undefined) || view?.water?.(cells).length) return { code: "mono_station_ground" };
  const built = builtTiles(state.placed), taken = monoTaken(state);
  if (cells.some((c) => [`${c.x},${c.y}`].some((k) => built.has(k) || taken.has(k) || !!state.paths[k] || state.banks?.[k] !== undefined))) return { code: "ground_taken" };
  const why = siteRefused(view, cells);
  return why ? { code: why } : level;
}

export const placeOk = (x: number, y: number, turn: number) => [x, y].every(Number.isInteger) && [0, 1, 2, 3].includes(turn);

/** Why a station of the quarter `of` may not stand at (x, y) turned `turn`, or what it is and its level. */
export function stationSpot(state: State, rules: Rules, view: WorldView | undefined, of: number, x: number, y: number, turn: Side): { kind: StationKind; level: number } | Why {
  const closed = monoClosed(state, rules);
  if (closed) return closed;
  const set = rules.settings.mono!, quarter = state.placed.find((p) => p.id === of);
  const kind = quarter && stationKindFor(rules, quarter);
  if (!kind) return { code: "mono_station_kind" };
  if (!placeOk(x, y, turn)) return { code: "unknown" };
  if ((state.mono?.stations.filter((s) => s.of === of && s.with === undefined).length ?? 0) >= set.perQuarter) return { code: "mono_station_full" };
  const cells = stationCells(kind, x, y, turn), own = quarterCells(state, of);
  if (!cells.some((c) => own.some((q) => Math.max(Math.abs(q.x - c.x), Math.abs(q.y - c.y)) <= set.reach))) return { code: "mono_station_far", vars: { n: set.reach } };
  const level = groundOk(state, rules, view, cells);
  return typeof level === "number" ? { kind, level } : level;
}

/** Why a depot may not stand at (x, y) turned `turn`, or its level: away from every quarter. */
export function depotSpot(state: State, rules: Rules, view: WorldView | undefined, x: number, y: number, turn: Side): { level: number } | Why {
  const closed = monoClosed(state, rules);
  if (closed) return closed;
  if (!placeOk(x, y, turn)) return { code: "unknown" };
  const away = rules.settings.mono!.depotAway, cells = stationCells("depot", x, y, turn);
  const near = state.placed.some((p) => (p.grow || p.part) && p.cells.some((q) => cells.some((c) => Math.max(Math.abs(q.x - c.x), Math.abs(q.y - c.y)) < away)));
  if (near) return { code: "mono_depot_near", vars: { n: away } };
  const level = groundOk(state, rules, view, cells);
  return typeof level === "number" ? { level } : level;
}
