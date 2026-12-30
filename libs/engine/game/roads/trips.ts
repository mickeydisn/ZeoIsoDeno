/**
 * Where the groups and carts of "Envoyer du monde" are (settlers.ts), from the game time alone: a cart with
 * bundles and a line of walkers leave the camp by the path toward their village or town, reach it, and a cart
 * brings the goods of a village back. Pure.
 */
import { homeOf } from "../land/fog.ts";
import { tileKey } from "./graph.ts";
import { placeOf } from "../goals/parts.ts";
import { destinations, giftSeconds, groupSize, villagePeople, villageRank } from "../towns/settlers.ts";
import type { GameState, Point, Rules } from "../types.ts";
import { ESWN } from "../../core/sides.ts";

/** Seconds a group walks, seconds a cart of goods takes, tiles of road drawn at each end. */
export const WALK_SECONDS = 50, CART_SECONDS = 30;
const ROAD = 30, GAP = 1.1;

export interface OnRoad {
  kind: "walker" | "cart";
  x: number;
  y: number;
  /** Turn around the vertical axis: 0 walks toward +y. */
  turn: number;
  /** The cart that leaves carries bundles. */
  loaded?: true;
}

/** Where a group leaves from: the fire of the camp, else the camp itself. */
const start = (s: GameState): Point => {
  const fire = s.placed.find((p) => p.build === "campfire" || p.build === "hearth");
  return fire ? { x: fire.x, y: fire.y } : homeOf(s);
};

/** One road for each set of paths: looking for it again at every picture would be slow. */
const ROADS = new WeakMap<object, Map<string, Point[]>>();

/** The points of the road from the camp toward `to`: along the paths as far as they go, then straight on. */
export function roadToward(s: GameState, to: Point): Point[] {
  const from = start(s), key = `${from.x},${from.y}>${to.x},${to.y}`;
  let kept = ROADS.get(s.paths);
  if (!kept) ROADS.set(s.paths, kept = new Map());
  let road = kept.get(key);
  if (road) return road;
  const far = (p: Point) => Math.hypot(to.x - p.x, to.y - p.y);
  let first: Point | undefined;
  for (let d = 0; d <= 5 && !first; d++) {
    for (let dy = -d; dy <= d && !first; dy++) for (let dx = -d; dx <= d && !first; dx++) if (s.paths[tileKey(from.x + dx, from.y + dy)]) first = { x: from.x + dx, y: from.y + dy };
  }
  road = [first ?? from];
  if (first) {
    // the paths in waves from the camp; the tile nearest to the goal ends the walk on them
    const back = new Map<string, Point | null>([[tileKey(first.x, first.y), null]]), wave = [first];
    let best = first;
    for (let i = 0; i < wave.length && i < 3000; i++) {
      const p = wave[i];
      if (far(p) < far(best)) best = p;
      for (const [dx, dy] of ESWN) {
        const q = { x: p.x + dx, y: p.y + dy }, k = tileKey(q.x, q.y);
        if (s.paths[k] && !back.has(k)) back.set(k, p), wave.push(q);
      }
    }
    road = [];
    for (let p: Point | null = best; p; p = back.get(tileKey(p.x, p.y)) ?? null) road.unshift(p);
  }
  const end = road[road.length - 1], d = far(end), more = Math.min(Math.max(0, ROAD - road.length), d);
  if (more > 0) road.push({ x: end.x + ((to.x - end.x) * more) / d, y: end.y + ((to.y - end.y) * more) / d });
  kept.set(key, road);
  return road;
}

const lengthOf = (road: Point[]) => road.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - road[i].x, p.y - road[i].y), 0);

/** The point `t` tiles along the road (in the middle of the tiles), and the way it goes. */
export function along(road: Point[], t: number): { x: number; y: number; turn: number } {
  let left = Math.max(0, t), i = 0, len = 0;
  for (; i < road.length - 1; i++) {
    len = Math.hypot(road[i + 1].x - road[i].x, road[i + 1].y - road[i].y);
    if (left <= len || i === road.length - 2) break;
    left -= len;
  }
  const a = road[i], b = road[i + 1] ?? a, k = len ? Math.min(1, left / len) : 0;
  return { x: a.x + (b.x - a.x) * k + 0.5, y: a.y + (b.y - a.y) * k + 0.5, turn: Math.atan2(b.x - a.x, b.y - a.y) };
}

/** Where to look to see the group that left for `to`, or null when it is gone. */
export function groupAt(s: GameState, to: Point, sentAt: number | undefined): Point | null {
  const since = sentAt === undefined ? -1 : s.time - sentAt;
  if (since < 0 || since >= WALK_SECONDS) return null;
  const road = roadToward(s, to), p = along(road, (since / WALK_SECONDS) * lengthOf(road) + 3);
  return { x: Math.floor(p.x), y: Math.floor(p.y) };
}

export function onRoad(s: GameState, rules: Rules): OnRoad[] {
  const out: OnRoad[] = [];
  if (s.planet) return out;
  for (const d of destinations(s, rules)) {
    const since = d.sentAt === undefined ? Infinity : s.time - d.sentAt;
    if (since < 0 || since >= WALK_SECONDS) continue;
    const road = roadToward(s, d.at), length = lengthOf(road), head = (since / WALK_SECONDS) * length + 3;
    // the cart first, the people in a line behind it
    out.push({ kind: "cart", ...along(road, head), loaded: true });
    for (let i = 0; i < groupSize(rules); i++) out.push({ kind: "walker", ...along(road, head - 1.6 - i * GAP) });
    // and the same line arrives there
    const into = [...road].reverse(), there = [{ x: d.at.x + (into[0].x - d.at.x) * 0.3, y: d.at.y + (into[0].y - d.at.y) * 0.3 }, d.at];
    if (Math.hypot(d.at.x - road[road.length - 1].x, d.at.y - road[road.length - 1].y) > 1) {
      const dist = Math.hypot(into[0].x - d.at.x, into[0].y - d.at.y) || 1;
      there[0] = { x: d.at.x + ((into[0].x - d.at.x) * 14) / dist, y: d.at.y + ((into[0].y - d.at.y) * 14) / dist };
      for (let i = 0; i < groupSize(rules); i++) out.push({ kind: "walker", ...along(there, (since / WALK_SECONDS) * 14 - i * GAP) });
    }
  }
  const camp = homeOf(s);
  // with the trade rule no cart of gifts comes: the merchants are drawn from their trips (trade/routes.ts)
  for (const def of rules.settings.trade ? [] : rules.neighbours ?? []) {
    const state = s.neighbours?.[def.id], left = (state?.gift ?? Infinity) - s.time;
    if (!villageRank(villagePeople(s, def.id)) || left < 0 || left >= Math.min(CART_SECONDS, giftSeconds(rules))) continue;
    const road = roadToward(s, placeOf(s, rules, def)), p = along(road, (left / CART_SECONDS) * Math.max(lengthOf(road), Math.min(ROAD, Math.hypot(camp.x, camp.y))) + 2);
    out.push({ kind: "cart", ...p, turn: p.turn + Math.PI });
  }
  return out;
}
