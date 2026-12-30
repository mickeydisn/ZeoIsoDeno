/**
 * The roads in hand: a road ordered by the player or the mayor is not laid at once. The ground settles and the path
 * arrives tile after tile, as time passes. The relief is the one the path rule would give (grade.ts, worked out when
 * the road is ordered) row by row with a short verge (roads/profile.ts), each tile is laid and paid by the path rule (paths.ts), so the price is the one of a path
 * laid by hand. A tile that has become impossible is passed over, with its reason. Nothing in the state while no road
 * is ordered. Pure.
 */
import { builtTiles, pathPoints } from "../sites/built.ts";
import { cloneForTick } from "../saves/clone.ts";
import { finite, give, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { giveBack, keepGrade } from "../land/gradeEarth.ts";
import { tileKey } from "./graph.ts";
import { paths } from "./paths.ts";
import { guardOf } from "./guard.ts";
import { isBelt, kindOf } from "./roads.ts";
import { say } from "../rules.ts";
import { streetTiles } from "../streets/route.ts";
import type { GameState, PathKind, Point, Rules, Stack } from "../types.ts";
import { PATH_STEP } from "../land/gradeTypes.ts";
import { ESWN } from "../../core/sides.ts";

// ---------- the pace ----------

/** Tiles laid a second of game time (the game speed makes it faster). */
export const PACE = 5;
/** The works move by beats of this many seconds of game time; a big city by longer ones: each change of the paths costs it. */
export const BEAT = 0.4, BIG_BEAT = 2;
/** From this many tiles of path, a city is big. */
export const BIG = 5000;
/** The ground settles this many tiles ahead of the path, one level a beat. */
export const LEAD = 4;
const PLENTY = 1e6;

export type RoadBy = "player" | "mayor";

export interface RoadWork {
  id: number;
  by: RoadBy;
  kind: PathKind;
  paid: boolean;
  /** The tiles of the road in the order they are laid: x, y, x, y... */
  tiles: number[];
  /** The ground still to move: x, y, level it had, level to reach, place in `tiles` of the road tile it goes with; by that place. */
  earth: number[];
  /** The tiles that will be bridges (water, or a hollow too deep to fill): x, y. */
  wet: number[];
  /** Tiles of `tiles` already seen to. */
  at: number;
  laid: number;
  refused: number;
  /** The reason of the first tile passed over. */
  why?: string;
  /** Half the price of the lesser path under a tile comes back: what is not yet a whole piece. */
  half?: Record<string, number>;
}

export interface RoadWorks {
  /** Game seconds since the last beat. */
  clock: number;
  list: RoadWork[];
}

export interface RoadOrder {
  /** The line of the road; with `width` 2, the lowest corner of each square of two by two (as streets/route.ts). */
  tiles: readonly Point[];
  width?: 1 | 2;
  /** The ground is made ready, as for a path laid by hand. Else it is laid on the ground as it is. */
  flat: boolean;
  by: RoadBy;
  /** Paid tile by tile as it is laid, from the bag then the reserves. */
  paid: boolean;
  kind?: PathKind;
}

export type RoadEvent =
  | { type: "roadOrdered"; id: number; by: RoadBy }
  | { type: "roadFlat"; x: number; y: number }
  | { type: "roadLaid"; x: number; y: number }
  | { type: "roadRefused"; x: number; y: number; reason: string }
  | { type: "roadDone"; id: number; by: RoadBy; laid: number; refused: number; text: string };

/** The paths a road can be: what is walked, not the rails nor the belts (their ramps are graded in one piece). */
export const isRoadKind = (kind: PathKind): boolean => !isBelt(kind) && kind !== "rail";

// ---------- the order ----------

/** The line with no diagonal step: a corner is added, the one on the level nearest to where it comes from. */
export function sideSteps(line: readonly Point[], level: (x: number, y: number) => number = () => 0): Point[] {
  const out: Point[] = [];
  for (const { x, y } of line) {
    const last = out.at(-1);
    if (last && last.x === x && last.y === y) continue;
    if (last && last.x !== x && last.y !== y) {
      const a = { x, y: last.y }, b = { x: last.x, y };
      const from = level(last.x, last.y);
      out.push(Math.abs(level(a.x, a.y) - from) <= Math.abs(level(b.x, b.y) - from) ? a : b);
    }
    out.push({ x, y });
  }
  return out;
}

const flat2 = (l: readonly Point[]): number[] => l.flatMap((t) => [t.x, t.y]);
const points = (l: readonly number[]): Point[] => Array.from({ length: l.length / 2 }, (_, i) => ({ x: l[2 * i], y: l[2 * i + 1] }));
/** A deposit still there, mined or not to the end. */
const depositOn = ({ s, view }: Ctx, t: Point): boolean => {
  const back = s.harvested?.[tileKey(t.x, t.y)];
  return view?.amount?.(t.x, t.y) !== undefined && back !== null && !(back !== undefined && back > s.time);
};

/** The work of the path rule with a purse that never runs out, for a road that is not paid. */
function unpaid(c: Ctx, items: string[], work: () => void): void {
  const bag = c.s.inventory;
  c.s.inventory = { size: 1000, slots: items.map((id) => ({ id, n: PLENTY })) };
  try {
    work();
  } finally {
    c.s.inventory = bag;
  }
}
const itemsOf = (rules: Rules, kind: PathKind): string[] => {
  const def = rules.settings.pathKinds[kind];
  return [def.item, ...(def.also ?? []).map((st) => st.id), "wood"].filter((id): id is string => !!id);
};

/** The `path` rule on a copy of the game: what would refuse the road by hand refuses the order. */
function trial(c: Ctx, tiles: Point[], kind: PathKind, paid: boolean): void {
  const s = cloneForTick(c.s);
  s.paths = { ...s.paths }, s.bridges = { ...s.bridges };
  // the relief is judged apart, row by row: not as a line drawn by hand
  const copy: Ctx = { s, rules: c.rules, events: [], view: { ...c.view, grade: undefined } };
  const lay = () => paths(copy, tiles, true, kind);
  if (paid) lay();
  else unpaid(copy, itemsOf(c.rules, kind), lay);
}

/**
 * The tiles of a road `width` wide along `line` (two wide: the lowest corners of its squares, diagonal steps kept), those
 * built on left out. `road`: in the order they are laid; `read`: in the order the grading reads them; `middle`: its line.
 */
export function roadShape(s: GameState, line: readonly Point[], width: 1 | 2 = 1, stepping = false): { middle: Point[]; road: Point[]; read: Point[] } {
  const level = (x: number, y: number) => s.earth?.[tileKey(x, y)] ?? 0, taken = builtTiles(s.placed);
  const free = (t: Point) => !taken.has(tileKey(t.x, t.y));
  const stepped = sideSteps(line, level);
  const middle = width === 2 && !stepping ? line.filter((t, i) => !i || t.x !== line[i - 1].x || t.y !== line[i - 1].y) : stepped;
  const road = (width === 2 ? streetTiles(middle) : middle).filter(free).filter((t, i, l) => l.findIndex((q) => q.x === t.x && q.y === t.y) === i);
  // the order the relief reads: the line, then what makes it wide
  const own = new Set(stepped.map((t) => tileKey(t.x, t.y))), all = new Set(road.map((t) => tileKey(t.x, t.y)));
  const read = [...stepped.filter((t) => all.has(tileKey(t.x, t.y))), ...road.filter((t) => !own.has(tileKey(t.x, t.y)))];
  return { middle, road, read };
}

/** Orders a road; returns its id. Refused (nothing changes) as the same path laid by hand would be. */
export function orderRoad(c: Ctx, order: RoadOrder): number {
  const { s } = c, kind = order.kind ?? "earth", line = order.tiles;
  if (!isRoadKind(kind) || !c.rules.settings.pathKinds[kind] || !Array.isArray(line) || !line.length || !line.every((t) => finite(t?.x, t?.y))) throw new Refusal("unknown");
  const shape = roadShape(s, line, order.width, order.by === "mayor"), ore = shape.road.filter((t) => depositOn(c, t));
  // never on a deposit: the player is told, the mayor's road passes over those tiles
  if (ore.length && order.by === "player") throw new Refusal("grade_deposit");
  const off = (l: Point[]) => ore.length ? l.filter((t) => !ore.some((o) => o.x === t.x && o.y === t.y)) : l;
  const { middle } = shape, road = off(shape.road), read = off(shape.read);
  if (!road.length) throw new Refusal("ground_taken");
  trial(c, read, kind, order.paid);
  const grade = order.flat ? c.view?.grade?.(kind, read, s, { road: middle, clean: order.by === "player" }) : undefined;
  if (grade?.refused) throw new Refusal(grade.refused);
  const earth = (grade?.change ?? []).map((t) => {
    let at = 0, near = Infinity;
    road.forEach((r, i) => {
      const d = Math.abs(r.x - t.x) + Math.abs(r.y - t.y);
      if (d < near) near = d, at = i;
    });
    return [t.x, t.y, t.from, t.to, at];
  }).sort((a, b) => a[4] - b[4]).flat();
  const id = s.nextId++;
  const work: RoadWork = { id, by: order.by, kind, paid: order.paid, tiles: flat2(road), earth, wet: flat2(grade?.bridges ?? []), at: 0, laid: 0, refused: 0 };
  // the first beat comes at once: the click is seen
  s.roadWorks = { clock: s.roadWorks?.clock ?? BEAT, list: [...s.roadWorks?.list ?? [], work] };
  c.events.push({ type: "roadOrdered", id, by: order.by });
  return id;
}

export const roadWorkOf = (s: GameState, id: number): RoadWork | undefined => s.roadWorks?.list.find((w) => w.id === id);

/** What taking a road back gives: the tiles ordered that had no path, and the levels the ground had. */
export interface RoadBack {
  tiles: Point[];
  earth: [number, number, number | null][];
}

/**
 * Stops a road (nothing to do when it is finished): what is laid and levelled stays, the rest is forgotten, nothing of
 * it was paid. `back` (undo): what was laid is taken off too, as by hand, and the ground is given back.
 */
export function cancelRoad(c: Ctx, id: number, back?: RoadBack): void {
  if (roadWorkOf(c.s, id)) drop(c.s, id);
  if (!back) return;
  const laid = back.tiles.filter((t) => c.s.paths[tileKey(t.x, t.y)]);
  if (laid.length) return paths(c, laid, false, "earth", back.earth);
  if (!back.earth.every((t) => finite(t[0], t[1]))) throw new Refusal("unknown");
  giveBack(c.s, back.earth);
  c.events.push({ type: "groundChanged", n: back.earth.length });
}
function drop(s: GameState, id: number): void {
  const list = s.roadWorks!.list.filter((w) => w.id !== id);
  if (list.length) s.roadWorks = { ...s.roadWorks!, list };
  else delete s.roadWorks;
}

// ---------- the works ----------

/** Called by the tick. One road of the player and one of the mayor go on at once; the others wait their turn. */
export function stepRoadWorks(c: Ctx, dt: number): void {
  const works = c.s.roadWorks;
  if (!works) return;
  works.clock += dt;
  const beat = works.list.length && pathPoints(c.s.paths).x.length > BIG ? BIG_BEAT : BEAT;
  if (works.clock + 1e-9 < beat) return;
  works.clock = Math.min(beat, works.clock - beat);
  const tiles = Math.max(1, Math.round(PACE * beat)), seen = new Set<RoadBy>();
  for (const w of [...works.list]) {
    if (seen.has(w.by)) continue;
    seen.add(w.by);
    advance(c, w, tiles);
    if (w.at * 2 < w.tiles.length || w.earth.length) continue;
    c.events.push({ type: "roadDone", id: w.id, by: w.by, laid: w.laid, refused: w.refused, text: w.why ? say(c.rules, w.why) : "" });
    drop(c.s, w.id);
  }
}

function advance(c: Ctx, w: RoadWork, tiles: number): void {
  // the buildings and the land are read once a beat: in a big city they are long to read
  const at: Beat = { built: builtTiles(c.s.placed) };
  // a tile waits until the ground it goes with has settled
  const ready = () => !w.earth.length || w.earth[4] > w.at;
  settle(c, w, at, w.at + tiles + LEAD);
  let n = 0, touched = false;
  while (n < tiles && w.at * 2 < w.tiles.length && ready()) {
    const t = { x: w.tiles[2 * w.at], y: w.tiles[2 * w.at + 1] };
    w.at++;
    if (lay(c, w, at, t)) n++, touched = true;
  }
  // the routes kept are those of the paths before
  if (touched) c.routes = c.graph = undefined;
}

/** What a beat reads once: the tiles built on, and the levels of the land without the works. */
interface Beat {
  built: { has(k: string): boolean };
  land?: (x: number, y: number) => number;
  copied?: boolean;
}

/** Each tile of ground before `until` moves one level; what cannot move any more is left as it is. */
function settle(c: Ctx, w: RoadWork, { built }: Beat, until: number): void {
  const nearBuilding = guardOf({ built: (x, y) => built.has(tileKey(x, y)), way: () => false, water: () => false });
  const { s } = c, rest: number[] = [], change: { x: number; y: number; from: number; to: number }[] = [];
  if (!w.earth.length || w.earth[4] >= until) return;
  for (let i = 0; i < w.earth.length; i += 5) {
    const [x, y, had, to, at] = w.earth.slice(i, i + 5), k = tileKey(x, y);
    if (at >= until) {
      rest.push(x, y, had, to, at);
      continue;
    }
    // built over or beside since the order, or another way laid there
    if (nearBuilding(x, y) || (s.paths[k] && !s.bridges[k])) continue;
    const from = s.earth?.[k] ?? had, next = from + Math.sign(to - from);
    if (next !== from) change.push({ x, y, from, to: next });
    if (next !== to) rest.push(x, y, next, to, at);
  }
  w.earth = rest;
  if (!change.length) return;
  keepGrade(s, { change });
  for (const { x, y } of change) c.events.push({ type: "roadFlat", x, y });
}

/** Is there a step too high to every way beside? (Where nothing is beside, or on a bridge, none.) */
function tooSteep(c: Ctx, beat: Beat, t: Point): boolean {
  const { s } = c, land = c.view?.growLand;
  if (!land) return false;
  const level = (x: number, y: number) => s.earth?.[tileKey(x, y)] ?? (beat.land ??= land(s).level)(x, y);
  const way = (x: number, y: number) => !!s.paths[tileKey(x, y)] && !s.bridges[tileKey(x, y)];
  const beside = ESWN.map(([dx, dy]) => [t.x + dx, t.y + dy]).filter(([x, y]) => way(x, y));
  return beside.length > 0 && beside.every(([x, y]) => Math.abs(level(x, y) - level(t.x, t.y)) > PATH_STEP);
}

/** Lays one tile by the path rule; false when there is nothing to lay or it cannot be. */
function lay(c: Ctx, w: RoadWork, beat: Beat, t: Point): boolean {
  const { s, view, events, rules } = c, k = tileKey(t.x, t.y), old = s.paths[k];
  const refuse = (reason: string) => {
    w.refused++, w.why ??= reason;
    events.push({ type: "roadRefused", x: t.x, y: t.y, reason: say(rules, reason) });
    return false;
  };
  if (beat.built.has(k)) return refuse("ground_taken");
  const wet = points(w.wet).some((p) => p.x === t.x && p.y === t.y);
  if (!wet && tooSteep(c, beat, t)) return refuse("grade_steep");
  // the state the tick was given shares its paths: copied once a beat (they are thousands in a big city)
  if (!beat.copied) s.paths = { ...s.paths }, s.bridges = { ...s.bridges }, beat.copied = true;
  const bridge = s.bridges[k];
  // the ground is ready: the path rule only has to know which tiles are bridges
  c.view = { ...view, grade: () => ({ levels: [], ramps: [], change: [], bridges: wet ? [t] : [] }) };
  c.events = [];
  try {
    const stroke = () => paths(c, [t], true, w.kind);
    if (w.paid) stroke();
    else unpaid(c, itemsOf(rules, w.kind), stroke);
  } catch (e) {
    // the path rule may have laid the tile before it refused: it is taken off again
    if (old === undefined) delete s.paths[k];
    else s.paths[k] = old;
    if (!bridge) delete s.bridges[k];
    if (!(e instanceof Refusal)) throw e;
    // already as good: nothing to do, nothing to say
    return e.code === "path_nothing" ? false : refuse(e.code);
  } finally {
    events.push(...c.events.filter((e) => e.type !== "pathChanged"));
    c.view = view, c.events = events;
  }
  if (old && w.paid) halfBack(c, w, rules.settings.pathKinds[kindOf(old)]);
  w.laid++;
  events.push({ type: "roadLaid", x: t.x, y: t.y });
  return true;
}

/** By hand, half of the lesser paths taken off comes back, counted on the whole stroke: the pieces a single tile loses. */
function halfBack(c: Ctx, w: RoadWork, def: { item?: string; n?: number; also?: Stack[] }): void {
  const lost = [...(def.item ? [{ id: def.item, n: def.n ?? 0 }] : []), ...(def.also ?? [])].filter((st) => st.n % 2);
  for (const { id } of lost) {
    const n = (w.half?.[id] ?? 0) + 1;
    w.half = { ...w.half, [id]: n % 2 };
    if (n === 2) give(c, id, 1);
  }
}

// ---------- the save ----------

const numbers = (v: unknown, by: number): v is number[] => Array.isArray(v) && v.length % by === 0 && v.every((n) => Number.isFinite(n));

/** The works of a save; what is not sound is left out. */
export function savedRoadWorks(raw: unknown): { roadWorks?: RoadWorks } {
  const r = raw as Partial<RoadWorks> | undefined;
  const list = (Array.isArray(r?.list) ? r.list : []).filter((w) => w && Number.isInteger(w.id) && (w.by === "player" || w.by === "mayor") && typeof w.kind === "string" && isRoadKind(w.kind) && numbers(w.tiles, 2) && numbers(w.earth, 5) && numbers(w.wet, 2) && Number.isInteger(w.at));
  return list.length ? { roadWorks: { clock: finite(r!.clock!) ? r!.clock! : 0, list: structuredClone(list) } } : {};
}
