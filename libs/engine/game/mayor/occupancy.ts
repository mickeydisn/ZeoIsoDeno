/**
 * How full the city is: the blocks its streets close, and in each of them what is built, what its quarters keep to grow,
 * and what stays empty, with the streets nobody walks on. Read at each review (daily.ts): the mayor fills or closes what
 * is empty (compact.ts), and the council reads the same numbers.
 */
import { boxOf } from "./land.ts";
import type { Hands } from "./hands.ts";
import { CLIMB } from "../quarterHeights.ts";
import type { Box } from "../streets/plots.ts";
import type { Point } from "../types.ts";

/** Under this many empty tiles, a block is full. */
const SMALL = 40;
/** The least side of the ground of a quarter that grows up to level 2 (cityMayor/quarters.ts, `TIGHT`). */
const PLOT = 14;

export interface Block {
  /** The middle of its empty ground. */
  at: Point;
  tiles: number;
  built: number;
  /** Kept by its quarters, not grown on yet. */
  kept: number;
  /** Dry ground that nobody keeps, and the part no quarter could stand on: water, seams, slopes. */
  empty: number;
  shut: number;
  quarters: number[];
  /** Has it room for one more quarter? */
  room: boolean;
}

export interface Occupancy {
  /** All the tiles inside the streets, by what is on them. */
  town: { tiles: number; built: number; paths: number; kept: number; empty: number; shut: number };
  /** The emptiest first. */
  blocks: Block[];
  /** Tiles of path, and those nobody walked on lately. */
  paths: number;
  idle: number;
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The tiles of path with nobody on them nor beside them: a street is two wide, and people keep to one side. */
export const idleTiles = (paths: Iterable<string>, walked: (key: string) => boolean): string[] =>
  [...paths].filter((k) => {
    const [x, y] = k.split(",").map(Number);
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if (walked(`${x + dx},${y + dy}`)) return false;
    return true;
  });

/** `walked`: the tiles somebody walked on lately. */
export function occupancy(p: Hands, walked: (key: string) => boolean): Occupancy {
  const { s } = p, ways = Object.keys(s.paths).map((k) => k.split(",").map(Number)).filter(([x, y]) => !p.land.isOutpost({ x, y }));
  const none: Occupancy = { town: { tiles: 0, built: 0, paths: 0, kept: 0, empty: 0, shut: 0 }, blocks: [], paths: 0, idle: 0 };
  if (!ways.length) return none;
  const xs = ways.map(([x]) => x), ys = ways.map(([, y]) => y), x0 = Math.min(...xs) - 2, y0 = Math.min(...ys) - 2, w = Math.max(...xs) - x0 + 3, h = Math.max(...ys) - y0 + 3;
  const land = p.world.view.growLand!(s), on = new Uint8Array(w * h), PATH = 1, BUILT = 2, KEPT = 3, owner = new Map<number, number>();
  const at = (x: number, y: number) => x < x0 || y < y0 || x >= x0 + w || y >= y0 + h ? -1 : (y - y0) * w + x - x0;
  for (const q of s.placed) {
    if (!q.grow || p.land.isOutpost(q)) continue;
    const b: Box = boxOf(q.build, q);
    for (let x = b.x0; x <= b.x1; x++) for (let y = b.y0; y <= b.y1; y++) if (at(x, y) >= 0) on[at(x, y)] = KEPT;
  }
  for (const q of s.placed) for (const c of q.cells) if (at(c.x, c.y) >= 0) {
    on[at(c.x, c.y)] = BUILT;
    owner.set(at(c.x, c.y), q.part?.of ?? q.id);
  }
  for (const [x, y] of ways) on[at(x, y)] = PATH;
  const idle = idleTiles(ways.map(([x, y]) => `${x},${y}`), walked).length, blocks: Block[] = [], seen = new Uint8Array(w * h);
  const town = { ...none.town, paths: ways.length };
  for (let i = 0; i < on.length; i++) {
    if (seen[i] || on[i] === PATH) continue;
    const list = [i], block: Block = { at: { x: 0, y: 0 }, tiles: 0, built: 0, kept: 0, empty: 0, shut: 0, quarters: [], room: false }, free = new Set<number>(), owners = new Set<number>();
    let open = false;
    seen[i] = 1;
    for (const t of list) {
      const x = t % w, y = Math.floor(t / w);
      for (const [dx, dy] of SIDES) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) open = true;
        else if (!seen[n] && on[n] !== PATH) seen[n] = 1, list.push(n);
      }
      if (on[t] === BUILT) block.built++, owners.add(owner.get(t)!);
      else if (on[t] === KEPT) block.kept++;
      else if (land.water(x + x0, y + y0) || p.world.view.amount?.(x + x0, y + y0) !== undefined) block.shut++;
      else free.add(t);
    }
    // the country round the city
    if (open) continue;
    const plot = (t: number) => {
      const level = land.level(t % w + x0, Math.floor(t / w) + y0);
      for (let a = 0; a < PLOT; a++) for (let b = 0; b < PLOT; b++) {
        const n = t + a + b * w;
        if (!free.has(n) || Math.abs(land.level(n % w + x0, Math.floor(n / w) + y0) - level) > CLIMB) return false;
      }
      return true;
    };
    block.tiles = list.length;
    block.empty = free.size;
    block.quarters = [...owners];
    const where = [...free].find(plot);
    block.room = where !== undefined;
    const mid = where !== undefined ? [where + (PLOT >> 1) * (w + 1)] : [...free];
    block.at = { x: Math.round(mid.reduce((n, t) => n + t % w, 0) / Math.max(1, mid.length)) + x0, y: Math.round(mid.reduce((n, t) => n + Math.floor(t / w), 0) / Math.max(1, mid.length)) + y0 };
    town.tiles += block.tiles, town.built += block.built, town.kept += block.kept, town.empty += block.empty, town.shut += block.shut;
    if (block.empty >= SMALL) blocks.push(block);
  }
  town.tiles += town.paths;
  return { town, blocks: blocks.sort((a, b) => b.empty - a.empty), paths: ways.length, idle };
}
