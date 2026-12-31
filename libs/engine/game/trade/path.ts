/**
 * The way from the city to the trading house of a village, along the paths. Worked out once and kept until the paths
 * change: trade needs its length and its duration, the drawing its points.
 */
import { ringKeys } from "../sites/built.ts";
import { courtTiles } from "../people/courts.ts";
import { AROUND } from "../roads/field.ts";
import { tileKey } from "../roads/graph.ts";
import { pointOf } from "../people/inside.ts";
import { placeOf } from "../goals/parts.ts";
import { builtOf } from "../kinds.ts";
import { isBelt, kindOf } from "../roads/roads.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "../types.ts";

/** A path this near the door is at the door. */
const REACH = 3;

export interface TradeWay {
  points: Point[];
  tiles: number;
  /** Tiles counted at the pace of their path: what the walk costs on plain dirt. */
  dirt: number;
}

export function villageDoor(s: GameState, rules: Rules, id: string, view?: WorldView): Point | null {
  const def = rules.neighbours?.find((v) => v.id === id);
  return def ? view?.tradeAt?.(id) ?? placeOf(s, rules, def) : null;
}

/** The buildings a way may leave from: the quarter of the post, or without a post every reserve. */
export function startsOf(s: GameState, rules: Rules, post: Placed | null): Placed[] {
  const list = post ? [post] : builtOf(s, rules, "depot");
  return list.map((p) => p.part ? s.placed.find((q) => q.id === p.part!.of) ?? p : p);
}

/** Where one walks: the paths and the courts of the quarters, as the graph of the city has them (graph.ts). */
export function walkable(s: GameState, courts: { has(k: string): boolean } = courtTiles(s)): (k: string) => boolean {
  return (k) => {
    const v = s.paths[k];
    return v ? !isBelt(v) : courts.has(k);
  };
}

/** The tiles where one walks that touch these buildings. */
export function doorsOf(list: Placed[], open: (k: string) => boolean): Point[] {
  const keys = new Set(list.flatMap((p) => {
    const cells = p.cells.length ? p.cells : [p];
    return [...ringKeys(cells), ...cells.map((c) => tileKey(c.x, c.y))].filter(open);
  }));
  return [...keys].map(pointOf);
}

/** The tiles joined to these by a side or a corner, the nearest first; `back` says from where each was reached. */
export function* spread(from: Point[], open: (k: string) => boolean, back = new Map<string, Point | null>()): Generator<Point> {
  for (const p of from) back.set(tileKey(p.x, p.y), null);
  const wave = [...from];
  for (let i = 0; i < wave.length; i++) {
    const p = wave[i];
    yield p;
    for (const { x: dx, y: dy } of AROUND) {
      const q = { x: p.x + dx, y: p.y + dy }, k = tileKey(q.x, q.y);
      if (!back.has(k) && open(k)) back.set(k, p), wave.push(q);
    }
  }
}

const known = new WeakMap<object, Map<string, TradeWay | null>>();

/** From beside the post (or the city) to the door of the village, or null when no path goes there. */
export function tradeWay(s: GameState, rules: Rules, post: Placed | null, village: string, view?: WorldView): TradeWay | null {
  const door = villageDoor(s, rules, village, view);
  if (!door) return null;
  const key = `${post?.id ?? "city"}:${door.x},${door.y}:${s.placed.length}`;
  let kept = known.get(s.paths);
  if (!kept) known.set(s.paths, kept = new Map());
  let way = kept.get(key);
  if (way === undefined) kept.set(key, way = searched(s, rules, post, door));
  return way;
}

/** The last searches on these paths, with what they were made from: a building set elsewhere changes nothing of the way. */
const made = new WeakMap<object, Map<string, { courts: ReadonlyMap<string, number>; doors: Point[]; way: TradeWay | null }>>();

function searched(s: GameState, rules: Rules, post: Placed | null, door: Point): TradeWay | null {
  const key = `${post?.id ?? "city"}:${door.x},${door.y}`, courts = courtTiles(s), open = walkable(s, courts), doors = doorsOf(startsOf(s, rules, post), open);
  let of = made.get(s.paths);
  if (!of) made.set(s.paths, of = new Map());
  const old = of.get(key);
  if (old && sameDoors(old.doors, doors) && sameTiles(old.courts, courts)) return old.way;
  const way = search(s, rules, doors, open, door);
  of.set(key, { courts, doors, way });
  return way;
}
const sameDoors = (a: Point[], b: Point[]) => a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y);
function sameTiles(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const k of a.keys()) if (!b.has(k)) return false;
  return true;
}

function search(s: GameState, rules: Rules, from: Point[], open: (k: string) => boolean, door: Point): TradeWay | null {
  const back = new Map<string, Point | null>();
  for (const p of spread(from, open, back)) {
    if (Math.max(Math.abs(p.x - door.x), Math.abs(p.y - door.y)) > REACH) continue;
    const points: Point[] = [];
    for (let at: Point | null = p; at; at = back.get(tileKey(at.x, at.y)) ?? null) points.unshift(at);
    const last = Math.hypot(door.x - p.x, door.y - p.y);
    let dirt = last, tiles = last;
    points.forEach((q, i) => {
      const v = s.paths[tileKey(q.x, q.y)], step = i ? Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y) : 1;
      tiles += step;
      dirt += step / (v ? rules.settings.pathKinds[kindOf(v)].speed : 1);
    });
    if (last) points.push(door);
    return { points, tiles: Math.round(tiles), dirt };
  }
  return null;
}
