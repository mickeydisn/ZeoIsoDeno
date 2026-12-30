/**
 * What a walled place is made with: its tiles and things, and the tools that grow its floor and set things on it. Shared
 * by the layout of the dungeons (dungeonGraph.ts) and the city (cityGraph.ts). Pure.
 */
import { key as tileKey, spot } from "../../../../game/roads/tileKeys.ts";
import { ESWN } from "../../../../core/sides.ts";

export type Cell = [number, number];
/** A building or landmark: its corner of lowest x and y, its size, the tiles of it that stop a walker. */
export interface DungeonThing {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0: the front to -y; 3: to -x. Both face the eye. */
  turn: 0 | 3;
  solid: Cell[];
  landmark: boolean;
  /** Drawn larger than it was made (the city only). */
  scale?: number;
  /** A composed ruin: its cells of CELL by CELL tiles (corner), the sides joined to another (+x, +y, -x, -y). */
  parts?: { x: number; y: number; joined: boolean[]; addon?: string }[];
  /** A house of a town: its cut tiles as the quarter engine laid them (dungeonTown.ts). */
  tiles?: { x: number; y: number; name: string; turn: number }[];
}
export interface Decor {
  kind: 0 | 1;
  cells: Cell[];
}

/** A great work: its size and the tiles of it that stop a walker. */
export interface Landmark {
  kind: string;
  w: number;
  h: number;
  /** Its solid tiles; all of it when not said. */
  solid?: Cell[];
}
export const rect = (x: number, y: number, w: number, h: number): Cell[] => Array.from({ length: w * h }, (_, i): Cell => [x + (i % w), y + Math.floor(i / w)]);
export const key = ([x, y]: readonly [number, number]) => tileKey(x, y);
export const cell = (k: string): Cell => { const [x, y] = spot(k); return [x, y]; };
export const SIDES: Cell[] = [[0, 1], [1, 0], [-1, 0], [0, -1]];

/** The side of a cell of a composed ruin, in tiles. */
export const CELL = 3;
/** The clusters of the courts, in cells: great crosses first, then crosses, T and L; the last three where room lacks. */
export const SHAPES: Cell[][] = [
  [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [2, 4]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [1, 0]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [1, 0], [0, 1]],
];
export const turnCells = (cells: Cell[], n: number): Cell[] => {
  let out = cells;
  for (let i = 0; i < n; i++) {
    const top = Math.max(...out.map((c) => c[1]));
    out = out.map(([x, y]): Cell => [top - y, x]);
  }
  return out;
};
export const cellTiles = (blocks: Cell[]): Cell[] => blocks.flatMap(([x, y]) => rect(x * CELL, y * CELL, CELL, CELL));
/** The cells of a ruin at (x, y): their joined sides, the addon on the last end of a wing. */
export const partsOf = (blocks: Cell[], x: number, y: number, addon?: string): NonNullable<DungeonThing["parts"]> => {
  const has = new Set(blocks.map(key));
  const out: NonNullable<DungeonThing["parts"]> = blocks.map(([a, b]) => ({ x: x + a * CELL, y: y + b * CELL, joined: ESWN.map(([dx, dy]) => has.has(key([a + dx, b + dy]))) }));
  const end = [...out].reverse().find((p) => p.joined.filter(Boolean).length === 1);
  if (end && addon) {
    end.addon = addon;
    // the annex takes the place of that cell: the module beside it closes its own end
    const s = end.joined.indexOf(true), next = out.find((p) => p.x === end.x + [CELL, 0, -CELL, 0][s] && p.y === end.y + [0, CELL, 0, -CELL][s])!;
    next.joined[(s + 2) % 4] = false;
  }
  return out;
};

/** The tools a place grows with, over its floor and its ways: courts, ways three wide, the ground of a great work. */
export function grower(rng: () => number) {
  const int = (n: number) => Math.floor(rng() * n);
  const floor = new Set<string>(), paths = new Set<string>();
  const add = (cells: Cell[], to = floor) => cells.forEach((c) => to.add(key(c)));
  const stamp = (x: number, y: number, n: number) => add(rect(Math.round(x - n / 2), Math.round(y - n / 2), n, n));
  /** A court: blocks thrown about a place, so its edge is ragged. */
  const court = (x: number, y: number, r: number) => {
    stamp(x, y, 3);
    for (let i = 0; i < r * r * 0.55 + 4; i++) {
      const a = rng() * 6.283, d = Math.sqrt(rng()) * r;
      stamp(x + Math.cos(a) * d, y + Math.sin(a) * d, rng() < 0.6 ? 3 : 2);
    }
  };
  /** A way three wide from one place to another, its middle kept as path. */
  const way = ([x0, y0]: Cell, [x1, y1]: Cell) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      stamp(x, y, i % 7 === 3 ? 4 : 3);
      add(rect(Math.round(x - 1), Math.round(y - 1), 2, 2), paths);
    }
  };

  // the great works first: each claims its ground, with a walk of three about it
  const works: { l: Landmark; x: number; y: number }[] = [];
  const clear = (x: number, y: number, w: number, h: number) => works.every((o) => x + w + 3 <= o.x || o.x + o.l.w + 3 <= x || y + h + 3 <= o.y || o.y + o.l.h + 3 <= y);
  const claim = (l: Landmark, x: number, y: number) => {
    works.push({ l, x, y });
    add(rect(x - 2, y - 2, l.w + 4, l.h + 4));
    // bays and juts about it
    for (let i = 0; i < l.w + l.h; i++) {
      const u = rng() * 2 - 1, side = int(4);
      const px = side < 2 ? x + l.w / 2 + u * (l.w / 2 + 2) : side === 2 ? x - 2 : x + l.w + 2;
      const py = side >= 2 ? y + l.h / 2 + u * (l.h / 2 + 2) : side ? y - 2 : y + l.h + 2;
      stamp(px, py, rng() < 0.6 ? 3 : 2);
    }
  };
  return { floor, paths, add, stamp, court, way, works, clear, claim };
}

/** What sets things on a floor: `put` one, and find `room` for one, off the ways and off what is `taken`. */
export function furnisher(rng: () => number, floor: Set<string>, paths: Set<string>, round: Set<string>, things: DungeonThing[], taken: Set<string>) {
  const int = (n: number) => Math.floor(rng() * n), add = (cells: Cell[], to: Set<string>) => cells.forEach((c) => to.add(key(c)));
  /** `loose`: keep only the solid tiles and their walk, not the whole box. */
  const put = (kind: string, x: number, y: number, w: number, h: number, turn: 0 | 3, solid: Cell[], landmark: boolean, loose = false) => {
    things.push({ kind, x, y, w, h, turn, solid: solid.map(([a, b]): Cell => [x + a, y + b]), landmark });
    if (loose) for (const [a, b] of solid) add(rect(x + a - 1, y + b - 1, 3, 3), taken);
    else add(rect(x - 1, y - 1, w + 2, h + 2), taken);
  };
  /** A free place for a square: a walk all about it, off the ways; the farthest from what stands, of a few tries. */
  let floors: Cell[] | undefined;
  const room = (w: number, d = w, shape = rect(0, 0, w, d)): Cell | null => {
    floors ??= [...floor].map(cell);
    let best: Cell | null = null, far = -1, found = 0;
    for (let t = 0; floors.length && t < 1500 && found < 14; t++) {
      const [x, y] = floors[int(floors.length)];
      if (!shape.every(([a, b]) => rect(x + a - 1, y + b - 1, 3, 3).every((c) => floor.has(key(c)))) || shape.some(([a, b]) => taken.has(key([x + a, y + b])) || paths.has(key([x + a, y + b])) || round.has(key([x + a, y + b])))) continue;
      found++;
      const gap = Math.min(...things.map((o) => Math.hypot(o.x + o.w / 2 - x - w / 2, o.y + o.h / 2 - y - d / 2) - (o.w + o.h) / 4));
      if (gap > far) best = [x, y], far = gap;
    }
    return best;
  };
  return { put, room };
}

/** Whether the floor still holds together about these tiles once they stop a walker (looked at close by them). */
function passes(cells: Cell[], walk: Set<string>): boolean {
  const gone = new Set(cells.map(key)), xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs) - 5, x1 = Math.max(...xs) + 5, y0 = Math.min(...ys) - 5, y1 = Math.max(...ys) + 5;
  const open = (k: string) => walk.has(k) && !gone.has(k);
  const beside = [...new Set(cells.flatMap(([x, y]) => SIDES.map(([dx, dy]) => key([x + dx, y + dy]))).filter(open))];
  if (!beside.length) return false;
  const seen = new Set([beside[0]]), queue = [cell(beside[0])];
  for (const [x, y] of queue) {
    for (const [dx, dy] of SIDES) {
      const n: Cell = [x + dx, y + dy], k = key(n);
      if (n[0] >= x0 && n[0] <= x1 && n[1] >= y0 && n[1] <= y1 && !seen.has(k) && open(k)) seen.add(k), queue.push(n);
    }
  }
  return beside.every((k) => seen.has(k));
}

/**
 * The forecourts: against each free side of each cell of the composed buildings, a band one or two tiles wide, off the
 * ways. Most are plaza; some are decor, never before a door nor where it would cut the floor, two tiles long at least.
 * `floor`: what may be walked but for the things; `ways`: the paths and the way round; `shut`: the gates and about.
 */
export function forecourts(rng: () => number, things: DungeonThing[], floor: Set<string>, ways: Set<string>, shut: Set<string>): { courts: Cell[]; decor: Decor[] } {
  const solid = new Set(things.flatMap((t) => t.solid).map(key)), walk = new Set([...floor].filter((k) => !solid.has(k)));
  const free = new Set([...walk].filter((k) => !ways.has(k) && !shut.has(k))), courts: Cell[] = [], decor: Decor[] = [];
  /** What a walker must still come to: each thing by a tile beside it. */
  const reach = things.map((t) => t.solid.flatMap(([x, y]) => SIDES.map(([dx, dy]) => key([x + dx, y + dy]))).filter((k) => walk.has(k)));
  const sides: readonly Cell[] = ESWN;
  /** A band before a front, `dx, dy` out of it; `door`: never decor there. */
  const front = (edge: Cell[], [dx, dy]: Cell, door: boolean, share = 0.3) => {
    const deep = rng() < 0.55 ? 2 : 1, band: Cell[] = [];
    for (const [x, y] of edge) {
      for (let d = 1; d <= deep; d++) {
        const c: Cell = [x + dx * d, y + dy * d];
        if (!free.has(key(c))) break;
        band.push(c);
      }
    }
    if (!band.length) return;
    band.forEach((c) => free.delete(key(c)));
    const along = new Set(band.map((c) => c[dx ? 1 : 0])).size;
    const gone = new Set(band.map(key));
    if (!door && along >= 2 && rng() < share && passes(band, walk) && reach.every((r) => !r.length || r.some((k) => walk.has(k) && !gone.has(k)))) {
      gone.forEach((k) => walk.delete(k));
      decor.push({ kind: rng() < 0.5 ? 0 : 1, cells: band });
    } else courts.push(...band);
  };
  for (const t of things) {
    if (t.tiles) {
      // a grown building: its sides in stretches of three tiles
      const own = new Set(t.solid.map(key));
      for (const [dx, dy] of sides) {
        const edge = t.solid.filter(([x, y]) => !own.has(key([x + dx, y + dy]))).sort((a, b) => dx ? a[0] - b[0] || a[1] - b[1] : a[1] - b[1] || a[0] - b[0]);
        for (let i = 0; i < edge.length; i += CELL) {
          const part = edge.slice(i, i + CELL);
          front(part, [dx, dy], false, 0.15);
        }
      }
      continue;
    }
    if (!t.parts) continue;
    const built = new Set(t.parts.map((p) => key([p.x, p.y])));
    for (const p of t.parts) {
      const door = p.addon ? -1 : !p.joined[3] ? 3 : !p.joined[2] ? 2 : -1;
      sides.forEach(([dx, dy], s) => {
        if (built.has(key([p.x + dx * CELL, p.y + dy * CELL]))) return;
        front(Array.from({ length: CELL }, (_, i): Cell => dx ? [p.x + (dx > 0 ? CELL - 1 : 0), p.y + i] : [p.x + i, p.y + (dy > 0 ? CELL - 1 : 0)]), [dx, dy], s === door);
      });
    }
  }
  return { courts, decor };
}
