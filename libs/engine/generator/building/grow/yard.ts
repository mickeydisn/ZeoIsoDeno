/**
 * A yard laid out in slots (grow.ts), for a graph with a path tile and `blockGap`. Nothing here is drawn by the
 * solver: where things may grow is a plan round the start tile, drawn from the building's seed, so it holds from the
 * first order on.
 *
 *   alley      two cells wide, through the whole yard, open on both ends, never built on; by the seed it takes one
 *              jog of a cell, or widens into a small square round the well
 *   slots      rows of places for one block each on both sides of the alley, `blockGap` or one more free cells apart,
 *              every row and side shifted by itself; a slot is 3x2 or 2x3, a block starts 2x2 in its near corner (its
 *              signed corner) and grows inside it
 *   side path  the row in front of each row of slots (toward the camera), from the alley to the last block
 *   courts     what is left between the slots and the paths: the grown yard, the workers, groups of trees
 *
 * What was grown stays where it is. A yard grown on the first, regular plan does not fit the seed's one and keeps
 * growing on the regular one (`planOf`). Pure.
 */
import type { Placed, Spot } from "./blocks.ts";

/** The two columns of the alley, before any jog. */
const ALLEY = [1, 2];
/** The first row of slots behind the start. */
const SOUTH = 2;
/** Cells in one group of court at most. */
const GROUP = 4;
/** Cells just in front of a signed corner, from it: nothing tall there when there is another place. */
const BEFORE: readonly [number, number][] = [[-1, 0], [-2, 0], [0, -1], [0, -2], [-1, -1], [-2, -1], [-1, -2], [-2, -2]];
const SIDES: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export interface YardGround {
  /** Free cells between two blocks (2 or more). */
  gap: number;
  isBlocked: (x: number, y: number) => boolean;
  reach: number;
  /** The layer of a grown tile. */
  layerOf: (t: Placed) => string;
  /** The layers of the blocks. */
  parts: ReadonlySet<string>;
}

interface Slot extends Spot {
  w: number;
  h: number;
}

interface Layout {
  slots: Slot[];
  /** The columns of the alley in row y. */
  alley: (y: number) => number[];
  /** A row kept for a side path on this side of the alley. */
  side: (x: number, y: number) => boolean;
}

export interface YardPlan extends YardGround, Layout {}

const key = (x: number, y: number) => `${x},${y}`;
const spot = (k: string): [number, number] => k.split(",").map(Number) as [number, number];
const sides = (k: string): string[] => {
  const [x, y] = spot(k);
  return SIDES.map(([dx, dy]) => key(x + dx, y + dy));
};
const mod = (n: number, m: number) => ((n % m) + m) % m;
const hash = (seed: number, x: number, y: number) => (Math.imul(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ seed, 2654435761) >>> 8) % 997;

/** The first plan, all regular: what a yard saved on it keeps growing on. */
function regular(gap: number, reach: number): Layout {
  const pitch = 3 + gap, slots: Slot[] = [];
  for (let j = -8; j < 8; j++) {
    for (let k = 0; k < 8; k++) for (const x of [4 + k * pitch, -3 - k * pitch]) slots.push({ x, y: SOUTH + j * pitch, w: 3, h: 3 });
  }
  return { slots: slots.filter((s) => inReach(s, reach)), alley: () => ALLEY, side: (_, y) => mod(y - SOUTH, pitch) === pitch - 1 };
}

const inReach = ({ x, y, w, h }: Slot, reach: number) => x >= -reach && y - 1 >= -reach && x + w < reach && y + h < reach;

/** The plan of a seed: every row and side of the alley laid out by itself. */
function drawn(gap: number, reach: number, seed: number): Layout {
  const draw = (n: number, a: number, b: number) => hash(seed, a, b) % n;
  const slots: Slot[] = [];
  const rows = [new Set<number>(), new Set<number>()];
  const off = draw(3, 1, 0);
  for (const side of [0, 1]) {
    // the two sides do not start on the same row
    const first = SOUTH + (side ? (off + 1 + draw(2, 2, 0)) % 3 : off);
    for (const dir of [1, -1]) {
      let edge = first, last = -1;
      for (let j = dir > 0 ? 0 : 1; j < 10; j++) {
        const row = dir * j * 2 + side;
        // wide (3x2) or tall (2x3), one after the other along the row
        const shapes = Array.from({ length: 8 }, (_, k) => draw(2, row * 31 + 5, k + 3) ? { w: 3, h: 2 } : { w: 2, h: 3 });
        const h = Math.max(...shapes.slice(0, 3).map((c) => c.h));
        const y = dir > 0 ? edge : edge - h - gap - draw(2, row, 40);
        let shift = draw(3, row, 50);
        if (shift === last) shift = (shift + 1) % 3;
        last = shift;
        // from the alley outward
        let x = side ? -shift : 4 + shift;
        shapes.forEach(({ w, h: own }, k) => {
          const slot = { x: side ? x - w : x, y, w, h: Math.min(own, h) };
          if (inReach(slot, reach)) slots.push(slot), rows[side].add(y - 1);
          const space = w + gap + draw(2, row, 60 + k);
          x += side ? -space : space;
        });
        edge = dir > 0 ? y + h + gap + draw(2, row, 41) : y;
      }
    }
  }
  // the alley: one jog of a cell some rows away, or a small square round the well
  const jog = draw(2, 7, 7) ? { by: draw(2, 8, 8) ? 1 : -1, toward: draw(2, 9, 9) ? 1 : -1, at: 4 + draw(4, 10, 10) } : null;
  const alley = (y: number) => {
    if (!jog) return Math.abs(y) <= 1 ? [0, 1, 2, 3] : ALLEY;
    const far = y * jog.toward - jog.at;
    const moved = ALLEY.map((x) => x + jog.by);
    return far < 0 ? ALLEY : far > 0 ? moved : [...new Set([...ALLEY, ...moved])];
  };
  return { slots, alley, side: (x, y) => rows[x > ALLEY[0] ? 0 : 1].has(y) };
}

const inSlot = (s: Slot, x: number, y: number) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h;

/** The seed's plan, or the regular one for a yard that grew on it (something stands where the seed's plan keeps free). */
export function planOf(ground: YardGround, seed: number, grown: readonly Placed[]): YardPlan {
  const plan = { ...ground, ...drawn(ground.gap, ground.reach, seed) };
  const s = survey(plan, grown);
  const fits = s.blocks.every(({ cells }) => {
    const spots = cells.map(spot);
    const x = Math.min(...spots.map((c) => c[0])), y = Math.min(...spots.map((c) => c[1]));
    const home = plan.slots.find((p) => p.x === x && p.y === y);
    return !!home && spots.every(([a, b]) => inSlot(home, a, b));
  }) && [...s.court, ...s.workers].every((k) => isCourt(plan, ...spot(k)));
  return fits ? plan : { ...ground, ...regular(ground.gap, ground.reach) };
}

/** Where (x, y) lies in the plan. */
function planAt(plan: YardPlan, x: number, y: number) {
  return {
    alley: plan.alley(y).includes(x),
    slot: plan.slots.some((s) => inSlot(s, x, y)),
    /** The row in front of a row of slots. */
    side: plan.side(x, y),
    /** The column just before a slot: the cross path, and what faces the signed corner. */
    cross: plan.slots.some((s) => x === s.x - 1 && y >= s.y && y < s.y + s.h),
  };
}

/** The grown tiles by what matters here. */
function survey(plan: YardPlan, grown: readonly Placed[]) {
  const all = new Map(grown.map((t) => [key(t.x, t.y), plan.layerOf(t)]));
  const of = (is: (l: string) => boolean) => new Set([...all].filter(([, l]) => is(l)).map(([k]) => k));
  const parts = of((l) => plan.parts.has(l));
  // the blocks: tiles of one part side by side, each with its signed corner (the nearest to the camera)
  const blocks: { layer: string; cells: string[]; front: [number, number] }[] = [];
  const seen = new Set<string>();
  for (const start of parts) {
    if (seen.has(start)) continue;
    const layer = all.get(start)!, cells = [start];
    seen.add(start);
    for (const c of cells) for (const n of sides(c)) if (all.get(n) === layer && !seen.has(n)) seen.add(n), cells.push(n);
    const front = cells.map(spot).sort((a, b) => a[0] + a[1] - b[0] - b[1] || a[0] - b[0])[0];
    blocks.push({ layer, cells, front });
  }
  const before = new Set(blocks.flatMap(({ front: [x, y] }) => BEFORE.map(([dx, dy]) => key(x + dx, y + dy))));
  return { all, parts, blocks, before, court: of((l) => l === "FP"), workers: of((l) => l === "worker") };
}

type Survey = ReturnType<typeof survey>;

/** May a block of `target` take (x, y)? `block`: the block it extends (null: a new one, at a slot's corner). */
export function yardFree(plan: YardPlan, grown: readonly Placed[], x: number, y: number, block: ReadonlySet<string> | null): boolean {
  if (plan.isBlocked(x, y) || planAt(plan, x, y).alley || (x === 0 && y === 0) || grown.some((t) => t.x === x && t.y === y)) return false;
  const s = survey(plan, grown);
  // the free cells between two blocks, on every side and across a corner
  for (const k of s.parts) {
    const [a, b] = spot(k);
    if (!block?.has(k) && Math.max(Math.abs(a - x), Math.abs(b - y)) <= plan.gap) return false;
  }
  if (!block) return true;
  // a block of a slot stays in it (one grown before any plan keeps only its distances)
  const xs = [...block].map((k) => spot(k)[0]), ys = [...block].map((k) => spot(k)[1]);
  const home = plan.slots.find((p) => p.x === Math.min(...xs) && p.y === Math.min(...ys));
  return !home || inSlot(home, x, y);
}

/**
 * The corners to try for a new block, best first: near the start, its front free to walk to. A yard or a worker grown
 * before this plan may hold a slot: `yardFree` then refuses it.
 */
export function yardSlots(plan: YardPlan, grown: readonly Placed[], random: () => number): [number, number][] {
  const s = survey(plan, grown);
  const taken = new Set([...s.parts, ...s.workers]);
  return plan.slots
    .filter(({ x, y }) => yardFree(plan, grown, x, y, null) && !plan.isBlocked(x, y - 1) && !taken.has(key(x, y - 1)))
    .map(({ x, y, w }) => ({ x, y, v: -Math.hypot(x + w / 2 - 1.5, y + 0.5) + random() * 2.5 }))
    .sort((a, b) => b.v - a.v)
    .map((p) => [p.x, p.y]);
}

/** A court cell: between the slots and the paths. */
function isCourt(plan: YardPlan, x: number, y: number) {
  const p = planAt(plan, x, y);
  return !plan.isBlocked(x, y) && !p.alley && !p.slot && !p.side && (x !== 0 || y !== 0);
}

/** The court cells beside a workshop or a path, that nothing was grown on: the yard does not stray from them. */
function courtCells(plan: YardPlan, s: Survey, paths: readonly Placed[]): [number, number][] {
  const lived = [...s.parts, ...paths.map((t) => key(t.x, t.y))].map(spot);
  const near = (x: number, y: number) => lived.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= 1);
  const out = new Map<string, [number, number]>();
  for (const k of [...s.all.keys(), "0,0"]) {
    const [x, y] = spot(k);
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = -3; dy <= 3; dy++) {
        const n = key(x + dx, y + dy);
        if (!s.all.has(n) && isCourt(plan, x + dx, y + dy) && near(x + dx, y + dy)) out.set(n, [x + dx, y + dy]);
      }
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
const away = (s: Survey, x: number, y: number) =>
  Math.min(...(s.parts.size ? [...s.parts] : ["0,0"]).map((k) => Math.max(Math.abs(spot(k)[0] - x), Math.abs(spot(k)[1] - y))));

/** The court cells one unit of yard adds: `n` of them in one group of four at most. */
export function yardCourt(plan: YardPlan, grown: readonly Placed[], n: number, random: () => number): Spot[] {
  const s = survey(plan, grown), added: Spot[] = [], court = new Set(s.court);
  const paths = yardPaths(plan, grown);
  for (let i = 0; i < n; i++) {
    const last = added.at(-1);
    const best = courtCells(plan, s, paths)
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

/** The place of one worker: a court cell beside a workshop or a path, not on the cross path nor before a sign. */
export function yardWorker(plan: YardPlan, grown: readonly Placed[], random: () => number): Spot | null {
  const s = survey(plan, grown);
  const laid = yardPaths(plan, grown);
  const paths = new Set(laid.map((t) => key(t.x, t.y)));
  const best = courtCells(plan, s, laid)
    .filter(([x, y]) => !planAt(plan, x, y).cross && [...s.all.keys()].some((k) => Math.max(Math.abs(spot(k)[0] - x), Math.abs(spot(k)[1] - y)) <= 2))
    .map(([x, y]) => {
      const k = key(x, y);
      const byPath = sides(k).some((c) => paths.has(c));
      const crowd = sides(k).filter((c) => s.workers.has(c)).length;
      return { x, y, v: -2 * Math.min(away(s, x, y), 4) + (byPath ? 2 : 0) - 1.5 * crowd - (s.before.has(k) ? 6 : 0) - 0.15 * Math.hypot(x, y) + random() * 1.5 };
    })
    .sort((a, b) => b.v - a.v)[0];
  return best ? { x: best.x, y: best.y } : null;
}

/**
 * The paths: the alley over all the yard, the side path of each block, the cross path between two blocks of a row,
 * and a way round whatever cuts one of them. `name` left empty: the caller's path tile.
 */
export function yardPaths(plan: YardPlan, grown: readonly Placed[]): Placed[] {
  const s = survey(plan, grown);
  const ys = [0, ...[...s.all].filter(([, l]) => l !== "0").map(([k]) => spot(k)[1])];
  const lo = Math.max(Math.min(...ys) - 2, -plan.reach), hi = Math.min(Math.max(...ys) + 2, plan.reach);
  const open = (k: string) => {
    const [x, y] = spot(k);
    return !plan.isBlocked(x, y) && !s.parts.has(k) && !s.workers.has(k) && k !== "0,0";
  };
  const wanted: string[] = [];
  const want = (x: number, y: number) => open(key(x, y)) && !wanted.includes(key(x, y)) && wanted.push(key(x, y));
  for (let y = lo; y <= hi; y++) for (const x of plan.alley(y)) want(x, y);
  const fronts = s.blocks.map(({ cells, front: [x, y] }) => ({ x, y, h: Math.max(...cells.map((c) => spot(c)[1])) - y + 1, east: x > ALLEY[1] }));
  for (const b of fronts) {
    // the side path: from the alley to this workshop, no further
    const alley = plan.alley(b.y - 1);
    const from = b.east ? Math.max(...alley) : b.x, to = b.east ? b.x + 1 : Math.min(...alley);
    for (let x = from; x <= to; x++) want(x, b.y - 1);
    // between two neighbours of a row
    const before = fronts.filter((o) => o.y === b.y && o.east === b.east && o.x < b.x && b.x - o.x <= 6);
    if (before.length) for (let dy = -1; dy < Math.min(b.h, ...before.map((o) => o.h)); dy++) want(b.x - 1, b.y + dy);
  }
  // one network: what is cut off from the rest is reached the shortest way round
  const net = new Set<string>();
  const spread = (from: string) => {
    const run = [from], all = new Set(wanted);
    net.add(from);
    for (const c of run) for (const n of sides(c)) if (!net.has(n) && (all.has(n) || s.court.has(n))) net.add(n), run.push(n);
  };
  const path = new Set(wanted);
  if (wanted.length) spread(wanted[0]);
  for (const target of wanted) {
    if (net.has(target)) continue;
    const from = new Map<string, string | null>([[target, null]]);
    let met: string | null = null;
    for (const c of from.keys()) {
      if (net.has(c)) {
        met = c;
        break;
      }
      for (const n of sides(c)) if (!from.has(n) && open(n)) from.set(n, c);
    }
    if (!met) continue;
    for (let c: string | null = met; c; c = from.get(c)!) {
      path.add(c);
      if (!wanted.includes(c)) wanted.push(c);
    }
    spread(met);
  }
  return [...path].filter((k) => !s.all.has(k) || s.all.get(k) === "0").map((k) => ({ x: spot(k)[0], y: spot(k)[1], name: "", turn: 0 }));
}

/** Groups of two or three court cells with their trees between the workshops, beside the paths (drawn, not kept). */
export function yardGroves(plan: YardPlan, grown: readonly Placed[], paths: readonly Placed[], seed: number): Spot[] {
  const s = survey(plan, grown);
  const taken = new Set([...s.all.keys(), ...paths.map((t) => key(t.x, t.y)), "0,0"]);
  const green = new Set(s.court), out: Spot[] = [];
  const lived = new Set([...s.parts, ...paths.map((t) => key(t.x, t.y))]);
  const touches = (x: number, y: number) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => lived.has(key(x + i, y + j))));
  const free = new Map<string, [number, number]>();
  for (const k of s.parts) {
    const [x, y] = spot(k);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const n = key(x + dx, y + dy);
        if (!taken.has(n) && !s.before.has(n) && touches(x + dx, y + dy) && !plan.isBlocked(x + dx, y + dy) && !planAt(plan, x + dx, y + dy).alley) free.set(n, [x + dx, y + dy]);
      }
    }
  }
  const order = [...free].sort(([, a], [, b]) => hash(seed, a[0], a[1]) - hash(seed, b[0], b[1]));
  for (const [k, [x, y]] of order) {
    if (green.has(k) || hash(seed, y, x) % 4 === 0) continue;
    // a group of its own, grown from here
    const group = [k], size = 2 + (hash(seed, x + 7, y) % 2);
    for (const c of group) {
      for (const n of sides(c)) if (group.length < size && free.has(n) && !green.has(n) && !group.includes(n)) group.push(n);
    }
    if (group.length < 2 || group.some((c) => sides(c).some((n) => green.has(n)))) continue;
    for (const c of group) green.add(c), out.push({ x: spot(c)[0], y: spot(c)[1] });
  }
  return out;
}
