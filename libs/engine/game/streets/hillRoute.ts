/**
 * The line of a road two tiles wide that flattens the ground: long flat stretches that follow the curves of the hill,
 * straight or diagonal, linked by short climbs straight along an axis. The search goes over the places and their levels
 * at once, so the cheapest way is the one that moves the least earth; it turns only when flat, keeps two legs at two
 * levels apart, and never moves held ground (roads/guard.ts). A tile of the line is the lowest corner of its square.
 * The same rules are those of the relief that follows (roads/profile.ts, `clean`). Pure.
 */
import { MAX_CUT } from "../land/gradeTypes.ts";
import type { Tile } from "./tiles.ts";

export interface HillGround {
  level(x: number, y: number): number;
  /** May a road be laid here? (dry, nothing built, no rock, no deposit) */
  free(x: number, y: number): boolean;
  /** Ground that does not move: the road goes over it at its level only. */
  held(x: number, y: number): boolean;
}

/** What a level of earth under one tile costs, in tiles of road; each level past two, besides. */
const EARTH = 2.5, DEEP = 4;
/** A climb of one level; a bend of 45° and of 90°; held ground; a tile away from the straight line. */
const CLIMB = 1.5, BENDS = [0, 0.8, 2.2], HELD = 0.3, ASIDE = 0.02;
/** A way shown before costs a little less: the line does not jump about as the mouse moves. */
const SAME = 0.85;
/** The search goes this far round the two ends, and opens this many places at most. */
const WIDE = 18, MOST = 60000;
/** The hope of what is left weighs this much: a little over 1, the search is much shorter. */
const HOPE = 2;
const HEADINGS: readonly (readonly [number, number])[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const SQUARE: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [0, 1], [1, 1]];

interface Node {
  from: Node | null;
  x: number;
  y: number;
  level: number;
  /** The heading of the move that came here; -1 at a start. */
  way: number;
  climb: boolean;
  cost: number;
  /** The tiles this move added: x, y, x, y... */
  tiles: number[];
}

/** The line from the tile `a` to the tile `b` (one of its squares at each end), or null: no clean way. */
export function routeHill(a: Tile, b: Tile, land: HillGround, before?: ReadonlySet<string>): Tile[] | null {
  const x0 = Math.min(a.x, b.x) - WIDE, y0 = Math.min(a.y, b.y) - WIDE, w = Math.max(a.x, b.x) + WIDE - x0 + 1, h = Math.max(a.y, b.y) + WIDE - y0 + 1;
  const levels = new Float64Array(w * h).fill(NaN), kinds = new Uint8Array(w * h); // 0: not asked, 1: free, 2: held, 3: shut
  const at = (x: number, y: number) => (y - y0) * w + x - x0;
  const level = (x: number, y: number) => {
    const i = at(x, y), v = levels[i];
    return v === v ? v : levels[i] = land.level(x, y);
  };
  const kind = (x: number, y: number) => {
    if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return 3;
    return kinds[at(x, y)] ||= !land.free(x, y) ? 3 : land.held(x, y) ? 2 : 1;
  };
  /** What the tile costs in the road at this level, or Infinity. */
  const tile = (x: number, y: number, l: number): number => {
    const k = kind(x, y);
    if (k === 3) return Infinity;
    const off = Math.abs(level(x, y) - l);
    if (k === 2) return off ? Infinity : HELD;
    return off > MAX_CUT ? Infinity : EARTH * (off + DEEP * Math.max(0, off - 2));
  };

  /** Are these tiles clear of every earlier part of the way that stands on another level? */
  const apart = (tiles: number[], l: number, from: Node | null): boolean => {
    for (let n = from; n; n = n.from) {
      if (n.level === l) continue;
      const t = n.tiles;
      for (let i = 0; i < tiles.length; i += 2) {
        for (let j = 0; j < t.length; j += 2) if (Math.abs(tiles[i] - t[j]) + Math.abs(tiles[i + 1] - t[j + 1]) <= 1) return false;
      }
    }
    return true;
  };

  const seen = new Map<number, number>(), rows: Node[][] = [];
  let row = 0;
  const lowest = level(a.x, a.y);
  const hope = (x: number, y: number, l: number) => {
    const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y), climbs = Math.abs(level(b.x, b.y) - l);
    return HOPE * (Math.max(Math.max(dx, dy) + 0.41 * Math.min(dx, dy), 2 * climbs) + CLIMB * climbs);
  };
  const keyOf = (x: number, y: number, way: number, l: number) => ((at(x, y) * 9 + way + 1) * 512) + l - lowest + 256;
  const push = (n: Node) => {
    const key = keyOf(n.x, n.y, n.way, n.level);
    if (n.cost >= (seen.get(key) ?? Infinity)) return;
    seen.set(key, n.cost);
    (rows[Math.max(row, Math.floor((n.cost + hope(n.x, n.y, n.level)) * 2))] ??= []).push(n);
  };

  // the squares that hold the first tile, at the level of the ground or one off
  for (const [dx, dy] of SQUARE) {
    const x = a.x - dx, y = a.y - dy;
    for (const off of [0, -1, 1]) {
      const l = level(a.x, a.y) + off, tiles = SQUARE.flatMap(([i, j]) => [x + i, y + j]);
      let cost = 0;
      for (let k = 0; k < 8; k += 2) cost += Math.abs(level(tiles[k], tiles[k + 1]) - l) > 1 ? Infinity : tile(tiles[k], tiles[k + 1], l);
      if (cost < Infinity) push({ from: null, x, y, level: l, way: -1, climb: false, cost, tiles });
    }
  }

  const step = (n: Node, way: number, rise: number) => {
    const [hx, hy] = HEADINGS[way], l = n.level + rise, tiles: number[] = [];
    let cost = n.cost, x = n.x, y = n.y;
    // two tiles at a time, both on the new level: the rows before and after a climb are flat
    for (let k = 0; k < 2; k++) {
      x += hx, y += hy;
      for (const [dx, dy] of SQUARE) {
        const tx = x + dx, ty = y + dy, wasX = tx - (x - hx), wasY = ty - (y - hy);
        if (wasX >= 0 && wasX <= 1 && wasY >= 0 && wasY <= 1) continue;
        const own = tile(tx, ty, l);
        if (own === Infinity) return;
        cost += own;
        tiles.push(tx, ty);
      }
      const long = way % 2 ? Math.SQRT2 : 1, aside = Math.abs((x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x)) / (Math.hypot(b.x - a.x, b.y - a.y) || 1);
      cost += long * (1 + ASIDE * aside) * (before?.has(`${x},${y}`) ? SAME : 1);
    }
    if (rise) cost += CLIMB;
    if (n.way >= 0) cost += BENDS[Math.min(Math.abs(way - n.way), 8 - Math.abs(way - n.way))];
    if (cost >= (seen.get(keyOf(x, y, way, l)) ?? Infinity)) return;
    // the climb itself joins the tiles just before: those are the ones a level apart may touch
    if (!apart(tiles, l, rise ? n.from : n)) return;
    push({ from: n, x, y, level: l, way, climb: !!rise, cost, tiles });
  };

  const ends = (n: Node) => {
    const dx = b.x - n.x, dy = b.y - n.y;
    return dx >= 0 && dx <= 1 && dy >= 0 && dy <= 1 && SQUARE.every(([i, j]) => Math.abs(level(n.x + i, n.y + j) - n.level) <= 1);
  };

  let opened = 0;
  for (; row < rows.length && opened < MOST; row++) {
    const list = rows[row];
    if (!list) continue;
    for (let i = 0; i < list.length && opened < MOST; i++) {
      const n = list[i];
      if (n.cost > seen.get(keyOf(n.x, n.y, n.way, n.level))!) continue;
      if (ends(n)) return lineOf(n);
      opened++;
      if (n.way < 0) {
        for (let way = 0; way < 8; way++) step(n, way, 0);
        continue;
      }
      for (let bend = -2; bend <= 2; bend++) step(n, (n.way + bend + 8) % 8, 0);
      // a climb goes on straight, along an axis
      if (n.way % 2 === 0) step(n, n.way, 1), step(n, n.way, -1);
    }
  }
  return null;
}

/** Every place of the way, one tile after the other. */
function lineOf(last: Node): Tile[] {
  const line: Tile[] = [];
  for (let n: Node | null = last; n; n = n.from) {
    line.push({ x: n.x, y: n.y });
    if (n.from) line.push({ x: (n.x + n.from.x) / 2, y: (n.y + n.from.y) / 2 });
  }
  return line.reverse();
}
