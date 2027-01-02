/**
 * How full the city is: all the tiles in the hull of its main group of town quarters, by what is on them; the blocks its
 * streets close; and the streets nobody walks on. Read at each review (daily.ts): the mayor fills or closes what
 * is empty (compact.ts), and the council reads the same numbers.
 */
import { boxOf } from "../place/land.ts";
import { gap, ofTown } from "../../cityMayor/plan/town.ts";
import type { Hands } from "../act/hands.ts";
import { CLIMB, CUT, gentle, NO_GROUND } from "../../quarters/heights.ts";
import type { Box } from "../../streets/plots.ts";
import type { Point } from "../../types.ts";
import { EWSN } from "../../../core/sides.ts";

/** Under this many empty tiles, a block is full. */
const SMALL = 40;
/** The least side of the ground of a quarter that grows up to level 2 (cityMayor/plan/town.ts, `TIGHT`). */
const PLOT = 14;
/** Two quarters with no more ground than this between them are of one group; a path with nothing built this near is bare. */
const LINK = 8, BESIDE = 4;

/** Seen from afar, is the town in one piece? Its quarters, pickers and mines apart. */
export interface Spread {
  quarters: number;
  /** Those outside the largest group. */
  apart: number;
  /** Tiles from the camp to a quarter, by the size of each. */
  far: number;
  /** Tiles of path with nothing built beside. */
  bare: number;
}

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
  /** All the tiles in the hull of the town quarters, by what is on them; `shut`: water, seams, relief no earthwork opens. */
  town: { tiles: number; built: number; paths: number; kept: number; empty: number; shut: number };
  /** The emptiest first. */
  blocks: Block[];
  /** Tiles of path, and those nobody walked on lately. */
  paths: number;
  idle: number;
  spread?: Spread;
}

const SIDES = EWSN;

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
  const { spread, core } = spreadOf(p, ways);
  const idle = idleTiles(ways.map(([x, y]) => `${x},${y}`), walked).length, blocks: Block[] = [], seen = new Uint8Array(w * h);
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
    if (block.empty >= SMALL) blocks.push(block);
  }
  const kept = (x: number, y: number) => at(x, y) >= 0 && on[at(x, y)] === KEPT;
  return { town: within(p, hull(core), kept), blocks: blocks.sort((a, b) => b.empty - a.empty), paths: ways.length, idle, spread };
}

/** The convex hull of the squares of these tiles, turning left. */
function hull(tiles: Point[]): [number, number][] {
  const all = tiles.flatMap(({ x, y }) => [[x - .5, y - .5], [x + .5, y - .5], [x - .5, y + .5], [x + .5, y + .5]] as [number, number][]);
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const right = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) <= 0;
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const q of list) {
      while (h.length > 1 && right(h[h.length - 2], h[h.length - 1], q)) h.pop();
      h.push(q);
    }
    return h.slice(0, -1);
  };
  return [...half(all), ...half([...all].reverse())];
}

/** What is on each tile of the hull. */
function within(p: Hands, edge: [number, number][], kept: (x: number, y: number) => boolean): Occupancy["town"] {
  const n = { tiles: 0, built: 0, paths: 0, kept: 0, empty: 0, shut: 0 };
  if (!edge.length) return n;
  const { s } = p, land = p.world.view.growLand!(s), built = new Set(s.placed.flatMap((q) => q.cells.map((c) => `${c.x},${c.y}`)));
  const xs = edge.map(([x]) => x), ys = edge.map(([, y]) => y), x0 = Math.ceil(Math.min(...xs)), y0 = Math.ceil(Math.min(...ys));
  const side = Math.floor(Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0)) + 1;
  const levels = Array.from({ length: side * side }, (_, i) => {
    const x = x0 + i % side, y = y0 + Math.floor(i / side);
    return land.water(x, y) ? NO_GROUND : Math.round(land.level(x, y));
  });
  // as tooSteep (quarterHeights.ts) without a start level: the top of a cliff, and the slopes no earthwork makes gentle
  const left = levels.map((v, i) => {
    const beside = [...(i % side ? [i - 1] : []), ...((i + 1) % side ? [i + 1] : []), i - side, i + side];
    return beside.some((j) => levels[j] !== undefined && levels[j] !== NO_GROUND && v - levels[j] > CUT) ? NO_GROUND : v;
  });
  const soft = gentle(left, side);
  for (let i = 0; i < levels.length; i++) {
    const x = x0 + i % side, y = y0 + Math.floor(i / side), k = `${x},${y}`;
    if (!edge.every((a, j) => { const b = edge[(j + 1) % edge.length]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; })) continue;
    n.tiles++;
    if (built.has(k)) n.built++;
    else if (s.paths[k]) n.paths++;
    else if (levels[i] === NO_GROUND || p.world.view.amount?.(x, y) !== undefined) n.shut++;
    else if (kept(x, y)) n.kept++;
    else if (left[i] === NO_GROUND || Math.abs(soft[i] - left[i]) > CUT) n.shut++;
    else n.empty++;
  }
  return n;
}

/** `core`: the tiles of the main group. */
function spreadOf({ s, land }: Hands, ways: number[][]): { spread: Spread; core: Point[] } {
  const cells = new Map<number, Point[]>(), built = new Set<string>();
  for (const q of s.placed) {
    for (const c of q.cells) built.add(`${c.x},${c.y}`);
    const id = q.part?.of ?? q.id;
    (cells.get(id) ?? cells.set(id, []).get(id)!).push(...q.cells);
  }
  const list = s.placed.filter((q) => q.grow && !q.part && ofTown(q.build) && !land.isOutpost(q)).map((q) => {
    const own = cells.get(q.id)!, xs = own.map((c) => c.x), ys = own.map((c) => c.y);
    return { own, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), tiles: own.length };
  });
  const left = new Set(list);
  let main: typeof list = [], far = 0, all = 0;
  for (const first of list) {
    if (!left.delete(first)) continue;
    const group = [first];
    for (const a of group) for (const b of left) if (gap(a, b) <= LINK) left.delete(b), group.push(b);
    if (group.length > main.length) main = group;
  }
  for (const b of list) far += b.tiles * Math.hypot((b.x0 + b.x1) / 2 - land.camp.x, (b.y0 + b.y1) / 2 - land.camp.y), all += b.tiles;
  const bare = ways.filter(([x, y]) => {
    for (let dx = -BESIDE; dx <= BESIDE; dx++) for (let dy = -BESIDE; dy <= BESIDE; dy++) if (built.has(`${x + dx},${y + dy}`)) return false;
    return true;
  }).length;
  return { spread: { quarters: list.length, apart: list.length - main.length, far: Math.round(far / Math.max(1, all)), bare }, core: main.flatMap((q) => q.own) };
}
