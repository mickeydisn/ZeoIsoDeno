/**
 * Growing buildings (growTypes.ts): the order, its delivery, the seconds of growth, what the generator is asked and
 * what is kept of its answer. The tiles of `grown` and `closed` are part of `Placed.cells`, so every rule that keeps
 * off a building keeps off them. The flat ground under them is worked out from the state (`growGround`), never
 * written in `earth`. Pure.
 */
import { give, placedOf, Refusal } from "./common.ts";
import type { Ctx } from "./ctx.ts";
import { tileKey } from "./graph.ts";
import type { GrowAnswer, GrowAsk, GrowCell, GrowKind, GrowsDef, GrowState } from "./growTypes.ts";
import { itemOf, nameOf } from "./rules.ts";
import { villageKeep } from "./terraform.ts";
import type { BuildDef, GameState, Placed, Point, Rules, Stack } from "./types.ts";

/** The difference of level a building accepts between its own and the ground it spreads on. */
export const GROW_GAP = 2;
/** The front of the start building at turn 0 to 3 (as arms.ts). */
const FRONT = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const defOf = (rules: Rules, build: string): BuildDef | undefined => rules.builds.find((b) => b.id === build);
export const growsOf = (rules: Rules, p: Pick<Placed, "build">): GrowsDef | undefined => defOf(rules, p.build)?.grows;
const kindOf = (g: GrowsDef, id: string): GrowKind | undefined => g.kinds.find((k) => k.id === id);

const sum = (list: Stack[]): Stack[] => {
  const by = new Map<string, number>();
  for (const s of list) by.set(s.id, (by.get(s.id) ?? 0) + s.n);
  return [...by].map(([id, n]) => ({ id, n }));
};
/** What these units cost in all. */
export const growCost = (g: GrowsDef, units: { kind: string; n: number }[]): Stack[] =>
  sum(units.flatMap((u) => (kindOf(g, u.kind)?.cost ?? []).map((s) => ({ id: s.id, n: s.n * u.n }))));
export const growSeconds = (g: GrowsDef, units: { kind: string; n: number }[]): number => units.reduce((n, u) => n + (kindOf(g, u.kind)?.seconds ?? 0) * u.n, 0);

/** What is still to bring for the order (nothing without one). `waiting`: what lies at the input already. */
export function growMissing(rules: Rules, p: Placed, waiting: Stack[] = []): Stack[] {
  const g = growsOf(rules, p), o = p.grow?.order;
  if (!g || !o) return [];
  const has = (id: string) => [...o.got, ...waiting].reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
  return growCost(g, o.units).map((s) => ({ id: s.id, n: s.n - has(s.id) })).filter((s) => s.n > 0);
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

/** The tiles forbidden to building `id`, as "x,y" from its start tile: what the generator may not use. */
export function growBlocked(s: GameState, rules: Rules, land: GrowGround | undefined, id: number): string[] {
  const p = placedOf(s, id), g = p && growsOf(rules, p);
  if (!p?.grow || !g) return [];
  const own = new Set(p.cells.map((c) => tileKey(c.x, c.y))), base = new Set(baseCells(p).map((c) => tileKey(c.x, c.y)));
  const taken = new Set(s.placed.filter((q) => q.id !== id).flatMap((q) => q.cells.map((c) => tileKey(c.x, c.y))));
  const village = villageKeep(s, rules), me = s.player && tileKey(Math.floor(s.player.x), Math.floor(s.player.y));
  // a lane stays free from the front of the start building outward: there is always a way to the door
  const lane = new Set<string>(), [fx, fy] = FRONT[p.r & 3];
  for (let i = 1; i <= g.reach; i++) if (!base.has(tileKey(p.x + fx * i, p.y + fy * i))) lane.add(tileKey(p.x + fx * i, p.y + fy * i));
  const out: string[] = [];
  for (let dx = -g.reach; dx <= g.reach; dx++) {
    for (let dy = -g.reach; dy <= g.reach; dy++) {
      const x = p.x + dx, y = p.y + dy, k = tileKey(x, y);
      if (base.has(k)) continue;
      const no = taken.has(k) || lane.has(k) || !!s.paths[k] || s.canals?.[k] !== undefined || s.banks?.[k] !== undefined || k === me || village(x, y) ||
        !!land && (land.water(x, y) || !!land.kept?.(x, y) || (!own.has(k) && Math.abs(land.level(x, y) - p.grow.level) > GROW_GAP));
      if (no) out.push(`${dx},${dy}`);
    }
  }
  return out;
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
    ...(grow.grown.length ? { from: { names: grow.names, grown: grow.grown, done: grow.done } } : {}),
    units,
    blocked: growBlocked(c.s, c.rules, c.view?.growLand?.(c.s), p.id),
    reach: g.reach,
  };
}

/** The pieces brought to the input go to the order; once all are there, the seconds run, then the page is asked. */
export function stepGrow(c: Ctx, dt: number): void {
  for (const p of c.s.placed) {
    const g = p.grow && p.built ? growsOf(c.rules, p) : undefined;
    if (!g) continue;
    const grow = p.grow!;
    // a building just finished grows its start: an order of nothing
    if (!grow.order && !grow.grown.length) grow.order = { units: [], got: [] };
    const o = grow.order;
    if (!o) continue;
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
    const k = kindOf(g, u?.kind);
    if (!k || !Number.isInteger(u.n) || u.n < 1) throw new Refusal("unknown");
    if (k.unlock && !c.s.unlocks.includes(k.unlock)) throw new Refusal("grow_locked", { name: k.name });
    const last = clean.at(-1);
    if (last?.kind === u.kind) last.n += u.n;
    else clean.push({ kind: u.kind, n: u.n });
  }
  const all = [...p.grow.done, ...clean].reduce((n, u) => n + u.n, 0);
  if (all > g.max) throw new Refusal("grow_full", { n: g.max });
  const got = o?.got ?? [];
  if (!clean.length) {
    for (const s of got) give(c, s.id, s.n);
    delete p.grow.order;
  } else {
    const cost = growCost(g, clean), kept: Stack[] = [];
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
  const no = new Set(growBlocked(c.s, c.rules, c.view?.growLand?.(c.s), p.id));
  return [...a.grown, ...a.closed].every((k) => !no.has(`${k[0]},${k[1]}`));
}

/** The units of an order, one by one (as they are asked), split: those that added tiles, those that found no room. */
function split(units: { kind: string; n: number }[], steps: { unit: number }[]) {
  const added = new Set(steps.map((s) => s?.unit)), done: { kind: string; n: number }[] = [], refunded: { kind: string; n: number }[] = [];
  units.flatMap((u) => Array<string>(u.n).fill(u.kind)).forEach((kind, i) => {
    const list = added.has(i) ? done : refunded, last = list.at(-1);
    if (last?.kind === kind) last.n++;
    else list.push({ kind, n: 1 });
  });
  return { done, refunded };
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
  g.base = base.length;
  g.names = [...answer.names];
  g.grown = answer.grown.map((k) => [...k] as GrowCell);
  g.closed = answer.closed.map((k) => [...k] as GrowCell);
  // a unit that added nothing is not paid for, and counts for nothing
  const { done, refunded } = split(o.units, answer.steps);
  for (const s of growCost(growsOf(c.rules, p)!, refunded)) give(c, s.id, s.n);
  g.done = [...g.done, ...done];
  const cells = [...base];
  for (const t of where(p, [...g.grown, ...g.closed])) {
    const k = tileKey(t.x, t.y);
    if (!own.has(k)) own.add(k), cells.push(t);
  }
  p.cells = cells;
  delete g.order;
  c.events.push({ type: "grown", id, refunded });
}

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
