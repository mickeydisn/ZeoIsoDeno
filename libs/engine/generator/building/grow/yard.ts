/**
 * A yard built up freely, like a hamlet (grow.ts), for a graph with a path tile and `blockGap`. Nothing here is drawn
 * by the solver and nothing is planned ahead: each order looks at what stands now (and at what became forbidden since:
 * roads, water, other buildings) and takes the best place there is.
 *
 *   heart      an irregular little square round the well: always open ground
 *   workshops  blocks, 2x2 then 3x2 or 2x3; `blockGap` free cells between two when there is room, one at least; the
 *              cell before the signed corner free and walked to; nobody is shut in
 *   paths      found again after each order: from each front the shortest natural way to the paths already there,
 *              in the order the workshops came, so the older ways stay; two ways out of the yard
 *   courts     what is left between: the grown yard, the workers, patches of trees
 *
 * What was grown stays where it is, whatever way it was laid out. Pure.
 */
import type { Placed, Spot } from "./blocks.ts";
import { NESW } from "../../../core/sides.ts";

/** Cells in one group of court at most. */
const GROUP = 4;
/** Cells just in front of a signed corner, from it: nothing tall there when there is another place. */
const BEFORE: readonly [number, number][] = [[-1, 0], [-2, 0], [0, -1], [0, -2], [-1, -1], [-2, -1], [-1, -2], [-2, -2]];
const SIDES: readonly [number, number][] = NESW;
const ROUND: readonly [number, number][] = [...SIDES, [1, -1], [1, 1], [-1, 1], [-1, -1]];
/** A way goes straight this far before it would rather turn. */
const STRAIGHT = 4;
/** Ways over one cell from this many on: the path is two wide there. */
const BUSY = 4;

export interface Yard {
  /** Free cells wanted between two blocks. 0: blocks of different parts stand wall to wall, one long body. */
  gap: number;
  isBlocked: (x: number, y: number) => boolean;
  reach: number;
  seed: number;
  /** The layer of a grown tile. */
  layerOf: (t: Placed) => string;
  /** The layers of the blocks. */
  parts: ReadonlySet<string>;
}

const key = (x: number, y: number) => `${x},${y}`;
const spot = (k: string): [number, number] => k.split(",").map(Number) as [number, number];
const sides = (k: string): string[] => {
  const [x, y] = spot(k);
  return SIDES.map(([dx, dy]) => key(x + dx, y + dy));
};
const hash = (seed: number, x: number, y: number) => (Math.imul(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ seed, 2654435761) >>> 8) % 997;
const cheb = (a: string, b: string) => {
  const [x, y] = spot(a), [u, v] = spot(b);
  return Math.max(Math.abs(x - u), Math.abs(y - v));
};

/** The square round the well: its eight neighbours but one corner, and a few cells more on some sides. */
function heartOf(yard: Yard): Set<string> {
  const out = new Set<string>(), corner = 4 + hash(yard.seed, 1, 1) % 4;
  ROUND.forEach(([x, y], i) => i !== corner && out.add(key(x, y)));
  SIDES.forEach(([x, y], i) => {
    if (hash(yard.seed, 2, i) % 2) out.add(key(2 * x, 2 * y)).add(key(2 * x + y, 2 * y + x));
  });
  return new Set([...out].filter((k) => !yard.isBlocked(...spot(k))));
}

interface Block {
  layer: string;
  cells: string[];
  /** The signed corner: the nearest to the camera. */
  front: [number, number];
}

/** The grown tiles by what matters here. `blocks`: in the order their first tile came. */
function survey(yard: Yard, grown: readonly Placed[]) {
  const all = new Map(grown.map((t) => [key(t.x, t.y), yard.layerOf(t)]));
  const of = (is: (l: string) => boolean) => new Set([...all].filter(([, l]) => is(l)).map(([k]) => k));
  const parts = of((l) => yard.parts.has(l)), workers = of((l) => l === "worker");
  const blocks: Block[] = [], seen = new Set<string>();
  for (const start of parts) {
    if (seen.has(start)) continue;
    const layer = all.get(start)!, cells = [start];
    seen.add(start);
    for (const c of cells) for (const n of sides(c)) if (all.get(n) === layer && !seen.has(n)) seen.add(n), cells.push(n);
    blocks.push({ layer, cells, front: frontOf(cells) });
  }
  const before = new Set(blocks.flatMap(({ front: [x, y] }) => BEFORE.map(([dx, dy]) => key(x + dx, y + dy))));
  return { all, parts, workers, blocks, before, court: of((l) => l === "FP"), heart: heartOf(yard) };
}

type Survey = ReturnType<typeof survey>;

const frontOf = (cells: readonly string[]) => cells.map(spot).sort((a, b) => a[0] + a[1] - b[0] - b[1] || a[0] - b[0])[0];
/** The cell before a block, toward the camera: its way in. */
const doorOf = ({ front: [x, y] }: Pick<Block, "front">) => key(x, y - 1);

/** Ground one walks: not forbidden, no workshop, no worker, not the well. */
const walked = (yard: Yard, s: Survey, k: string) => !s.parts.has(k) && !s.workers.has(k) && k !== "0,0" && !yard.isBlocked(...spot(k));

/** The cells reached on foot from the heart. */
function reached(yard: Yard, s: Survey, taken: ReadonlySet<string>): Set<string> {
  const run = [...s.heart].filter((k) => !taken.has(k)), out = new Set(run);
  for (const c of run) for (const n of sides(c)) if (!out.has(n) && !taken.has(n) && walked(yard, s, n)) out.add(n), run.push(n);
  return out;
}

/**
 * May these cells be built on? Nobody is shut in: every way in that is reached now still is, the new block's too, and
 * the yard keeps a way out past everything that stands.
 */
function leaves(yard: Yard, s: Survey, now: ReadonlySet<string>, add: readonly string[], doors: readonly string[]): boolean {
  const taken = new Set(add), after = reached(yard, s, taken);
  if (!doors.every((k) => after.has(k))) return false;
  if (s.blocks.some((b) => now.has(doorOf(b)) && !after.has(doorOf(b)) && !add.includes(doorOf(b)))) return false;
  const built = [...s.parts, ...add].map(spot);
  const xs = built.map((c) => c[0]), ys = built.map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(0, ...xs), Math.max(0, ...xs), Math.min(0, ...ys), Math.max(0, ...ys)];
  return [...after].some((k) => {
    const [x, y] = spot(k);
    return x < x0 || x > x1 || y < y0 || y > y1;
  });
}

/** May a block of this part take (x, y)? `block`: the block it extends (null: a new one). One free cell at least. */
export function yardFree(yard: Yard, grown: readonly Placed[], x: number, y: number, block: ReadonlySet<string> | null): boolean {
  if (yard.isBlocked(x, y) || (x === 0 && y === 0) || grown.some((t) => t.x === x && t.y === y)) return false;
  const s = survey(yard, grown), k = key(x, y);
  if (s.heart.has(k)) return false;
  return s.blocks.every((b) => block?.has(b.cells[0]) || (k !== doorOf(b) && b.cells.every((c) => cheb(c, k) > Math.min(1, yard.gap))));
}

/** How good a new block at `cells` is. */
function placeWorth(yard: Yard, s: Survey, cells: readonly string[], random: () => number): number {
  const xs = cells.map((c) => spot(c)[0]), ys = cells.map((c) => spot(c)[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const [fx, fy] = frontOf(cells);
  // near the heart first
  let v = -1.1 * Math.hypot(cx, cy);
  let gap = Infinity;
  const doors = s.blocks.map(doorOf);
  for (const b of s.blocks) {
    const bx = b.cells.map((c) => spot(c)[0]), by = b.cells.map((c) => spot(c)[1]);
    const d = Math.min(...cells.flatMap((c) => b.cells.map((o) => cheb(c, o))));
    gap = Math.min(gap, d);
    if (d > 6) continue;
    // joined: the more wall they share, the better
    if (!yard.gap) v += Math.min(2, cells.reduce((n, c) => n + sides(c).filter((o) => b.cells.includes(o)).length, 0)) * 1.5;
    // staggered: no edge in the line of a neighbour's edge
    else v -= 1.6 * (Number(Math.min(...bx) === x0 || Math.max(...bx) === x1) + Number(Math.min(...by) === y0 || Math.max(...by) === y1));
    // the camera sees the fronts: none stands right before another
    const [u, w] = b.front;
    if (x1 < u && y1 < w && u - x1 <= 3 && w - y1 <= 3) v -= 3;
    if (fx > Math.max(...bx) && fy > Math.max(...by) && fx - Math.max(...bx) <= 3 && fy - Math.max(...by) <= 3) v -= 3;
  }
  // the wanted room between neighbours, and not strung out
  // joined parts: one body, not islands
  if (!yard.gap && gap > 1) v -= 4;
  if (gap < Infinity) v += gap === yard.gap + 1 ? 2 : gap === yard.gap + 2 ? 1 : gap <= yard.gap ? -3 : -(gap - yard.gap - 1);
  // round a small court, facing it: the way in close to the heart or to another one's
  const toCourt = Math.min(Math.hypot(fx, fy - 1) - 1, ...doors.map((k) => Math.hypot(spot(k)[0] - fx, spot(k)[1] - fy + 1)));
  v += toCourt <= 3.5 ? 1.5 : -0.3 * (toCourt - 3.5);
  // against what is forbidden ground is kept free for later
  let walls = 0;
  for (const c of cells) for (const n of sides(c)) if (yard.isBlocked(...spot(n))) walls++;
  return v + 0.5 * walls + random() * 3.5;
}

const SQUARE: readonly [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1]];

/**
 * The places for a new block, best first: every 2x2 (or `shapes`: the tiles of a part that is no block) round what stands, with the wanted room between blocks, then with
 * one cell only, then anywhere in reach. Each leaves everybody their way.
 */
export function yardBlocks(yard: Yard, grown: readonly Placed[], random: () => number, shapes: (readonly [number, number][])[] = [SQUARE]): Spot[][] {
  const s = survey(yard, grown), now = reached(yard, s, new Set());
  const taken = new Set(grown.filter((t) => yard.layerOf(t) !== "0" || t.name === "Prop").map((t) => key(t.x, t.y)));
  const workers = new Set(s.blocks.map(doorOf));
  const all: { cells: string[]; gap: number; v: number }[] = [];
  for (let x = -yard.reach; x < yard.reach; x++) {
    for (let y = -yard.reach; y < yard.reach; y++) {
      for (const shape of shapes) {
      const cells = shape.map(([i, j]) => key(x + i, y + j));
      if (cells.some((c) => taken.has(c) || s.heart.has(c) || workers.has(c) || c === "0,0" || yard.isBlocked(...spot(c)))) continue;
      const door = key(x, y - 1);
      if (!walked(yard, s, door)) continue;
      const gap = Math.min(Infinity, ...[...s.parts].flatMap((o) => cells.map((c) => cheb(c, o))));
      if (gap <= Math.min(1, yard.gap)) continue;
      // room to grow by a unit on one side at least
      const grows = cells.length === 4 && [[[2, 0], [2, 1]], [[0, 2], [1, 2]]].some((side) => side.every(([i, j]) => {
        const k = key(x + i, y + j);
        return !taken.has(k) && !s.heart.has(k) && !yard.isBlocked(...spot(k)) && [...s.parts].every((o) => cheb(o, k) > Math.min(1, yard.gap));
      }));
      all.push({ cells, gap, v: placeWorth(yard, s, cells, random) + (grows ? 3 : 0) });
      }
    }
  }
  const out: Spot[][] = [];
  // the wanted room first; then one cell; each time the near places before the far ones
  const tiers: ((c: { cells: string[]; gap: number }) => boolean)[] = [(c) => c.gap > yard.gap && c.gap <= yard.gap + 4, () => true];
  for (const tier of tiers) {
    for (const c of all.filter(tier).sort((a, b) => b.v - a.v)) {
      if (leaves(yard, s, now, c.cells, [key(spot(c.cells[0])[0], spot(c.cells[0])[1] - 1)])) out.push(c.cells.map((k) => ({ x: spot(k)[0], y: spot(k)[1] })));
      if (out.length >= 4) return out;
    }
  }
  return out;
}

/** Does growing `block` by `add` leave everybody their way, the grown block its own? */
export function yardKeeps(yard: Yard, grown: readonly Placed[], block: readonly string[], add: readonly Spot[]): boolean {
  const s = survey(yard, grown), added = add.map((c) => key(c.x, c.y)), [x, y] = frontOf([...block, ...added]);
  const door = key(x, y - 1);
  // its own way in may move with its corner: judged as the new one
  const others = { ...s, blocks: s.blocks.filter((b) => !b.cells.includes(block[0])) };
  return walked(yard, s, door) && leaves(yard, others, reached(yard, s, new Set()), added, [door]);
}

/** A court cell may be grown here: open ground that is no path, no way in, not the heart. */
function courtCells(yard: Yard, s: Survey, paths: ReadonlySet<string>): [number, number][] {
  const lived = [...s.parts, ...paths];
  const doors = new Set(s.blocks.map(doorOf)), out = new Map<string, [number, number]>();
  for (const k of lived.length ? lived : ["0,0"]) {
    const [x, y] = spot(k);
    for (const [dx, dy] of ROUND) {
      const n = key(x + dx, y + dy);
      if (!s.all.has(n) && !s.heart.has(n) && !paths.has(n) && !doors.has(n) && n !== "0,0" && !yard.isBlocked(x + dx, y + dy)) out.set(n, [x + dx, y + dy]);
    }
  }
  return [...out.values()];
}

/** The cells of the court group(s) a cell at `k` would belong to. */
function groupSize(court: ReadonlySet<string>, k: string): number {
  const run = [k], seen = new Set(run);
  for (const c of run) for (const n of sides(c)) if (court.has(n) && !seen.has(n)) seen.add(n), run.push(n);
  return run.length;
}

/** How far (x, y) is from the nearest block, or from the start when there is none. */
const away = (s: Survey, x: number, y: number) => Math.min(...(s.parts.size ? [...s.parts] : ["0,0"]).map((k) => cheb(k, key(x, y))));

const pathsOf = (yard: Yard, grown: readonly Placed[]) => new Set(yardPaths(yard, grown).map((t) => key(t.x, t.y)));

/** The court cells one unit of yard adds: `n` of them in one group of four at most. */
export function yardCourt(yard: Yard, grown: readonly Placed[], n: number, random: () => number): Spot[] {
  const s = survey(yard, grown), added: Spot[] = [], court = new Set(s.court);
  const paths = pathsOf(yard, grown);
  for (let i = 0; i < n; i++) {
    const last = added.at(-1);
    const best = courtCells(yard, s, paths)
      .filter(([x, y]) => !court.has(key(x, y)) && groupSize(court, key(x, y)) <= GROUP)
      .map(([x, y]) => {
        const k = key(x, y);
        const joins = sides(k).some((c) => (last ? c === key(last.x, last.y) : court.has(c)));
        return { x, y, v: (joins ? 4 : 0) - away(s, x, y) - 0.2 * Math.hypot(x, y) - (s.before.has(k) ? 3 : 0) + random() * 1.5 };
      })
      .sort((a, b) => b.v - a.v)[0];
    if (!best) break;
    court.add(key(best.x, best.y));
    s.all.set(key(best.x, best.y), "FP");
    added.push({ x: best.x, y: best.y });
  }
  return added;
}

/** The place of one worker: beside a workshop or a path, off the ways in, shutting nobody in. */
export function yardWorker(yard: Yard, grown: readonly Placed[], random: () => number): Spot | null {
  const s = survey(yard, grown), paths = pathsOf(yard, grown), now = reached(yard, s, new Set());
  const places = courtCells(yard, s, paths)
    .filter(([x, y]) => [...s.all.keys()].some((k) => cheb(k, key(x, y)) <= 2))
    .map(([x, y]) => {
      const k = key(x, y);
      const byPath = sides(k).some((c) => paths.has(c));
      const crowd = sides(k).filter((c) => s.workers.has(c)).length;
      return { x, y, v: -2 * Math.min(away(s, x, y), 4) + (byPath ? 2 : 0) - 1.5 * crowd - (s.before.has(k) ? 6 : 0) - 0.15 * Math.hypot(x, y) + random() * 1.5 };
    })
    .sort((a, b) => b.v - a.v);
  const best = places.find((p) => leaves(yard, s, now, [key(p.x, p.y)], []));
  return best ? { x: best.x, y: best.y } : null;
}

/**
 * The shortest natural way from `from` to a cell of `net`: a step costs one, a little more by the cell, more when it
 * goes straight for long, runs along a path there is, or crosses the grown court.
 */
function way(yard: Yard, s: Survey, from: string, net: ReadonlySet<string>): string[] | null {
  if (net.has(from)) return [from];
  interface Step {
    k: string;
    dir: number;
    run: number;
    cost: number;
    from: Step | null;
  }
  const open: Step[][] = [[{ k: from, dir: -1, run: 0, cost: 0, from: null }]], done = new Set<string>();
  // costs are kept in quarters, a bucket each
  for (let at = 0; at < open.length; at++) {
    for (const step of open[at] ?? []) {
      if (net.has(step.k)) {
        const out: string[] = [];
        for (let c: Step | null = step; c; c = c.from) out.push(c.k);
        return out;
      }
      const id = `${step.k}|${step.dir}|${step.run}`;
      if (done.has(id)) continue;
      done.add(id);
      sides(step.k).forEach((n, dir) => {
        if (!walked(yard, s, n) || (step.dir >= 0 && dir === (step.dir + 2) % 4)) return;
        const run = dir === step.dir ? Math.min(step.run + 1, STRAIGHT + 1) : 1;
        const [x, y] = spot(n);
        const beside = !net.has(n) && sides(n).some((m) => net.has(m) && m !== step.k);
        const cost = step.cost + 1 + (hash(yard.seed, x, y) % 100) / 110 + (dir !== step.dir ? 0.25 : 0) + (run > STRAIGHT ? 2.5 : 0) + (beside ? 0.75 : 0) + (s.court.has(n) ? 1 : 0);
        (open[Math.max(at + 1, Math.round(cost * 4))] ??= []).push({ k: n, dir, run, cost, from: step });
      });
    }
  }
  return null;
}

/**
 * The paths: the heart, two ways out of it, and from each workshop's front the way to what is there, in the order the
 * workshops came; two wide where many ways meet. `name` left empty: the caller's path tile.
 */
export function yardPaths(yard: Yard, grown: readonly Placed[]): Placed[] {
  const s = survey(yard, grown);
  const net = new Set(s.heart), used = new Map<string, number>();
  const join = (from: string) => {
    for (const k of way(yard, s, from, net) ?? []) net.add(k), used.set(k, (used.get(k) ?? 0) + 1);
  };
  for (const block of s.blocks) if (walked(yard, s, doorOf(block))) join(doorOf(block));
  // the kept ways (the free pieces) hang on the others
  for (const [k, l] of s.all) if (l === "path" && !net.has(k)) join(k);
  // out of the yard, toward the camera and away from it: just past what stands
  const built = [...s.parts, ...s.workers, "0,0"].map(spot);
  const xs = built.map((c) => c[0]), ys = built.map((c) => c[1]);
  const lean = hash(yard.seed, 3, 3) % 5 - 2;
  for (const [x, y] of [[lean, Math.min(...ys) - 2], [-lean, Math.max(...ys) + 2], [Math.min(...xs) - 2, lean], [Math.max(...xs) + 2, -lean]]) {
    if (walked(yard, s, key(x, y))) join(key(x, y));
  }
  const wide: string[] = [];
  for (const [k, n] of used) {
    if (n < BUSY) continue;
    const [x, y] = spot(k), more = key(x + 1, y);
    if (!net.has(more) && walked(yard, s, more)) wide.push(more);
  }
  return [...net, ...wide].filter((k) => !s.all.has(k) || s.all.get(k) === "0").map((k) => ({ x: spot(k)[0], y: spot(k)[1], name: "", turn: 0 }));
}

/** Patches of two to four court cells with their trees between the workshops, beside them and the paths (drawn, not kept). */
export function yardGroves(yard: Yard, grown: readonly Placed[], paths: readonly Placed[], seed: number): Spot[] {
  const s = survey(yard, grown);
  const taken = new Set([...s.all.keys(), ...paths.map((t) => key(t.x, t.y)), "0,0"]);
  const green = new Set(s.court), out: Spot[] = [];
  const free = new Map<string, [number, number]>();
  for (const k of s.parts) {
    const [x, y] = spot(k);
    for (const [dx, dy] of ROUND) {
      const n = key(x + dx, y + dy);
      if (!taken.has(n) && !s.before.has(n) && !yard.isBlocked(x + dx, y + dy)) free.set(n, [x + dx, y + dy]);
    }
  }
  // and the cells beside those, so that a patch may spread
  for (const [, [x, y]] of [...free]) {
    for (const [dx, dy] of SIDES) {
      const n = key(x + dx, y + dy);
      if (!taken.has(n) && !s.before.has(n) && !yard.isBlocked(x + dx, y + dy)) free.set(n, [x + dx, y + dy]);
    }
  }
  const order = [...free].sort(([, a], [, b]) => hash(seed, a[0], a[1]) - hash(seed, b[0], b[1]));
  for (const [k, [x, y]] of order) {
    if (green.has(k) || hash(seed, y, x) % 3 === 0) continue;
    // a patch of its own, grown from here
    const group = [k], size = 2 + (hash(seed, x + 7, y) % 3);
    for (const c of group) {
      for (const n of sides(c)) if (group.length < size && free.has(n) && !green.has(n) && !group.includes(n)) group.push(n);
    }
    if (group.length < 2 || group.some((c) => sides(c).some((n) => green.has(n)))) continue;
    for (const c of group) green.add(c), out.push({ x: spot(c)[0], y: spot(c)[1] });
  }
  return out;
}

/**
 * The open ground the yard closes in: what no way out reaches between the workshops and the paths, and the notches
 * with three sides taken (so the outline does not spread). `drawn`: the paths and trees laid already. Drawn, not kept.
 */
export function yardFill(yard: Yard, grown: readonly Placed[], drawn: readonly Spot[]): Spot[] {
  const taken = new Set([...grown.filter((t) => yard.layerOf(t) !== "0"), ...drawn].map((t) => key(t.x, t.y))).add("0,0");
  const built = [...taken].map(spot);
  const xs = built.map((c) => c[0]), ys = built.map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const inside = (k: string) => {
    const [x, y] = spot(k);
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
  };
  const outside = [key(x0, y0)], seen = new Set(outside);
  for (const c of outside) for (const n of sides(c)) if (inside(n) && !seen.has(n) && !taken.has(n)) seen.add(n), outside.push(n);
  const out: Spot[] = [];
  const add = (x: number, y: number) => (taken.add(key(x, y)), out.push({ x, y }));
  for (let more = true; more;) {
    more = false;
    for (let x = x0 + 1; x < x1; x++) {
      for (let y = y0 + 1; y < y1; y++) {
        const k = key(x, y);
        if (taken.has(k) || yard.isBlocked(x, y)) continue;
        if (!seen.has(k) || sides(k).filter((n) => taken.has(n)).length >= 3) add(x, y), more = true;
      }
    }
  }
  return out;
}

/** The piece of fence on the cell `k` outside `inner`; null: no piece has that shape. */
export function fencePiece(inner: ReadonlySet<string>, k: string): { name: string; turn: number } | null {
  const [x, y] = spot(k);
  const at = SIDES.flatMap(([dx, dy], i) => inner.has(key(x + dx, y + dy)) ? [i] : []);
  const corners = [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([dx, dy], i) => inner.has(key(x + dx, y + dy)) ? [i] : []);
  const touches = (corner: number, side: number) => corner === side || (corner + 1) % 4 === side;
  if (at.length === 1) return corners.every((c) => touches(c, at[0])) ? { name: "FenceWall", turn: at[0] } : null;
  if (at.length === 2) {
    const d = [0, 1, 2, 3].find((d) => at.includes(d) && at.includes((d + 1) % 4));
    return d !== undefined && !corners.includes((d + 2) % 4) ? { name: "FenceCornerInner", turn: d } : null;
  }
  return !at.length && corners.length === 1 ? { name: "FenceCorner", turn: (corners[0] + 2) % 4 } : null;
}

/**
 * The fence round a free yard (a graph with the tiles FenceWall, FenceCorner, FenceCornerInner and FenceGate): a ring just
 * outside what stands, found again after each order. `drawn`: the trees and the open ground; `paths`: the ways, which go
 * through it by gates, as does a side along a road. `ground`: the cells taken in so that the ring has no notch.
 */
export function yardFence(yard: Yard, grown: readonly Placed[], drawn: readonly Spot[], paths: readonly Spot[], road: (x: number, y: number) => boolean): { ground: Spot[]; fence: Placed[] } {
  const built = new Set([...grown.filter((t) => yard.layerOf(t) !== "0"), ...drawn].map((t) => key(t.x, t.y))).add("0,0");
  const ways = new Set(paths.map((t) => key(t.x, t.y)));
  const inner = new Set([...built, ...ways]);
  // a way that sticks out is not part of the yard: the fence crosses it
  for (let more = true; more;) {
    more = false;
    for (const k of ways) if (!built.has(k) && inner.has(k) && sides(k).filter((n) => inner.has(n)).length <= 1) inner.delete(k), more = true;
  }
  const add = (k: string) => !inner.has(k) && !yard.isBlocked(...spot(k)) && !!inner.add(k);
  const around = (set: ReadonlySet<string>) => new Set([...set].flatMap((k) => {
    const [x, y] = spot(k);
    return ROUND.map(([dx, dy]) => key(x + dx, y + dy));
  }).filter((k) => !set.has(k)));
  // gaps and notches up to two cells wide are taken in: no fences back to back
  const wide = new Set([...inner, ...around(inner)]), edge = around(wide);
  for (const k of wide) if (!inner.has(k) && !ROUND.some(([dx, dy]) => edge.has(key(spot(k)[0] + dx, spot(k)[1] + dy)))) add(k);
  /** The piece of fence of a cell of the ring; null: no piece has that shape. */
  const piece = (k: string) => fencePiece(inner, k);
  for (let more = true; more;) {
    more = false;
    for (const k of around(inner)) if (!piece(k) && add(k)) more = true;
  }
  const ring = [...around(inner)].flatMap((k) => {
    const p = !yard.isBlocked(...spot(k)) && piece(k);
    return p ? [{ k, x: spot(k)[0], y: spot(k)[1], ...p }] : [];
  });
  // gates: on each side the farthest way out, and where a road runs along
  const gates = new Set<string>();
  const walls = ring.filter((t) => t.name === "FenceWall");
  SIDES.forEach((_, out) => {
    const [dx, dy] = SIDES[out];
    const side = walls.filter((t) => (t.turn + 2) % 4 === out).sort((a, b) => b.x * dx + b.y * dy - a.x * dx - a.y * dy || Math.abs(a.x) + Math.abs(a.y) - Math.abs(b.x) - Math.abs(b.y));
    const way = side.find((t) => ways.has(t.k)), by = side.find((t) => road(t.x + dx, t.y + dy));
    for (const t of [way, by]) if (t) gates.add(t.k);
  });
  if (!gates.size && walls[0]) gates.add(walls[0].k);
  return {
    ground: [...inner].filter((k) => !built.has(k) && !ways.has(k)).map((k) => ({ x: spot(k)[0], y: spot(k)[1] })),
    fence: ring.map(({ k, x, y, name, turn }) => ({ x, y, name: gates.has(k) ? "FenceGate" : name, turn })),
  };
}
