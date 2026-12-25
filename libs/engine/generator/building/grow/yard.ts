/**
 * A yard laid out in slots (grow.ts), for a graph with a path tile and `blockGap`. Nothing here is drawn by the
 * solver: what may grow where is a fixed plan round the start tile, so it holds from the first order on.
 *
 *   alley      two cells wide (x = 1, 2), through the whole yard, open on both ends: never built on
 *   slots      3 x 3 places for one block each, `blockGap` free cells between two of them; a block starts as 2x2 in the
 *              slot's near corner (its signed corner) and grows inside it
 *   side path  the row in front of each row of slots (toward the camera), from the alley to the last block
 *   courts     what is left between the slots and the paths: the grown yard, the workers, groups of trees
 *
 * What was grown stays where it is, also what was grown before this plan. Pure.
 */
import type { Placed, Spot } from "./blocks.ts";

/** A block at most: 3x2 or 2x3 tiles. */
const SLOT = 3;
/** The two columns of the alley. */
const ALLEY = [1, 2];
/** The first slot of each side of the alley, and of each side of the start row. */
const EAST = 4, WEST = -3, SOUTH = 2;
/** Cells in one group of court at most. */
const GROUP = 4;
/** Cells just in front of a signed corner, from it: nothing tall there when there is another place. */
const BEFORE: readonly [number, number][] = [[-1, 0], [-2, 0], [0, -1], [0, -2], [-1, -1], [-2, -1], [-1, -2], [-2, -2]];
const SIDES: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export interface YardPlan {
  /** Free cells between two blocks (2 or more). */
  gap: number;
  isBlocked: (x: number, y: number) => boolean;
  reach: number;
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
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Where (x, y) lies in the plan. */
function planAt(plan: YardPlan, x: number, y: number) {
  const pitch = SLOT + plan.gap;
  /** Column in its slot (0..2), or the gap column after it. */
  const col = x >= EAST ? mod(x - EAST, pitch) : x <= WEST + SLOT - 1 ? mod(x - WEST, pitch) : null;
  const row = mod(y - SOUTH, pitch);
  return {
    alley: ALLEY.includes(x),
    slot: col !== null && col < SLOT && row < SLOT,
    /** The row in front of a row of slots. */
    side: row === pitch - 1,
    /** The column just before a slot: the cross path, and what faces the signed corner. */
    cross: mod(x - (x >= EAST ? EAST : WEST), pitch) === pitch - 1 && x !== WEST + SLOT,
  };
}

/** The near corner of every slot in reach, nearest the start first. */
function slots(plan: YardPlan): Spot[] {
  const pitch = SLOT + plan.gap, out: Spot[] = [], far = plan.reach - 1;
  for (let y = SOUTH - pitch * 8; y <= far; y += pitch) {
    for (let k = 0; k < 8; k++) {
      for (const x of [EAST + k * pitch, WEST - k * pitch]) if (Math.abs(x) <= plan.reach && x <= far && Math.abs(y) <= plan.reach) out.push({ x, y });
    }
  }
  return out;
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
  // a block of a slot stays in it (one grown before this plan keeps only its distances)
  const xs = [...block].map((k) => spot(k)[0]), ys = [...block].map((k) => spot(k)[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const home = slots(plan).some((p) => p.x === x0 && p.y === y0);
  return !home || (x >= x0 && x < x0 + SLOT && y >= y0 && y < y0 + SLOT && !planAt(plan, x, y).side);
}

/**
 * The corners to try for a new block, best first: near the start, its front free to walk to. A yard or a worker grown
 * before this plan may hold a slot: `yardFree` then refuses it.
 */
export function yardSlots(plan: YardPlan, grown: readonly Placed[], random: () => number): [number, number][] {
  const s = survey(plan, grown);
  const taken = new Set([...s.parts, ...s.workers]);
  return slots(plan)
    .filter(({ x, y }) => yardFree(plan, grown, x, y, null) && !plan.isBlocked(x, y - 1) && !taken.has(key(x, y - 1)))
    .map(({ x, y }) => ({ x, y, v: -Math.hypot(x + 0.5 - 1.5, y + 0.5) + random() * 2.5 }))
    .sort((a, b) => b.v - a.v)
    .map((p) => [p.x, p.y]);
}

/** A court cell: between the slots and the paths. */
function isCourt(plan: YardPlan, x: number, y: number) {
  const p = planAt(plan, x, y);
  return !plan.isBlocked(x, y) && !p.alley && !p.slot && !p.side && (x !== 0 || y !== 0);
}

/** The court cells near what stands, that nothing was grown on. */
function courtCells(plan: YardPlan, s: Survey): [number, number][] {
  const out = new Map<string, [number, number]>();
  for (const k of [...s.all.keys(), "0,0"]) {
    const [x, y] = spot(k);
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = -3; dy <= 3; dy++) {
        const n = key(x + dx, y + dy);
        if (!s.all.has(n) && isCourt(plan, x + dx, y + dy)) out.set(n, [x + dx, y + dy]);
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
  for (let i = 0; i < n; i++) {
    const last = added.at(-1);
    const best = courtCells(plan, s)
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
  const paths = new Set(yardPaths(plan, grown).map((t) => key(t.x, t.y)));
  const best = courtCells(plan, s)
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
  const pitch = SLOT + plan.gap;
  const ys = [0, ...[...s.all].filter(([, l]) => l !== "0").map(([k]) => spot(k)[1])];
  const lo = Math.max(Math.min(...ys) - 2, -plan.reach), hi = Math.min(Math.max(...ys) + 2, plan.reach);
  const open = (k: string) => {
    const [x, y] = spot(k);
    return !plan.isBlocked(x, y) && !s.parts.has(k) && !s.workers.has(k) && k !== "0,0";
  };
  const wanted: string[] = [];
  const want = (x: number, y: number) => open(key(x, y)) && wanted.push(key(x, y));
  for (let y = lo; y <= hi; y++) for (const x of ALLEY) want(x, y);
  const rows = new Map<number, number[]>();
  for (const { front: [x, y] } of s.blocks) rows.set(y, [...rows.get(y) ?? [], x]);
  for (const [y, xs] of rows) {
    const west = Math.min(...xs, ALLEY[0] + 1), east = Math.max(...xs, ALLEY[1] - 1);
    for (let x = west < ALLEY[0] ? west - 1 : ALLEY[0]; x <= (east > ALLEY[1] ? east + SLOT : ALLEY[1]); x++) want(x, y - 1);
    // between two blocks of one row
    for (const x of xs) {
      const c = x > ALLEY[1] ? x - 1 : x + SLOT + 1;
      if (xs.includes(x > ALLEY[1] ? x - pitch : x + pitch)) for (let dy = -1; dy < SLOT; dy++) want(c, y + dy);
    }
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
  const free = new Map<string, [number, number]>();
  // between the workshops and just round them, not strung out on the rim
  const xs = [...s.parts].map((k) => spot(k)[0]), ys = [...s.parts].map((k) => spot(k)[1]);
  const within = (x: number, y: number) => x >= Math.min(...xs) - 2 && x <= Math.max(...xs) + 2 && y >= Math.min(...ys) - 2 && y <= Math.max(...ys) + 2;
  for (const k of s.parts) {
    const [x, y] = spot(k);
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = -3; dy <= 3; dy++) {
        const n = key(x + dx, y + dy), p = planAt(plan, x + dx, y + dy);
        if (within(x + dx, y + dy) && !taken.has(n) && !s.before.has(n) && !plan.isBlocked(x + dx, y + dy) && !p.alley && !p.side) free.set(n, [x + dx, y + dy]);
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

const hash = (seed: number, x: number, y: number) => (Math.imul(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ seed, 2654435761) >>> 8) % 997;
