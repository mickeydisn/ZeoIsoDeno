/**
 * What the plan is made from: the city as it stands and a copy of the land round the totem, taken piece by piece so that
 * the page may spread it over its pictures. It crosses to another thread as it is. Pure.
 */
import { counted } from "../../growing/free.ts";
import { stocked } from "../../goods/limits.ts";
import { sight } from "../../land/fog.ts";
import { tileKey } from "../../roads/graph.ts";
import { bridgeCost } from "../../roads/paths.ts";
import { isBelt } from "../../roads/roads.ts";
import { buildOf, givesItem, harvestRuleFor } from "../../rules/lookup.ts";
import { type Need, needsOf, patchView } from "../../streets/patches.ts";
import { placeOf } from "../../streets/network.ts";
import type { Placed, BuildDef, GameState, PathTile, Point, Rules, WorldView } from "../../types.ts";
import { hallOf, quarterBuilds } from "../hall.ts";
import { type Claim, claimOf } from "./room.ts";
import type { MayorOrder } from "../types.ts";
import { monoTaken } from "../../mono/look.ts";
import { loadHabits } from "../../mayor/know/habits.ts";
import { TUNE, type Tune } from "../tune.ts";

/** Tiles from the totem, each way: nothing is planned farther. */
export const REACH = 128;
const SIDE = 2 * REACH + 1;
const FREE = 1, WATER = 2, ORE = 3;
/** The plants are read by squares of this side. */
const PART = 32;
/** Tiles of a resource read at once. */
const SOME = 250;

export interface PlanAsk {
  /** What he was asked; auto: the city he likes. */
  want: MayorOrder | { do: "auto" };
  seed: number;
  age: number;
  hall: Point[];
  pull?: Point;
  /** Where he stands. */
  at?: Point;
  /** The paths one walks on, with their kind. */
  paths: [string, PathTile][];
  buildings: Point[][];
  /** The quarters that stand, with the side of their door, and those that may come. */
  /** `grown`: the rectangle about its tiles, those of its parts included. */
  quarters: (Point & { build: string; side?: number; grown?: { x0: number; x1: number; y0: number; y1: number }; claim?: Claim })[];
  builds: { build: string; age: number }[];
  /** The reserves have the places the city needs (limits.ts): no more storage quarter for his liking. */
  stocked?: boolean;
  /** The blocks that stand are filled first: a smaller plot before one more street. */
  compact?: boolean;
  land: { x0: number; y0: number; levels: Int16Array; kinds: Uint8Array };
  /** The numbers he plans with (../tune.ts). */
  tune: Tune;
  /** What the quarters that may come take from the ground, and where it is known to be. */
  needs: Need[];
  found: Record<string, (Point & { sheet: string; label: string; pieces?: number })[]>;
}

const ridden = (v: PathTile): boolean => v === "rail" || isBelt(v);
/** A building one goes to by a street: not a decoration. */
const wantsStreet = (role: string | undefined): boolean => role !== "decor" && role !== "fire" && role !== "totem" && role !== "table";

/** Alone he founds no mine whose block waits for a research. */
const opened = (s: GameState, quarter: BuildDef, post: string): boolean => {
  const k = quarter.grows!.kinds.find((x) => x.gives?.work?.build === post);
  return k?.near !== "ore" || !k.unlock || s.unlocks.includes(k.unlock);
};

/** Yields after each piece; the ask is what it returns, or null without a centre (`own`: its tiles, else those of the totem). */
export function* readCity(s: GameState, rules: Rules, view: WorldView | undefined, own?: Point[]): Generator<void, PlanAsk | null> {
  const totem = hallOf(s, rules), hall = own ?? totem?.cells, m = s.mayor, want: PlanAsk["want"] | undefined = m?.mode === "auto" ? { do: "auto" } : m?.orders[0];
  if (!hall || !m || !want) return null;
  loadHabits(rules);
  const x0 = hall[0].x - REACH, y0 = hall[0].y - REACH, levels = new Int16Array(SIDE * SIDE), kinds = new Uint8Array(SIDE * SIDE);
  const known = sight(s, rules), ground = view?.growLand?.(s), ways = Object.entries(s.paths);
  yield;
  const taken = new Set([...s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))), ...ways.filter(([, v]) => ridden(v)).map(([k]) => k), ...Object.keys(s.canals ?? {}), ...monoTaken(s)]);
  // a street goes over the water once the bridges are known
  const crosses = bridgeCost(s, rules) !== undefined;
  yield;
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const x = x0 + i, y = y0 + j, at = j * SIDE + i;
      // what the player has not seen yet is not planned on
      if (!known(x, y)) continue;
      levels[at] = ground?.level(x, y) ?? 0;
      // nothing is laid on a seam; the slope of a street may run over it
      if (view?.amount?.(x, y) !== undefined) kinds[at] = ORE;
      if (kinds[at] || taken.has(tileKey(x, y)) || ground?.kept?.(x, y)) continue;
      if (!ground?.water(x, y)) kinds[at] = FREE;
      else if (crosses) kinds[at] = WATER;
    }
    yield;
  }
  const builds = quarterBuilds(s, rules), needs = needsOf(rules).filter((n) => n.quarter && builds.some((b) => b.id === n.quarter && (m.mode !== "auto" || opened(s, b, n.build)))), plants: (Point & { sheet: string; label: string })[] = [];
  for (let a = 0; view?.near && needs.length && a < SIDE; a += PART) for (let b = 0; b < SIDE; b += PART) {
    const x = x0 + a + PART / 2, y = y0 + b + PART / 2;
    for (const p of view.near(x, y, PART * 0.71)) if (Math.floor((p.x - x0) / PART) * PART === a && Math.floor((p.y - y0) / PART) * PART === b && s.harvested[tileKey(p.x, p.y)] !== null) plants.push(p); // what grows back counts, what is gone for good does not
    yield;
  }
  // what each plant gives: read once for all the needs, there are thousands of them
  const given = plants.map((p) => harvestRuleFor(rules, p.sheet, p.label));
  const wet = (x: number, y: number) => !!ground?.water(x, y), gives = new Map<string, typeof plants>();
  const world = patchView({ view: view ?? {}, around: () => [], water: wet, of: (item) => gives.get(item) ?? [] }, rules, s.seed);
  const found: PlanAsk["found"] = {};
  for (const need of needs) {
    gives.set(need.item, plants.filter((_, i) => givesItem(given[i], need.item)));
    const own: PlanAsk["found"][string] = found[need.key] = [];
    yield;
    let n = 0;
    // the wild game is worked out from the place: by parts of the land
    const wild = !gives.get(need.item)!.length, side = wild ? PART : 2 * REACH + 1;
    for (let a = 0; a < SIDE; a += side) for (let b = 0; b < SIDE; b += side) {
      const half = (side - 1) / 2;
      for (const t of world.of(need.item, { x: x0 + a + half, y: y0 + b + half }, half)) {
        if (known(t.x, t.y)) own.push(t);
        if (++n % SOME === 0) yield;
      }
      yield;
    }
  }
  return {
    want, tune: TUNE, seed: m.seed, age: s.age, hall, ...(m.pull ? { pull: m.pull } : {}), ...(m.at ? { at: m.at } : {}),
    paths: ways.filter(([, v]) => !ridden(v)),
    buildings: s.placed.filter((p) => (own || p !== totem) && p.built && !p.part && p.cells.length && wantsStreet(buildOf(rules, p.build)?.role)).map((p) => p.cells),
    quarters: s.placed.filter((p) => !p.part && p.grow).map((p) => ({ build: p.build, x: p.x, y: p.y, grown: boundsOf(s, p), claim: claimFor(s, rules, p), ...(p.grow!.gate !== undefined ? { side: p.grow!.gate } : {}) })),
    builds: builds.map((b) => ({ build: b.id, age: b.age })),
    land: { x0, y0, levels, kinds }, needs, found,
    ...(m.mode === "auto" && stocked(s, rules) ? { stocked: true } : {}),
  };
}

/** What a quarter that stands still needs to reach its medium size. */
export function claimFor(s: GameState, rules: Rules, p: Placed): Claim {
  const g = buildOf(rules, p.build)?.grows, units = counted(g, p.grow!.done);
  return claimOf(p.build, p, [...p.cells, ...s.placed.flatMap((q) => q.part?.of === p.id ? q.cells : [])], units >= (g?.sizes?.[1] ?? Infinity));
}

/** The rectangle about the tiles of a quarter and of its parts. */
export function boundsOf(s: GameState, p: Placed): { x0: number; x1: number; y0: number; y1: number } {
  const cells = [...p.cells, ...s.placed.flatMap((q) => q.part?.of === p.id ? q.cells : [])], xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
  return { x0: Math.min(p.x, ...xs), x1: Math.max(p.x, ...xs), y0: Math.min(p.y, ...ys), y1: Math.max(p.y, ...ys) };
}

/** The same at once. */
export function cityNow(s: GameState, rules: Rules, view?: WorldView, own?: Point[]): PlanAsk | null {
  const rows = readCity(s, rules, view, own);
  for (;;) {
    const { done, value } = rows.next();
    if (done) return value;
  }
}

/** The copied land, as the plan asks about it. */
export function groundOf({ x0, y0, levels, kinds }: PlanAsk["land"]) {
  const at = (x: number, y: number) => x < x0 || y < y0 || x >= x0 + SIDE || y >= y0 + SIDE ? -1 : (y - y0) * SIDE + x - x0;
  return {
    free: (x: number, y: number) => kinds[at(x, y)] === FREE,
    water: (x: number, y: number) => kinds[at(x, y)] === WATER,
    ore: (x: number, y: number) => kinds[at(x, y)] === ORE,
    level: (x: number, y: number) => levels[at(x, y)] ?? 0,
  };
}

/** No street and no quarter where `shut` says so. */
export function keepFree({ x0, y0, kinds }: PlanAsk["land"], shut: (x: number, y: number) => boolean): void {
  for (let i = 0; i < kinds.length; i++) if (kinds[i] && shut(x0 + i % SIDE, y0 + Math.floor(i / SIDE))) kinds[i] = 0;
}

/** The same ask without the ground about the seams: a mine must have room to come beside them. */
export function offSeams(ask: PlanAsk): PlanAsk {
  const { kinds } = ask.land, free = kinds.slice(), { mines } = TUNE.playerPlace;
  for (let i = 0; i < kinds.length; i++) {
    const a = i % SIDE, b = Math.floor(i / SIDE);
    if (kinds[i] !== ORE) continue;
    for (let v = Math.max(0, b - mines); v <= Math.min(SIDE - 1, b + mines); v++) for (let u = Math.max(0, a - mines); u <= Math.min(SIDE - 1, a + mines); u++) if (free[v * SIDE + u] === FREE) free[v * SIDE + u] = 0;
  }
  // the streets start round the hall: when the seams leave none of it to them, it is given back
  const { x0, y0 } = ask.land, start = placeOf(ask.hall).map((t) => (t.y - y0) * SIDE + t.x - x0);
  if (!start.some((i) => free[i] === FREE)) for (const i of start) free[i] = kinds[i];
  return { ...ask, land: { ...ask.land, kinds: free } };
}

/** Changes when the paths, the buildings, the pylon or what is known change: there may be something to do again. */
export function cityStamp(s: GameState): string {
  let paths = 0, n = 0, cells = 0;
  for (const k in s.paths) {
    n++;
    for (let i = 0; i < k.length; i++) paths = Math.imul(paths, 31) + k.charCodeAt(i) | 0;
  }
  for (const p of s.placed) cells += p.cells.length * (p.id % 97 + 1) + p.x + p.y;
  return [n, paths, s.placed.length, cells, s.age, s.unlocks.length, s.mayor?.pull?.x, s.mayor?.pull?.y].join(":");
}
