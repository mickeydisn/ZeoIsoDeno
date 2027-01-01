/**
 * Places the blocks of a city in quarters, and the quarters on the land, so that what trades stands near.
 * Imported by page.ts (no command of its own). Three ways: `near` (as one builds), `greedy`, `plan` (annealing).
 * Cost: for each block and each thing it takes, pieces a minute x tiles to the nearest block that makes it.
 */
import type { Rules } from "../../../libs/engine/game/types.ts";
import type { Ground } from "./ground.ts";
import type { Unit } from "./need.ts";

/** Tiles between two blocks of one quarter. */
const INSIDE = 5;
/** Patches a block that digs or gathers may choose from, the nearest of the camp. */
const CHOICE = 5;
/** Moves tried by the annealing. */
const MOVES = 400_000;

export interface Quarter {
  sort: string;
  cell: number;
  units: number[];
}

export type Way = "near" | "greedy" | "plan";

export function layout(rules: Rules, units: Unit[], land: Ground, way: Way, seed = 7) {
  let rnd = seed;
  const random = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const grows = new Map(rules.builds.filter((b) => b.grows).map((b) => [b.id, b.grows!]));
  // as full as in played towns (about 105 blocks in 46 quarters, round 17), not as the rules would let them be
  const most = (sort: string) => Math.max(2, Math.floor(grows.get(sort)!.max * 0.12));
  const trades = (sort: string) => (grows.get(sort) as { levels?: { trades?: number }[] }).levels?.at(-1)?.trades ?? 4;
  const free = land.cells.map((c, i) => c.free ? i : -1).filter((i) => i >= 0);
  const home = land.from(land.camp);
  free.sort((a, b) => home[a] - home[b]);
  /** The squares a block may stand on. */
  const allowed = units.map((u) => {
    const on = u.ground ? (land.patches.get(u.ground) ?? []).filter((c) => land.cells[c].walk).slice(0, CHOICE) : [];
    return on.length ? new Set(on) : null;
  });
  const quarters: Quarter[] = [], of = new Array<number>(units.length).fill(-1), taken = new Set<number>();
  const makers = new Map<string, number[]>(), users = new Map<string, { u: number; w: number }[]>();
  units.forEach((u, i) => {
    for (const m of u.makes) (makers.get(m) ?? makers.set(m, []).get(m)!).push(i);
    for (const t of u.takes) (users.get(t.item) ?? users.set(t.item, []).get(t.item)!).push({ u: i, w: t.w });
  });
  const items = [...users.keys()].filter((i) => makers.has(i));
  const tiles = (a: number, b: number) => a === b ? INSIDE : land.from(quarters[a].cell)[quarters[b].cell];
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
  const fits = (q: Quarter, u: number, without = -1) => {
    const list = q.units.filter((x) => x !== without);
    return q.sort === units[u].sort && list.length < most(q.sort) && new Set([...list.map((x) => units[x].def), units[u].def]).size <= trades(q.sort) && (!allowed[u] || allowed[u]!.has(q.cell));
  };
  const put = (u: number, q: number) => {
    of[u] = q;
    quarters[q].units.push(u);
  };
  const order = units.map((_, i) => i).sort((a, b) => units[a].age - units[b].age || Number(!allowed[a]) - Number(!allowed[b]));
  const added = (u: number) => touches[u].reduce((n, i) => n + costOf(i), 0);
  for (const u of order) {
    const rooms = quarters.map((q, i) => fits(q, u) ? i : -1).filter((i) => i >= 0);
    if (rooms.length) {
      let best = rooms[0];
      if (way !== "near") {
        let least = Infinity;
        for (const q of rooms) {
          put(u, q);
          const n = added(u);
          if (n < least) least = n, best = q;
          quarters[q].units.pop();
          of[u] = -1;
        }
      }
      put(u, best);
      continue;
    }
    // a new quarter: the nearest free square of the camp, or the one that costs the least
    let open = (allowed[u] ? [...allowed[u]!] : free).filter((c) => !taken.has(c));
    if (!open.length) open = free.filter((c) => !taken.has(c));
    const q = quarters.push({ sort: units[u].sort, cell: open[0], units: [] }) - 1;
    put(u, q);
    if (way !== "near") {
      let least = Infinity, best = open[0];
      for (const c of open.slice(0, 140)) {
        quarters[q].cell = c;
        const n = added(u) + PULL * home[c];
        if (n < least) least = n, best = c;
      }
      quarters[q].cell = best;
    }
    taken.add(quarters[q].cell);
  }
  if (way === "plan") anneal();

  function anneal() {
    const cost = new Map(items.map((i) => [i, costOf(i)]));
    const value = (list: string[]) => list.reduce((n, i) => n + cost.get(i)!, 0);
    const wide = free.slice(0, Math.max(120, quarters.length * 4));
    const holds = (q: Quarter, c: number) => q.units.every((u) => !allowed[u] || allowed[u]!.has(c));
    const itemsOf = (qs: number[]) => [...new Set(qs.flatMap((q) => quarters[q].units.flatMap((u) => touches[u])))];
    const start = total * 12 / units.length, end = start / 200;
    for (let step = 0; step < MOVES; step++) {
      const heat = start * (end / start) ** (step / MOVES), kind = random();
      const a = Math.floor(random() * quarters.length), A = quarters[a];
      let changed: string[], undo: () => void, pulled = 0;
      if (kind < 0.4) {
        // a quarter to an empty square, or two quarters change places
        const ground = A.units.find((u) => allowed[u]) !== undefined ? [...allowed[A.units.find((u) => allowed[u])!]!] : wide;
        const c = ground[Math.floor(random() * ground.length)], b = quarters.findIndex((q) => q.cell === c), was = A.cell;
        if (c === was || !holds(A, c) || (b >= 0 && !holds(quarters[b], was))) continue;
        changed = itemsOf(b >= 0 ? [a, b] : [a]);
        pulled = PULL * (home[c] - home[was] + (b >= 0 ? home[was] - home[c] : 0));
        A.cell = c;
        if (b >= 0) quarters[b].cell = was;
        else taken.delete(was), taken.add(c);
        undo = () => {
          A.cell = was;
          if (b >= 0) quarters[b].cell = c;
          else taken.delete(c), taken.add(was);
        };
      } else {
        // a block changes quarter, or two blocks change quarters
        if (!A.units.length) continue;
        const u = A.units[Math.floor(random() * A.units.length)], b = Math.floor(random() * quarters.length), B = quarters[b];
        if (a === b || A.sort !== B.sort) continue;
        const v = kind < 0.6 ? -1 : B.units[Math.floor(random() * B.units.length)] ?? -1;
        if (!fits(B, u, v) || (v >= 0 && !fits(A, v, u)) || (v < 0 && A.units.length === 1)) continue;
        const beforeA = [...A.units], beforeB = [...B.units];
        changed = [...new Set([...touches[u], ...v >= 0 ? touches[v] : []])];
        A.units = A.units.filter((x) => x !== u), B.units = B.units.filter((x) => x !== v);
        put(u, b);
        if (v >= 0) put(v, a);
        undo = () => {
          A.units = beforeA, B.units = beforeB, of[u] = a;
          if (v >= 0) of[v] = b;
        };
      }
      const before = value(changed), after = changed.map((i) => [i, costOf(i)] as const);
      const delta = after.reduce((n, [, v]) => n + v, 0) - before + pulled;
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
