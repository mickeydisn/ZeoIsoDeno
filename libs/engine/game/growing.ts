/**
 * Growing buildings (growTypes.ts): the order, its delivery, the seconds of growth, what the generator is asked and
 * what is kept of its answer. The tiles of `grown` and `closed` are part of `Placed.cells`, so every rule that keeps
 * off a building keeps off them. The flat ground under them is worked out from the state (`growGround`), never
 * written in `earth`. Pure.
 */
import { give, placedOf, Refusal } from "./common.ts";
import { keptOf, placesOf } from "./conf.ts";
import type { Ctx } from "./ctx.ts";
import { centerOf, tileKey } from "./graph.ts";
import { extractorOf, sizeOf } from "./levels.ts";
import { zoneAt } from "./zones.ts";
import { partBuild } from "./tableWork.ts";
import { supplyAround } from "./supply.ts";
import type { GrowAnswer, GrowAsk, GrowCell, GrowKind, GrowsDef, GrowState, GrowTier } from "./growTypes.ts";
import { itemOf, nameOf } from "./rules.ts";
import { villageKeep } from "./terraform.ts";
import type { BuildDef, GameState, Placed, Point, Rules, Stack } from "./types.ts";

/** The difference of level a building accepts between its own and the ground it spreads on. */
export const GROW_GAP = 2;
/** The front of the start building at turn 0 to 3 (as arms.ts). */
const FRONT = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** N, E, S, W: the sides a gate may be on (`GrowState.gate`). */
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The lane kept free from the front of the start building outward (from its gate, when it has one): "x,y" from the start tile. */
function laneOf(p: Placed, reach: number, gate = p.grow?.gate): string[] {
  const base = new Set(baseCells(p).map((c) => tileKey(c.x, c.y))), [fx, fy] = gate === undefined ? FRONT[p.r & 3] : SIDES[gate];
  return Array.from({ length: reach }, (_, i) => [fx * (i + 1), fy * (i + 1)]).filter(([x, y]) => !base.has(tileKey(p.x + x, p.y + y))).map(([x, y]) => `${x},${y}`);
}

const defOf = (rules: Rules, build: string): BuildDef | undefined => rules.builds.find((b) => b.id === build);
export const growsOf = (rules: Rules, p: Pick<Placed, "build">): GrowsDef | undefined => defOf(rules, p.build)?.grows;
const kindOf = (g: GrowsDef, id: string): GrowKind | undefined => g.kinds.find((k) => k.id === id);

const sum = (list: Stack[]): Stack[] => {
  const by = new Map<string, number>();
  for (const s of list) by.set(s.id, (by.get(s.id) ?? 0) + s.n);
  return [...by].map(([id, n]) => ({ id, n }));
};
/** What these units cost in all, ordered after `done` (a kind may grow dearer with each unit: `dearer`). */
export function growCost(g: GrowsDef, units: { kind: string; n: number }[], done: { kind: string; n: number }[] = []): Stack[] {
  const had = new Map<string, number>(), out: Stack[] = [];
  for (const d of done) had.set(d.kind, (had.get(d.kind) ?? 0) + d.n);
  for (const u of units) {
    const k = kindOf(g, u.kind);
    for (let i = 0; k && i < u.n; i++) {
      const at = had.get(u.kind) ?? 0;
      for (const s of k.cost) out.push({ id: s.id, n: Math.round(s.n * (1 + (k.dearer ?? 0) * at)) });
      had.set(u.kind, at + 1);
    }
  }
  return sum(out);
}
export const growSeconds = (g: GrowsDef, units: { kind: string; n: number }[]): number => units.reduce((n, u) => n + (kindOf(g, u.kind)?.seconds ?? 0) * u.n, 0);

/** What a building may still take: after what is grown (`done`) and the order `units`. */
export interface GrowRoom {
  /** Units in all, grown and ordered. */
  total: number;
  max: number;
  /** The tier of the next unit (none: no tiers, or the building is full). */
  tier?: GrowTier;
  /** `limit` 0: not at this size; `opens` is then the number of units in all from which it may be added. */
  kinds: { id: string; count: number; limit: number; locked: boolean; can: boolean; opens?: number }[];
  /** The units of the kinds that work, and their limit for the next one (the tier sets one). */
  working?: { count: number; limit: number };
  /** Ids of the kinds that can be added next. */
  next: string[];
  /** The first unit of `units` that may not be there (`at`: its place, counting one by one). Absent: the order is valid. */
  refused?: { at: number; kind: string; why: "unknown" | "locked" | "full" | "ratio" };
}

const tierOf = (g: GrowsDef, unit: number) => g.tiers?.find((t) => t.upTo >= unit);

/** The units of `k` the yards there are allow (`perYard`): a storage place stays airy. */
const byYards = (g: GrowsDef, k: GrowKind, count: ReadonlyMap<string, number>) => {
  if (!k.perYard) return Infinity;
  const sum = (is: (q: GrowKind) => boolean) => g.kinds.reduce((n, q) => n + (is(q) ? count.get(q.id) ?? 0 : 0), 0);
  // the yards are shared by every kind they limit
  return k.perYard * (1 + sum((q) => q.target === "FP")) - sum((q) => !!q.perYard && q.id !== k.id);
};

/**
 * The tiers (growTypes.ts), unit by unit in the player's order. What is grown is never judged: a kind above its
 * limit (an older save) is only blocked until a tier allows it. `max`: the size its level allows (levels.ts, `sizeOf`).
 */
export function growRoom(g: GrowsDef, done: { kind: string; n: number }[], units: { kind: string; n: number }[] = [], unlocks: string[] = [], max = g.max): GrowRoom {
  const count = new Map<string, number>();
  let total = 0, at = 0, refused: GrowRoom["refused"];
  const add = (kind: string, n: number) => (count.set(kind, (count.get(kind) ?? 0) + n), total += n);
  for (const d of done) add(d.kind, d.n);
  const working = () => g.kinds.reduce((n, k) => n + (k.gives?.work ? count.get(k.id) ?? 0 : 0), 0);
  const locked = (k: GrowKind) => !!k.unlock && !unlocks.includes(k.unlock);
  for (const u of units) {
    for (let i = 0; i < u.n; i++, at++) {
      if (!refused) {
        const k = kindOf(g, u.kind), limit = Math.min(tierOf(g, total + 1)?.most[u.kind] ?? g.max, k ? byYards(g, k, count) : g.max);
        const crowd = !!k?.gives?.work && working() + 1 > (tierOf(g, total + 1)?.working ?? g.max);
        const why = !k ? "unknown" : locked(k) ? "locked" : total + 1 > max ? "full" : (count.get(u.kind) ?? 0) + 1 > limit || crowd ? "ratio" : undefined;
        if (why) refused = { at, kind: u.kind, why };
      }
      add(u.kind, 1);
    }
  }
  const tier = total < g.max ? tierOf(g, total + 1) : undefined;
  const kinds = g.kinds.map((k) => {
    const n = count.get(k.id) ?? 0, limit = Math.min(tier?.most[k.id] ?? g.max, byYards(g, k, count));
    let opens: number | undefined;
    if (limit === 0) {
      const i = g.tiers!.findIndex((t) => (t.most[k.id] ?? g.max) > 0);
      if (i > 0) opens = g.tiers![i - 1].upTo + 1;
    }
    const crowd = !!k.gives?.work && working() >= (tier?.working ?? g.max);
    return { id: k.id, count: n, limit, locked: locked(k), can: !locked(k) && total < max && n < limit && !crowd, ...(opens ? { opens } : {}) };
  });
  return { total, max, ...(tier ? { tier } : {}), ...(tier?.working !== undefined ? { working: { count: working(), limit: tier.working } } : {}), kinds, next: kinds.filter((k) => k.can).map((k) => k.id), ...(refused ? { refused } : {}) };
}

/** What is still to bring for the order (nothing without one). `waiting`: what lies at the input already. */
export function growMissing(rules: Rules, p: Placed, waiting: Stack[] = []): Stack[] {
  const g = growsOf(rules, p), o = p.grow?.order;
  if (!g || !o) return [];
  const has = (id: string) => [...o.got, ...waiting].reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
  return growCost(g, o.units, p.grow!.done).map((s) => ({ id: s.id, n: s.n - has(s.id) })).filter((s) => s.n > 0);
}

/** What the units grown give: beds of a house, room of a reserve. */
export function growGives(rules: Rules, p: Placed): { beds: number; capacity: number } {
  const g = growsOf(rules, p), out = { beds: 0, capacity: 0 };
  for (const u of g ? p.grow?.done ?? [] : []) {
    const gives = kindOf(g!, u.kind)?.gives;
    out.beds += (gives?.beds ?? 0) * u.n;
    out.capacity += (gives?.capacity ?? 0) * u.n;
  }
  return out;
}

/** The cells of the building as it was placed: what a copy of it takes. */
export const baseCells = (p: Placed): Point[] => p.grow?.base ? p.cells.slice(0, p.grow.base) : p.cells;

/** The new `grow` of a site: its level is that of its plot. */
export const newGrow = (seed: number, level: number, base: number): GrowState => ({ seed, level, base, names: [], grown: [], closed: [], done: [] });

/** The land as growth reads it (the page's land gives it: `view.growLand`). */
export interface GrowGround {
  water(x: number, y: number): boolean;
  level(x: number, y: number): number;
  /** Ground of a town or a village. */
  kept?(x: number, y: number): boolean;
}

/**
 * The tiles forbidden to building `id`, as "x,y" from its start tile: what the generator may not use. `gate`: where the
 * lane goes (absent: as the building has it; null: no lane).
 */
export function growBlocked(s: GameState, rules: Rules, land: GrowGround | undefined, id: number, gate?: number | null): string[] {
  const p = placedOf(s, id), g = p && growsOf(rules, p);
  if (!p?.grow || !g) return [];
  const own = new Set(p.cells.map((c) => tileKey(c.x, c.y))), base = new Set(baseCells(p).map((c) => tileKey(c.x, c.y)));
  const taken = new Set(s.placed.filter((q) => q.id !== id && q.part?.of !== id).flatMap((q) => q.cells.map((c) => tileKey(c.x, c.y))));
  const village = villageKeep(s, rules), me = s.player && tileKey(Math.floor(s.player.x), Math.floor(s.player.y));
  // there is always a way to the door
  const lane = new Set(gate === null ? [] : laneOf(p, g.reach, gate));
  const out: string[] = [];
  for (let dx = -g.reach; dx <= g.reach; dx++) {
    for (let dy = -g.reach; dy <= g.reach; dy++) {
      const x = p.x + dx, y = p.y + dy, k = tileKey(x, y);
      if (base.has(k)) continue;
      const no = taken.has(k) || lane.has(`${dx},${dy}`) || !!s.paths[k] || s.canals?.[k] !== undefined || s.banks?.[k] !== undefined || k === me || village(x, y) ||
        !!land && (land.water(x, y) || !!land.kept?.(x, y) || (!own.has(k) && Math.abs(land.level(x, y) - p.grow.level) > GROW_GAP));
      if (no) out.push(`${dx},${dy}`);
    }
  }
  return out;
}

/** The village paths a building at `p` may come by. */
export function roadsOf(s: GameState, p: Pick<Placed, "x" | "y">, reach: number): { roads?: string[] } {
  const roads = Object.keys(s.paths).flatMap((k) => {
    const [x, y] = k.split(",").map(Number), dx = x - p.x, dy = y - p.y;
    return Math.abs(dx) <= reach + 1 && Math.abs(dy) <= reach + 1 ? [`${dx},${dy}`] : [];
  });
  return roads.length ? { roads } : {};
}

/** What the generator is asked for the order of `p`. */
function askOf(c: Ctx, p: Placed): GrowAsk {
  const g = growsOf(c.rules, p)!, grow = p.grow!;
  const units = (grow.order?.units ?? []).flatMap((u) => {
    const k = kindOf(g, u.kind)!;
    return Array.from({ length: u.n }, () => ({ target: k.target, bias: k.bias ?? "radial" as const, targetFirst: !!k.targetFirst, steps: k.steps }));
  });
  return {
    config: g.config,
    seed: grow.seed,
    ...(grow.grown.length ? { from: { names: grow.names, grown: grow.grown, done: grow.done, closed: grow.closed } } : {}),
    units,
    // a new building: the lane is told apart, for one that starts with its own gate
    blocked: growBlocked(c.s, c.rules, c.view?.growLand?.(c.s), p.id, grow.grown.length ? undefined : null),
    ...(grow.grown.length ? {} : { lane: laneOf(p, g.reach), footprint: baseCells(p).map((c) => `${c.x - p.x},${c.y - p.y}`) }),
    ...roadsOf(c.s, p, g.reach),
    reach: g.reach,
  };
}

/** What would be asked for a building of `build` placed now on `cells`: the placing ghost, before the building is there. */
export function startAsk(s: GameState, rules: Rules, land: GrowGround | undefined, build: string, r: number, cells: Point[]): GrowAsk | null {
  if (!defOf(rules, build)?.grows || !cells.length) return null;
  // the start tile is the first cell, as placing gives it (hand.ts)
  const [{ x, y }] = cells, id = s.nextId;
  // the seed and the level it will be given (state.ts)
  const p = { id, build, x, y, r, cells, grow: newGrow((s.seed + id * 7919) >>> 0, land?.level(x, y) ?? 0, cells.length) } as Placed;
  return askOf({ s: { ...s, placed: [...s.placed, p] }, rules, view: land && { growLand: () => land } } as unknown as Ctx, p);
}

/** The pieces brought to the input go to the order; once all are there, the seconds run, then the page is asked. */
export function stepGrow(c: Ctx, dt: number): void {
  for (const p of c.s.placed) {
    if (p.part) tune(c, p);
    // a post with too little around counts again now and then: the camp's nursery may have planted since
    if (p.part && p.supply !== null && c.s.planted && Math.floor(c.s.time / 5) !== Math.floor((c.s.time - dt) / 5)) {
      const need = extractorOf(defOf(c.rules, p.build), p)?.need ?? 0;
      if (p.supply < need) resupply(c, p);
    }
    const g = p.grow && p.built ? growsOf(c.rules, p) : undefined;
    if (!g) continue;
    const grow = p.grow!;
    // a building just finished grows its start: an order of nothing
    if (!grow.order && !grow.grown.length) grow.order = { units: [], got: [] };
    const o = grow.order;
    if (!o) continue;
    if (o.units.some((u) => !kindOf(g, u.kind))) {
      // a save ordered what the building no longer grows: it is taken out, its pieces given back
      o.units = o.units.filter((u) => kindOf(g, u.kind));
      const cost = growCost(g, o.units, grow.done);
      o.got = o.got.flatMap((s) => {
        const n = Math.min(s.n, cost.find((x) => x.id === s.id)?.n ?? 0);
        if (s.n > n) give(c, s.id, s.n - n);
        return n > 0 ? [{ id: s.id, n }] : [];
      });
      if (!o.units.length && grow.grown.length) {
        delete grow.order;
        continue;
      }
    }
    // a reserve serves its own order first, but for what it is told to keep
    for (const want of o.asked ? [] : growMissing(c.rules, p, p.input)) {
      const slot = p.store.find((s) => s.id === want.id), n = Math.min(want.n, (slot?.n ?? 0) - keptOf(p, want.id));
      if (n <= 0) continue;
      const input = p.input.find((s) => s.id === want.id);
      if (input) input.n += n;
      else p.input.push({ id: want.id, n });
      slot!.n -= n;
      if (slot!.n <= 0) p.store = p.store.filter((s) => s !== slot);
    }
    for (const slot of [...p.input]) {
      const want = growMissing(c.rules, p).find((s) => s.id === slot.id)?.n ?? 0, n = Math.min(want, slot.n);
      if (n <= 0) continue;
      const got = o.got.find((s) => s.id === slot.id);
      if (got) got.n += n;
      else o.got.push({ id: slot.id, n });
      slot.n -= n;
      if (slot.n <= 0) p.input = p.input.filter((s) => s !== slot);
    }
    if (o.asked || growMissing(c.rules, p).length) continue;
    const total = growSeconds(g, o.units);
    o.since = Math.min(total, (o.since ?? 0) + (o.units.length ? dt : 0));
    if (o.since < total) continue;
    o.asked = true;
    c.events.push({ type: "growReady", id: p.id, ask: askOf(c, p) });
  }
}

/**
 * The action `growOrder`: the whole order anew, in the player's order (edit, remove a unit, reorder; none: cancel).
 * What was brought and is no longer needed is given back.
 */
export function growOrder(c: Ctx, id: number, units: { kind: string; n: number }[]): void {
  const p = placedOf(c.s, id), g = p && growsOf(c.rules, p);
  if (!p?.grow || !g || !p.built || !Array.isArray(units)) throw new Refusal("unknown");
  const o = p.grow.order;
  if (o && o.units.length && (o.since !== undefined || o.asked)) throw new Refusal("grow_busy");
  if (!p.grow.grown.length && !o?.asked) throw new Refusal("grow_busy"); // its start is not there yet
  const clean: { kind: string; n: number }[] = [];
  for (const u of units) {
    if (!kindOf(g, u?.kind) || !Number.isInteger(u.n) || u.n < 1) throw new Refusal("unknown");
    if (u.n > g.max) throw new Refusal("grow_full", { n: g.max });
    const last = clean.at(-1);
    if (last?.kind === u.kind) last.n += u.n;
    else clean.push({ kind: u.kind, n: u.n });
  }
  const max = sizeOf(defOf(c.rules, p.build), p);
  const no = growRoom(g, p.grow.done, clean, c.s.unlocks, max).refused;
  if (no?.why === "locked") throw new Refusal("grow_locked", { name: kindOf(g, no.kind)!.name });
  if (no?.why === "full") throw new Refusal(max < g.max ? "grow_level" : "grow_full", { n: max });
  if (no) {
    // what could stand at that place instead
    const before = clean.flatMap((u) => Array<string>(u.n).fill(u.kind)).slice(0, no.at).map((kind) => ({ kind, n: 1 }));
    const next = growRoom(g, p.grow.done, before, c.s.unlocks, max).next;
    // in the first tier, with one kind only to begin with, it is said so
    const start = next.length === 1 && no.at + p.grow.done.reduce((n, d) => n + d.n, 0) < (g.tiers?.[0].upTo ?? 0);
    throw new Refusal(start ? "grow_start" : "grow_ratio", { kinds: next.map((id) => `« ${kindOf(g, id)!.name} »`).join(" ou ") });
  }
  const got = o?.got ?? [];
  if (!clean.length) {
    for (const s of got) give(c, s.id, s.n);
    delete p.grow.order;
  } else {
    const cost = growCost(g, clean, p.grow.done), kept: Stack[] = [];
    for (const s of got) {
      const n = Math.min(s.n, cost.find((x) => x.id === s.id)?.n ?? 0);
      if (n > 0) kept.push({ id: s.id, n });
      if (s.n > n) give(c, s.id, s.n - n);
    }
    p.grow.order = { units: clean, got: kept };
  }
  c.events.push({ type: "growOrdered", id });
}

/** The player's hands bring a piece of the order. False: the order does not want this item. */
export function growDeposit(c: Ctx, p: Placed, item: string, n: number, have: number): number {
  const want = growMissing(c.rules, p, p.input).find((s) => s.id === item)?.n ?? 0, put = Math.min(Math.floor(n), have, want);
  if (put <= 0) return 0;
  const slot = p.input.find((s) => s.id === item);
  if (slot) slot.n += put;
  else p.input.push({ id: item, n: put });
  if (!itemOf(c.rules, item)) throw new Refusal("not_input", { item: nameOf(c.rules, item) });
  return put;
}

const where = (p: Placed, cells: GrowCell[]): Point[] => cells.map((k) => ({ x: p.x + k[0], y: p.y + k[1] }));

/** Is this answer one the building can take? */
function fits(c: Ctx, p: Placed, a: GrowAnswer & { ok: true }): boolean {
  const g = growsOf(c.rules, p)!, grow = p.grow!;
  if (!Array.isArray(a.names) || !a.names.every((n) => typeof n === "string") || !Array.isArray(a.grown) || !Array.isArray(a.closed)) return false;
  const cell = (k: GrowCell) => Array.isArray(k) && k.length === 5 && k.every(Number.isInteger) && k[2] >= 0 && k[2] < a.names.length && Math.abs(k[0]) <= g.reach && Math.abs(k[1]) <= g.reach;
  if (!a.grown.every(cell) || !a.closed.every(cell) || !a.grown.length) return false;
  // what stood stays, as it was
  const same = (k: GrowCell, i: number) => {
    const n = a.grown[i];
    return !!n && n[0] === k[0] && n[1] === k[1] && a.names[n[2]] === grow.names[k[2]] && n[3] === k[3] && n[4] === k[4];
  };
  if (!grow.grown.every(same) || !Array.isArray(a.steps)) return false;
  const no = new Set(growBlocked(c.s, c.rules, c.view?.growLand?.(c.s), p.id, grow.grown.length ? undefined : a.gate));
  return [...a.grown, ...a.closed].every((k) => !no.has(`${k[0]},${k[1]}`));
}

/** The units of an order, one by one, as they are asked. */
const unitsOf = (units: { kind: string; n: number }[]) => units.flatMap((u) => Array<string>(u.n).fill(u.kind));

/** The units of an order, one by one (as they are asked), split: those that added tiles, those that found no room. */
function split(units: { kind: string; n: number }[], steps: { unit: number }[]) {
  const added = new Set(steps.map((s) => s?.unit)), done: { kind: string; n: number }[] = [], refunded: { kind: string; n: number }[] = [];
  unitsOf(units).forEach((kind, i) => {
    const list = added.has(i) ? done : refunded, last = list.at(-1);
    if (last?.kind === kind) last.n++;
    else list.push({ kind, n: 1 });
  });
  return { done, refunded };
}

/** The building at a tile: the part that holds it, else the building itself. */
export function buildingAt(s: GameState, x: number, y: number): Placed | undefined {
  const here = s.placed.filter((p) => p.cells.some((k) => k.x === x && k.y === y));
  return here.find((p) => p.part) ?? here[0];
}

/** The people a building may put to work over all its parts: one, and those its worker units give. */
function crewSize(g: GrowsDef | undefined, done: { kind: string; n: number }[]): number {
  return done.reduce((n, d) => n + ((g && kindOf(g, d.kind)?.gives?.workers) ?? 0) * d.n, 1);
}

/** Keeps what a part gets from its building as the rules say it now. */
function tune(c: Ctx, p: Placed): void {
  const of = placedOf(c.s, p.part!.of), g = of && growsOf(c.rules, of), w = g && kindOf(g, p.part!.kind)?.gives?.work, more = p.part!.n - 1;
  // a kind the building no longer grows (the relay of the first depot): its part stands, nobody works there
  if (g && !kindOf(g, p.part!.kind)) p.part!.porters = 0, p.conf = { ...p.conf, off: true };
  if (!w) return;
  // a table that was worked by hand when it grew (an older save) is taken over by the workers
  if (w.worked && p.build === w.build) p.build = partBuild(c.rules, of!.build, p.part!.kind, w.build);
  p.part!.crew = crewSize(g, of!.grow?.done ?? []);
  if (w.porters) p.part!.porters = w.porters * p.part!.n;
  else delete p.part!.porters;
  keepPlots(c, of!, g!, p);
  for (const k of ["radius", "speed"] as const) {
    if (w[k] && more) p.part![k] = w[k]! * more;
    else delete p.part![k];
  }
  reachPlots(c, of!, g!, p);
}

/**
 * A part that sows on its own tiles (a field: a planter whose kind has `gives.grove`): they are plantations of the
 * building, as those a nursery is given. A farm grown before it was so gets them here.
 */
function keepPlots(c: Ctx, of: Placed, g: GrowsDef, p: Placed): void {
  if (!kindOf(g, p.part!.kind)?.gives?.grove) return;
  const had = new Set(groveOf(of).map((t) => tileKey(t.x, t.y)));
  const more = p.cells.filter((t) => !had.has(tileKey(t.x, t.y))).map((t): [number, number] => [t.x - of.x, t.y - of.y]);
  if (more.length) of.grow!.grove = [...of.grow!.grove ?? [], ...more];
}

/** A post of the building reaches every tile its plantations grow what it takes on (the reaper its fields). */
function reachPlots(c: Ctx, of: Placed, g: GrowsDef, p: Placed): void {
  const ex = defOf(c.rules, p.build)?.extractor, plots = ex ? groveOf(of) : [];
  if (!plots.length || !g.kinds.some((k) => k.gives?.grove && k.gives.work && defOf(c.rules, k.gives.work.build)?.planter?.item === ex!.item)) return;
  const mid = centerOf(p), far = Math.ceil(Math.max(...plots.map((t) => Math.hypot(t.x - mid.x, t.y - mid.y)))) - ex!.radius;
  if (far > (p.part!.radius ?? 0)) p.part!.radius = far;
}

/** The people at work in the building `id` (its parts), and how many may be: for the page. */
export function growCrew(s: GameState, rules: Rules, id: number): { used: number; total: number } {
  const p = placedOf(s, id), mine = s.placed.filter((q) => q.part?.of === id), parts = new Set(mine.map((q) => q.id));
  // its relays' own carriers, and its workers when something else is worked there
  const porters = mine.reduce((n, q) => n + (q.part!.porters ?? 0), 0), others = !porters || mine.some((q) => q.part!.porters === undefined && placesOf(rules.builds.find((b) => b.id === q.build)!, q) > 0);
  return { used: s.citizens.filter((z) => z.job !== null && parts.has(z.job) && !z.stuck).length, total: porters + (others ? crewSize(p && growsOf(rules, p), p?.grow?.done ?? []) : 0) };
}

/**
 * The zone of a part, for the page (zones.ts). `units`: an order being made, `next` is the radius once it is grown.
 */
export function partReach(s: GameState, rules: Rules, part: Placed, units: { kind: string; n: number }[] = []): { x: number; y: number; radius: number; next: number; tiles?: Point[] } | null {
  const zone = zoneAt(s, rules, part), of = part.part && placedOf(s, part.part.of);
  if (!zone) return null;
  const more = of && !zone.tiles ? (kindOf(growsOf(rules, of)!, part.part!.kind)?.gives?.work?.radius ?? 0) * units.reduce((n, u) => n + (u.kind === part.part!.kind ? u.n : 0), 0) : 0;
  return { ...zone.mid, radius: zone.radius, next: zone.radius + more, ...(zone.tiles ? { tiles: zone.tiles } : {}) };
}

/** A post's plants are counted round its middle; with too few it stands all the same (and says so). */
function resupply(c: Ctx, p: Placed): void {
  const ex = extractorOf(defOf(c.rules, p.build), p);
  if (ex && c.view?.near) p.supply = supplyAround(c.s, c.rules, c.view, ex, centerOf(p));
}

/**
 * The units that work: the first of a kind opens a part (a building of its own, on the tiles it grew), the next ones
 * raise it and add their tiles.
 */
function openParts(c: Ctx, p: Placed, units: { kind: string; n: number }[], steps: { cell: GrowCell; unit: number }[]): void {
  const g = growsOf(c.rules, p)!, grownAt = new Set(p.grow!.grown.map((k) => `${k[0]},${k[1]}`));
  unitsOf(units).forEach((kind, i) => {
    const work = kindOf(g, kind)?.gives?.work;
    const cells = where(p, steps.filter((t) => t.unit === i && grownAt.has(`${t.cell[0]},${t.cell[1]}`)).map((t) => t.cell));
    if (!work || !cells.length) return;
    let q = c.s.placed.find((q) => q.part?.of === p.id && q.part.kind === kind);
    if (q) {
      q.part!.n++;
      q.cells = [...q.cells, ...cells];
    } else {
      q = { id: c.s.nextId++, build: partBuild(c.rules, p.build, kind, work.build), part: { of: p.id, kind, n: 1 }, x: cells[0].x, y: cells[0].y, r: p.r, cells, age: c.s.age, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...(defOf(c.rules, work.build)?.herd ? { heads: 0 } : {}) }; // a pen starts empty, as one placed alone
      c.s.placed.push(q);
    }
    c.events.push(q.part!.n === 1 ? { type: "partOpened", id: q.id, of: p.id, kind } : { type: "partGrown", id: q.id, of: p.id, kind, n: q.part!.n });
  });
  // the worker units of this growth count for every part, those opened before too
  for (const q of c.s.placed) {
    if (q.part?.of === p.id) tune(c, q), resupply(c, q);
  }
}

/** The action `grown`: the generator's answer to the `growReady` of building `id`. */
export function grown(c: Ctx, id: number, answer: GrowAnswer): void {
  const p = placedOf(c.s, id), o = p?.grow?.order;
  if (!p?.grow || !o?.asked) throw new Refusal("unknown");
  if (!answer?.ok || !fits(c, p, answer)) {
    const why = answer && !answer.ok ? answer.why : "no_room";
    for (const s of o.got) give(c, s.id, s.n);
    // a start that fails keeps its empty order: asked again when the game is read again, not at every step
    if (o.units.length) delete p.grow.order;
    else o.got = [];
    c.events.push({ type: "growFailed", id, why });
    return;
  }
  const g = p.grow, base = baseCells(p), own = new Set(base.map((k) => tileKey(k.x, k.y)));
  if (!g.grown.length && answer.gate !== undefined && SIDES[answer.gate]) g.gate = answer.gate;
  g.base = base.length;
  g.names = [...answer.names];
  g.grown = answer.grown.map((k) => [...k] as GrowCell);
  g.closed = answer.closed.map((k) => [...k] as GrowCell);
  // a unit that added nothing is not paid for, and counts for nothing
  const { done, refunded } = split(o.units, answer.steps);
  const defs = growsOf(c.rules, p)!, paid = growCost(defs, o.units, g.done), used = growCost(defs, done, g.done);
  for (const s of paid) {
    const back = s.n - (used.find((x) => x.id === s.id)?.n ?? 0);
    if (back > 0) give(c, s.id, back);
  }
  g.done = [...g.done, ...done];
  const cells = [...base];
  for (const t of where(p, [...g.grown, ...g.closed])) {
    const k = tileKey(t.x, t.y);
    if (!own.has(k)) own.add(k), cells.push(t);
  }
  p.cells = cells;
  delete g.order;
  const grove = unitsOf(o.units).flatMap((kind, i) => kindOf(defs, kind)?.gives?.grove ? answer.steps.filter((t) => t.unit === i).map((t): [number, number] => [t.cell[0], t.cell[1]]) : []);
  if (grove.length) g.grove = [...g.grove ?? [], ...grove];
  // what a nursery planted where the building now stands is gone, but on its plantations
  const trees = new Set(groveOf(p).map((t) => tileKey(t.x, t.y)));
  for (const t of cells) if (!trees.has(tileKey(t.x, t.y))) delete c.s.planted?.[tileKey(t.x, t.y)];
  openParts(c, p, o.units, answer.steps);
  c.events.push({ type: "grown", id, refunded });
}

/** The tiles a growing building keeps for trees: its nursery plants there and nowhere else. */
export const groveOf = (p: Placed): Point[] => (p.grow?.grove ?? []).map(([x, y]) => ({ x: p.x + x, y: p.y + y }));

/** What a growing building took besides its own cost: given back when it is dismantled. */
export function growSpent(rules: Rules, p: Placed): Stack[] {
  const g = growsOf(rules, p);
  return g && p.grow ? sum([...growCost(g, p.grow.done), ...p.grow.order?.got ?? []]) : [];
}

/** How far the ground round a grown building is eased, tiles. */
const EASE = 3;

/**
 * The ground the grown buildings hold: flat at their level, and eased sides (GROW_GAP per tile at most).
 * `under`: the level there without them. `free`: a tile that may be eased (not built, path or water).
 */
export function growGround(placed: readonly Placed[], under: (x: number, y: number) => number, free: (x: number, y: number) => boolean): Map<string, number> {
  const out = new Map<string, number>(), mine = placed.filter((p) => p.grow?.grown.length);
  for (const p of mine) for (const c of p.cells) out.set(tileKey(c.x, c.y), p.grow!.level);
  const built = new Set(placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
  for (const p of mine) {
    for (const c of p.cells) {
      for (let dx = -EASE; dx <= EASE; dx++) {
        for (let dy = -EASE; dy <= EASE; dy++) {
          const x = c.x + dx, y = c.y + dy, k = tileKey(x, y), far = Math.max(Math.abs(dx), Math.abs(dy));
          if (built.has(k) || !free(x, y)) continue;
          const now = out.get(k) ?? under(x, y), to = Math.max(p.grow!.level - GROW_GAP * far, Math.min(p.grow!.level + GROW_GAP * far, now));
          if (to !== now) out.set(k, to);
        }
      }
    }
  }
  return out;
}

/** Changes when `growGround` may: for those who keep its result. */
export const growStamp = (placed: readonly Placed[]): string => placed.flatMap((p) => p.grow?.grown.length ? [`${p.id}:${p.grow.grown.length}:${p.grow.closed.length}:${p.cells.length}`] : []).join(";");
