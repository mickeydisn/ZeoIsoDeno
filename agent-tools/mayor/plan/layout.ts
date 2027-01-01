/**
 * Places the blocks of a city in quarters, and the quarters on the land, so that what trades stands near.
 * Imported by page.ts (no command of its own). The plots are the mayor's (ground.ts); two ways: `mayor` (as he fills them), `plan` (annealing).
 * Cost: for each block and each thing it takes, pieces a minute x tiles to the nearest block that makes it.
 * The town grows without holes: a quarter of an age stands no farther from the camp than the town of that age reaches.
 */
import type { Rules } from "../../../libs/engine/game/types.ts";
import type { Plot } from "./ground.ts";
import type { Unit } from "./need.ts";

/** Tiles between two blocks of one quarter. */
const INSIDE = 5;
/** Moves tried by the annealing. */
const MOVES = 400_000;
/** Plots the town of an age may choose from, for each quarter it has by then. */
const ROOM = 1.25;

export interface Quarter {
  sort: string;
  /** Its plot. */
  cell: number;
  units: number[];
}

export type Way = "mayor" | "plan";

/** Fills quarters one after another as the blocks come, wherever they stand: the quarters a city needs. */
export function quartersOf(rules: Rules, units: Unit[]): Quarter[] {
  const grows = new Map(rules.builds.filter((b) => b.grows).map((b) => [b.id, b.grows!]));
  const quarters: Quarter[] = [];
  const order = units.map((_, i) => i).sort((a, b) => units[a].age - units[b].age);
  for (const u of order) {
    let q = quarters.find((q) => fits(grows, units, q, u));
    if (!q) quarters.push(q = { sort: units[u].sort, cell: -1, units: [] });
    q.units.push(u);
  }
  return quarters;
}

type Grows = Map<string, NonNullable<Rules["builds"][number]["grows"]>>;

// as full as in played towns (about 105 blocks in 46 quarters, round 17), not as the rules would let them be
const most = (grows: Grows, sort: string) => Math.max(2, Math.floor(grows.get(sort)!.max * 0.12));

function fits(grows: Grows, units: Unit[], q: Quarter, u: number, without = -1): boolean {
  const list = q.units.filter((x) => x !== without), trades = (grows.get(q.sort) as { levels?: { trades?: number }[] }).levels?.at(-1)?.trades ?? 4;
  return q.sort === units[u].sort && list.length < most(grows, q.sort) && new Set([...list.map((x) => units[x].def), units[u].def]).size <= trades;
}

/**
 * `start`: the quarters with the plot the mayor gave each. `spare`: plots left free. `walk`: tiles from plot to plot,
 * and from the camp (`home`); `born`: the age of each of `start`. `plan` moves quarters between plots and blocks between quarters; it keeps the streets.
 */
export function layout(rules: Rules, units: Unit[], start: Quarter[], plots: Plot[], walk: number[][], home: number[], born: number[], way: Way, seed = 7) {
  let rnd = seed;
  const random = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const grows: Grows = new Map(rules.builds.filter((b) => b.grows).map((b) => [b.id, b.grows!]));
  const quarters = start.map((q) => ({ ...q, units: [...q.units] })), of = new Array<number>(units.length).fill(-1);
  quarters.forEach((q, i) => q.units.forEach((u) => of[u] = i));
  const makers = new Map<string, number[]>(), users = new Map<string, { u: number; w: number }[]>();
  units.forEach((u, i) => {
    for (const m of u.makes) (makers.get(m) ?? makers.set(m, []).get(m)!).push(i);
    for (const t of u.takes) (users.get(t.item) ?? users.set(t.item, []).get(t.item)!).push({ u: i, w: t.w });
  });
  const items = [...users.keys()].filter((i) => makers.has(i));
  const tiles = (a: number, b: number) => a === b ? INSIDE : walk[quarters[a].cell][quarters[b].cell];
  const costOf = (item: string) => {
    let n = 0;
    const from = makers.get(item)!;
    for (const { u, w } of users.get(item)!) {
      if (of[u] < 0) continue;
      // half as the city ends, half as it stands when the block is first wanted: a late maker is no help until then
      let least = Infinity, then = Infinity;
      for (const m of from) {
        if (m === u || of[m] < 0) continue;
        const d = tiles(of[u], of[m]);
        least = Math.min(least, d);
        if (units[m].age <= units[u].age) then = Math.min(then, d);
      }
      if (least < Infinity) n += w * (then < Infinity ? (least + then) / 2 : least);
    }
    return n;
  };
  const touches = units.map((u) => [...new Set([...u.makes, ...u.takes.map((t) => t.item)])].filter((i) => users.has(i) && makers.has(i)));
  const total = items.reduce((n, i) => n + users.get(i)!.reduce((k, x) => k + x.w, 0), 0);
  /** A small pull to the camp, or a quarter with no link drifts to the edge. */
  const PULL = total / 2000;
  /** A quarter stands on a plot that has in reach all that its blocks dig or gather. */
  const holds = (list: number[], cell: number) => list.every((u) => !units[u].ground || plots[cell].items.has(units[u].ground!));
  // how far from the camp the town of each age reaches, and farther only for what is dug or gathered beyond it
  const near = [...home.slice(0, plots.length)].sort((a, b) => a - b);
  const radius = [0, 1, 2, 3, 4, 5, 6, 7].map((a) => near[Math.min(near.length - 1, Math.floor(born.filter((x) => x <= a).length * ROOM))]);
  const reach = units.map((u) => Math.max(radius[u.age], u.ground ? Math.min(...plots.flatMap((p, i) => p.items.has(u.ground!) ? [home[i]] : [])) : 0));
  /** The tiles a quarter stands beyond the town of its first block. */
  const over = (q: Quarter) => q.units.length ? Math.max(0, home[q.cell] - Math.min(...q.units.map((u) => reach[u]))) : 0;
  if (way === "plan") anneal();

  function anneal() {
    const cost = new Map(items.map((i) => [i, costOf(i)]));
    const value = (list: string[]) => list.reduce((n, i) => n + cost.get(i)!, 0);
    const moving = quarters.map((q, i) => q.units.length ? i : -1).filter((i) => i >= 0);
    // homes and reserves stay where the mayor put them; the spare plots are open
    const kept = new Set(quarters.filter((q) => !q.units.length).map((q) => q.cell));
    const open = plots.map((_, i) => i).filter((i) => !kept.has(i));
    const on = new Map(moving.map((i) => [quarters[i].cell, i]));
    const itemsOf = (qs: number[]) => [...new Set(qs.flatMap((q) => quarters[q].units.flatMap((u) => touches[u])))];
    const first = total * 12 / units.length, end = first / 200;
    /** What one tile beyond the town of its age costs: far more than any link saves. */
    const PUSH = total / 20;
    for (let step = 0; step < MOVES; step++) {
      const heat = first * (end / first) ** (step / MOVES), kind = random();
      const a = moving[Math.floor(random() * moving.length)], A = quarters[a];
      let changed: string[], undo: () => void, pulled = 0, was0 = 0, moved: Quarter[] = [];
      if (kind < 0.4) {
        // a quarter to a free plot, or two quarters change places
        const c = open[Math.floor(random() * open.length)], b = on.get(c) ?? -1, was = A.cell;
        if (c === was || !holds(A.units, c) || (b >= 0 && !holds(quarters[b].units, was))) continue;
        changed = itemsOf(b >= 0 ? [a, b] : [a]);
        moved = b >= 0 ? [A, quarters[b]] : [A];
        was0 = moved.reduce((n, q) => n + over(q), 0);
        pulled = PULL * (home[c] - home[was] + (b >= 0 ? home[was] - home[c] : 0));
        const swap = (from: number, to: number) => {
          A.cell = to;
          on.delete(from);
          if (b >= 0) quarters[b].cell = from, on.set(from, b);
          on.set(to, a);
        };
        swap(was, c);
        undo = () => {
          A.cell = was;
          on.delete(c), on.set(was, a);
          if (b >= 0) quarters[b].cell = c, on.set(c, b);
        };
      } else {
        // a block changes quarter, or two blocks change quarters
        const u = A.units[Math.floor(random() * A.units.length)], b = moving[Math.floor(random() * moving.length)], B = quarters[b];
        if (a === b || A.sort !== B.sort) continue;
        const v = kind < 0.6 ? -1 : B.units[Math.floor(random() * B.units.length)];
        if (!fits(grows, units, B, u, v) || !holds([u], B.cell) || (v >= 0 && (!fits(grows, units, A, v, u) || !holds([v], A.cell))) || (v < 0 && A.units.length === 1)) continue;
        const beforeA = [...A.units], beforeB = [...B.units];
        moved = [A, B];
        was0 = over(A) + over(B);
        changed = [...new Set([...touches[u], ...v >= 0 ? touches[v] : []])];
        A.units = A.units.filter((x) => x !== u), B.units = B.units.filter((x) => x !== v);
        B.units.push(u), of[u] = b;
        if (v >= 0) A.units.push(v), of[v] = a;
        undo = () => {
          A.units = beforeA, B.units = beforeB, of[u] = a;
          if (v >= 0) of[v] = b;
        };
      }
      const before = value(changed), after = changed.map((i) => [i, costOf(i)] as const);
      const delta = after.reduce((n, [, v]) => n + v, 0) - before + pulled + PUSH * (moved.reduce((n, q) => n + over(q), 0) - was0);
      if (delta <= 0 || random() < Math.exp(-delta / heat)) for (const [i, v] of after) cost.set(i, v);
      else undo();
    }
  }

  /** The mean tiles a piece walks, for the blocks wanted up to `age`. */
  const mean = (age: number) => {
    let sum = 0, w = 0;
    const links: number[] = [];
    for (const item of items) {
      for (const { u, w: rate } of users.get(item)!) {
        if (units[u].age > age) continue;
        let least = Infinity;
        for (const m of makers.get(item)!) if (m !== u && units[m].age <= age) least = Math.min(least, tiles(of[u], of[m]));
        if (least < Infinity) sum += rate * least, w += rate, links.push(least);
      }
    }
    return { tiles: Math.round(sum / (w || 1)), far: Math.round(100 * links.filter((d) => d > 50).length / (links.length || 1)), links: links.length };
  };
  /** The links between quarters up to `age`: [user's quarter, maker's quarter, pieces a minute, thing]. */
  const flows = (age: number) => {
    const out = new Map<string, [number, number, number, string]>();
    for (const item of items) {
      for (const { u, w } of users.get(item)!) {
        if (units[u].age > age) continue;
        let best = -1, least = Infinity;
        for (const m of makers.get(item)!) {
          if (m === u || units[m].age > age) continue;
          const d = tiles(of[u], of[m]);
          if (d < least) least = d, best = of[m];
        }
        if (best < 0 || best === of[u]) continue;
        const k = `${of[u]},${best},${item}`, f = out.get(k) ?? out.set(k, [of[u], best, 0, item]).get(k)!;
        f[2] += w;
      }
    }
    return [...out.values()];
  };
  return { quarters, of, mean, flows };
}
