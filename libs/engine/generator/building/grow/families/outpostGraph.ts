/**
 * How an outpost grows, the same mould for every people (outpostKinds.ts), in map tiles, the gate on the -y side at
 * y = 0: a way from the gate to a courtyard with its fire, about it houses two tiles wide (one or two in L or T, one
 * alone), add-ons and now and then a turret stuck on them, the outdoor blocks of the people. Each thing in turn takes the
 * free place nearest to the court that keeps a way to the gate: an outpost of `size` things is the first `size` of one
 * sequence, it grows by adding and never moves anything. The fence runs round them, with outer and inner corners. Pure.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { OUTPOSTS, type OutpostPeople } from "./outpostKinds.ts";
import type { CellHouse } from "../../../voxelBuilding/kits/forestHouses.ts";
import { slimEnds } from "../research/slim.ts";

export const OUTPOST_MIN = 8, OUTPOST_MAX = 12;

export type Tile = readonly [number, number];
export interface OutpostBlock {
  kind: string;
  role: "annex" | "outdoor" | "court";
  /** The lower corner: the block covers the tiles x, x+1 by y, y+1. */
  x: number;
  y: number;
  /** Quarter turns (+x to +y), after the mirror (x to -x). */
  turn: number;
  mirror: boolean;
}
/** A side of the fence, from a to b; `corner`: what it turns into at b. */
export interface FenceRun {
  a: Tile;
  b: Tile;
  corner: "outer" | "inner" | null;
}
export interface Outpost {
  people: OutpostPeople;
  blocks: OutpostBlock[];
  /** Every tile inside the fence. */
  ground: Tile[];
  /** The ways, and the open courtyard. */
  paths: Tile[];
  square: Tile[];
  /** The fence, a tile side each; the gate is left out (x -1 to 1 at y = 0). */
  fence: FenceRun[];
  /** The houses of cells, the main one first, and the turrets of one tile. */
  houses: CellHouse[];
  turrets: Tile[];
}

const k = (x: number, y: number) => `${x},${y}`;
const rect = (x: number, y: number, w: number, h: number): Tile[] => Array.from({ length: w * h }, (_, i): Tile => [x + (i % w), y + Math.floor(i / w)]);
export const blockTiles = (b: { x: number; y: number }): Tile[] => rect(b.x, b.y, 2, 2);

/** The fence round these tiles, their inside on its left. */
export function outline(tiles: Set<string>): FenceRun[] {
  const has = (x: number, y: number) => tiles.has(k(x, y));
  const runs: FenceRun[] = [];
  for (const t of tiles) {
    const [x, y] = t.split(",").map(Number);
    // each side: the tile beyond it, its two ends, the way along it
    for (const [dx, dy, a, b] of [[0, -1, [x, y], [x + 1, y]], [1, 0, [x + 1, y], [x + 1, y + 1]], [0, 1, [x + 1, y + 1], [x, y + 1]], [-1, 0, [x, y + 1], [x, y]]] as [number, number, Tile, Tile][]) {
      if (has(x + dx, y + dy)) continue;
      const ax = -dy, ay = dx;
      const corner = !has(x + ax, y + ay) ? "outer" : has(x + ax + dx, y + ay + dy) ? "inner" : null;
      runs.push({ a, b, corner });
    }
  }
  return runs;
}

/** No hole inside, and no two tiles meeting by a corner only. */
function closed(tiles: Set<string>): Set<string> {
  const xs = [...tiles].map((t) => +t.split(",")[0]), ys = [...tiles].map((t) => +t.split(",")[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  for (let changed = true; changed;) {
    changed = false;
    const outside = new Set([k(x0, y0)]);
    for (const t of outside) {
      const [x, y] = t.split(",").map(Number);
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= x0 && a <= x1 && b >= y0 && b <= y1 && !tiles.has(k(a, b))) outside.add(k(a, b));
    }
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      if (!tiles.has(k(x, y)) && !outside.has(k(x, y))) tiles.add(k(x, y)), changed = true;
      const a = tiles.has(k(x, y)), b = tiles.has(k(x + 1, y)), c = tiles.has(k(x, y + 1)), d = tiles.has(k(x + 1, y + 1));
      if (a && d && !b && !c) tiles.add(k(x + 1, y)), changed = true;
      if (b && c && !a && !d) tiles.add(k(x, y)), changed = true;
    }
  }
  return tiles;
}

const gateOpen = ({ a, b }: FenceRun) => !(a[1] === 0 && b[1] === 0 && Math.min(a[0], b[0]) >= -1 && Math.max(a[0], b[0]) <= 1);

// ---------- the mould ----------

const STEP: readonly Tile[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export type Shape = "L" | "T" | "hut";

/** The cells of a house two tiles wide, turned and maybe mirrored, its lower corner at (0, 0). */
function houseCells(shape: Shape, rng: () => number): Tile[] {
  const int = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  let cells: Tile[];
  if (shape === "hut") cells = rect(0, 0, 2, int(2, 3));
  else if (shape === "L") {
    const len = int(4, 5);
    cells = [...rect(0, 0, 2, len), ...rect(2, len - 2, int(2, 3), 2)];
  } else cells = [...rect(0, 0, 2, 6), ...rect(2, 2, int(2, 3), 2)];
  const turn = int(0, 3), mirror = rng() < 0.5;
  cells = cells.map(([x, y]): Tile => {
    let p: Tile = [mirror ? -x : x, y];
    for (let i = 0; i < turn; i++) p = [-p[1], p[0]];
    return p;
  });
  const x0 = Math.min(...cells.map((c) => c[0])), y0 = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]): Tile => [x - x0, y - y0]);
}

/** The gables: the ends of the arms (slim.ts); a house two by two has two, the other two sides are eaves. */
export function gablesOf(cells: Tile[], rng: () => number): string[] {
  const set = new Set(cells.map((c) => k(...c)));
  let ends = slimEnds(set);
  const axis = rng() < 0.5 ? 0 : 1;
  if (cells.length === 4) ends = ends.filter((e) => e.side % 2 === axis);
  return ends.flatMap((e) => e.cells.map((c) => `${c},${e.side}`));
}

export function outpostLayout(people: OutpostPeople, seed: number, size: number): Outpost {
  const kinds = OUTPOSTS[people], rng = subRng(seed, `camp ${people}`);
  const n = Math.max(OUTPOST_MIN, Math.min(OUTPOST_MAX, Math.round(size)));
  const int = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  const blocks: OutpostBlock[] = [], houses: CellHouse[] = [], turrets: Tile[] = [];
  /** What stands on a tile: the number of the thing. */
  const used = new Map<string, number>(), paths = new Map<string, Tile>(), fronts = new Set<string>();

  // the courtyard, of its own shape and place; its first row stays free for the way in
  const cw = int(3, 5), ch = int(3, 4), cx = int(1 - cw, -1), cy = int(2, 4), square = rect(cx, cy, cw, ch), inSquare = new Set(square.map((t) => k(...t)));
  const mid: Tile = [cx + cw / 2, cy + ch / 2], avenue = rect(-1, 0, 2, cy), way = new Set([...avenue, ...square].map((t) => k(...t)));
  blocks.push({ kind: kinds.court, role: "court", x: cx + int(0, cw - 2), y: cy + 1, turn: int(0, 3), mirror: false });
  for (const t of blockTiles(blocks[0])) used.set(k(...t), 0);

  const free = (t: Tile) => !used.has(k(...t)) && t[0] >= -10 && t[0] <= 9 && t[1] >= 1 && t[1] <= 17;
  /** Room for these tiles: nothing on them, no way, and a tile between them and any thing but their host. */
  const fits = (tiles: Tile[], host = -1) =>
    tiles.every((t) => free(t) && !way.has(k(...t)) && !paths.has(k(...t)) && !fronts.has(k(...t)) && rect(t[0] - 1, t[1] - 1, 3, 3).every((q) => (used.get(k(...q)) ?? host) === host || (used.get(k(...q)) === 0 && inSquare.has(k(...q)))));
  /** The way from a tile to the court or to the ways already made, null: none. */
  const route = (from: Tile, block: Set<string>): Tile[] | null => {
    if (!free(from) || block.has(k(...from))) return null;
    const back = new Map<string, Tile | null>([[k(...from), null]]), queue = [from];
    for (const t of queue) {
      if (way.has(k(...t)) || paths.has(k(...t))) {
        const list: Tile[] = [];
        for (let at: Tile | null = t; at; at = back.get(k(...at))!) if (!way.has(k(...at))) list.push(at);
        return list;
      }
      for (const [dx, dy] of STEP) {
        const q: Tile = [t[0] + dx, t[1] + dy];
        if (!back.has(k(...q)) && free(q) && !block.has(k(...q))) back.set(k(...q), t), queue.push(q);
      }
    }
    return null;
  };
  const lay = (list: Tile[]) => { for (const t of list) paths.set(k(...t), t); };
  // each house has its own side of the court, drawn by lot: behind, at a flank, or aside
  const sides: Tile[] = [[0, 5], [-4, 2], [4, 2], [-5, -1], [5, -1]];
  for (let i = sides.length - 1; i > 0; i--) { const j = int(0, i); [sides[i], sides[j]] = [sides[j], sides[i]]; }
  /** Every place of a shape, the best first: near its `side` of the court, or with none near the court and before it. */
  const places = (shape: Tile[], side?: Tile): Tile[][] => {
    const w = Math.max(...shape.map((c) => c[0])) + 1, h = Math.max(...shape.map((c) => c[1])) + 1, out: { tiles: Tile[]; score: number }[] = [];
    for (let x = -10; x <= 10 - w; x++) for (let y = 2; y <= 18 - h; y++) {
      const dx = x + w / 2 - mid[0], dy = y + h / 2 - mid[1], score = side ? Math.hypot(dx - side[0], dy - side[1]) + rng() * 2.5 : Math.hypot(dx, dy) + rng() * 3.5 + (dx + dy) * 0.3;
      const tiles = shape.map(([a, b]): Tile => [x + a, y + b]);
      if (fits(tiles)) out.push({ tiles, score });
    }
    return out.sort((a, b) => a.score - b.score).map((o) => o.tiles);
  };
  const count = () => blocks.length + houses.length + turrets.length;

  const house = (shape: Shape) => {
    const cells = houseCells(shape, rng), gables = gablesOf(cells, rng);
    for (const tiles of places(cells, sides[houses.length])) {
      const dx = tiles[0][0] - cells[0][0], dy = tiles[0][1] - cells[0][1], block = new Set(tiles.map((t) => k(...t)));
      const lit = gables.map((g) => { const [x, y, d] = g.split(",").map(Number); return `${x + dx},${y + dy},${d}`; });
      // a door the camera sees, towards the court if it can
      const doors = tiles.flatMap(([x, y]) => [0, 3, 1, 2].flatMap((side) => {
        const front: Tile = [x + STEP[side][0], y + STEP[side][1]];
        return block.has(k(...front)) ? [] : [{ x, y, side, front, score: (side === 1 || side === 2 ? 30 : 0) + Math.hypot(front[0] + 0.5 - mid[0], front[1] + 0.5 - mid[1]) + (lit.includes(`${x},${y},${side}`) ? 0 : 0.5) }];
      })).sort((a, b) => a.score - b.score);
      for (const d of doors) {
        const path = route(d.front, block);
        if (!path) continue;
        for (const t of tiles) used.set(k(...t), count());
        lay(path), fronts.add(k(...d.front));
        houses.push({ cells: tiles.map((t): [number, number] => [t[0], t[1]]), gables: lit, door: { x: d.x, y: d.y, side: d.side }, eave: 0.52 + rng() * 0.14, chimney: rng() < 0.55, porch: rng() < 0.4 });
        return;
      }
    }
  };
  /** A way to one of the tiles beside these. */
  const reach = (tiles: Tile[]): Tile[] | null => {
    const block = new Set(tiles.map((t) => k(...t)));
    let best: Tile[] | null = null;
    for (const [x, y] of tiles) for (const [dx, dy] of STEP) {
      if (way.has(k(x + dx, y + dy)) && !used.has(k(x + dx, y + dy))) return [];
      const path = route([x + dx, y + dy], block);
      if (path && (!best || path.length < best.length)) best = path;
    }
    return best;
  };
  const outdoor = (kind: string, role: OutpostBlock["role"]) => {
    for (const tiles of places(rect(0, 0, 2, 2))) {
      const path = reach(tiles);
      if (!path) continue;
      for (const t of tiles) used.set(k(...t), count());
      lay(path);
      blocks.push({ kind, role, x: tiles[0][0], y: tiles[0][1], turn: 0, mirror: rng() < 0.5 });
      return;
    }
  };
  /** How many things butt against each house: two at most. */
  const joined: number[] = [];
  /** A thing of `w` x `w` tiles against a house, which its +x side (turned) faces; `first`: the house tried first. */
  const addOn = (first: number, w: 1 | 2, put: (x: number, y: number, turn: number) => void) => {
    for (let h = 0; h < houses.length; h++) {
      const i = (first + h) % houses.length;
      if ((joined[i] ?? 0) >= 2) continue;
      const host = houses[i], cells = new Set(host.cells.map((c) => k(...c))), owner = used.get(k(...host.cells[0]))!;
      const found: { tiles: Tile[]; turn: number; score: number }[] = [];
      for (const [x, y] of host.cells) for (let turn = 0; turn < 4; turn++) {
        const [ux, uy] = STEP[(turn + 1) % 4];
        for (let off = 0; off < w; off++) {
          const x0 = ux > 0 ? x - w : ux < 0 ? x + 1 : x - off, y0 = uy > 0 ? y - w : uy < 0 ? y + 1 : y - off;
          const tiles = rect(x0, y0, w, w);
          const touching = tiles.filter(([a, b]) => cells.has(k(a + ux, b + uy))).length;
          if (touching < w || !fits(tiles, owner)) continue;
          // not behind the house, where it would not be seen
          found.push({ tiles, turn, score: rng() * 3 + (turn === 2 || turn === 3 ? 2.5 : 0) });
        }
      }
      for (const c of found.sort((a, b) => a.score - b.score)) {
        const path = reach(c.tiles);
        if (!path) continue;
        for (const t of c.tiles) used.set(k(...t), owner);
        lay(path), put(c.tiles[0][0], c.tiles[0][1], c.turn), joined[i] = (joined[i] ?? 0) + 1;
        return;
      }
    }
  };
  const addOns = [...kinds.addOns];
  for (let i = addOns.length - 1; i > 0; i--) { const j = int(0, i); [addOns[i], addOns[j]] = [addOns[j], addOns[i]]; }
  const shelter = (kind: string, h: number) => addOn(h, 2, (x, y, turn) => blocks.push({ kind, role: "annex", x, y, turn, mirror: false }));
  const turret = (h: number) => addOn(h, 1, (x, y) => turrets.push([x, y]));

  const shape = (): Shape => rng() < 0.5 ? "L" : "T";
  const main = shape(), second: Shape | null = rng() < 0.6 ? "L" : null;
  const watch = rng() < 0.6 || !!kinds.tower, watchFirst = watch && rng() < 0.5, outs = rng() < 0.5 ? [...kinds.outdoor] : [kinds.outdoor[1], kinds.outdoor[0]];
  const yard = () => outdoor(kinds.yard, "court");
  const steps: (() => void)[] = [
    () => house(main),
    () => house("hut"),
    () => watchFirst ? turret(0) : shelter(addOns[0], 0),
    () => outdoor(outs[0], "outdoor"),
    () => outdoor(outs[1], "outdoor"),
    () => second ? house(second) : yard(),
    () => watchFirst ? shelter(addOns[0], 0) : watch ? turret(int(0, 1)) : shelter(addOns[2], 1),
    yard,
    () => shelter(addOns[1], 2),
    () => outdoor(outs[0], "outdoor"),
    () => outdoor(outs[1], "outdoor"),
    () => outdoor(outs[0], "outdoor"),
    () => outdoor(outs[1], "outdoor"),
  ];
  for (const step of steps) if (count() < n) step();

  // a tight fence: a tile beside every thing (not aslant), the ways and the court as they are, a porch behind the gate
  const inside = new Set<string>();
  for (const t of used.keys()) {
    const [x, y] = t.split(",").map(Number);
    inside.add(t);
    for (const [dx, dy] of STEP) if (y + dy >= 0) inside.add(k(x + dx, y + dy));
  }
  for (const t of [...square, ...paths.values(), ...avenue, ...rect(-2, 0, 4, 2)]) inside.add(k(...t));
  closed(inside);
  // never a plain rectangle: without an inner corner, a bay is added behind
  if (!outline(inside).some((r) => r.corner === "inner")) {
    const all = [...inside].map((t) => t.split(",").map(Number)), top = Math.max(...all.map((t) => t[1]));
    inside.add(k(Math.min(...all.map((t) => t[0])), top + 1));
  }
  const ground = [...inside].map((t) => t.split(",").map(Number) as unknown as Tile);
  const onPath = new Map([...avenue, ...paths.values()].filter((t) => !inSquare.has(k(...t))).map((t) => [k(...t), t]));
  return { people, blocks, houses, turrets, ground, paths: [...onPath.values()], square, fence: outline(inside).filter(gateOpen) };
}
