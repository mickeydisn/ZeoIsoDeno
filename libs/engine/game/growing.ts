/**
 * Growing buildings (growTypes.ts): the order, its delivery, the seconds of growth, what the generator is asked and
 * what is kept of its answer. The tiles of `grown` and `closed` are part of `Placed.cells`, so every rule that keeps
 * off a building keeps off them. The flat ground under them is worked out from the state (`growGround`), never
 * written in `earth`. Pure.
 */
import { addGift, lessGift } from "./gift.ts";
import { startLimit } from "./limits.ts";
import { placedOf, Refusal } from "./common.ts";
import { keptOf, placesOf } from "./conf.ts";
import type { Ctx } from "./ctx.ts";
import { courtsChanged } from "./detour.ts";
import { dismiss } from "./leaving.ts";
import { clearGround } from "./clearing.ts";
import { builtTiles, pathPoints } from "./built.ts";
import { centerOf, tileKey } from "./graph.ts";
import { extractorOf, sizeOf } from "./levels.ts";
import { zoneAt } from "./zones.ts";
import { partBuild } from "./tableWork.ts";
import { grownSeats } from "./seats.ts";
import { supplyAround } from "./supply.ts";
import { priceFactor } from "./building.ts";
import { capacityFactor } from "./quarterBonus.ts";
import { nearSpots, quarterRoom, roomContext, type RoomContext, seatOf, stagedGrows } from "./quarterRoom.ts";
import { isCourtTarget } from "./growTypes.ts";
import type { GrowAnswer, GrowAsk, GrowCell, GrowKind, GrowOrder, GrowsDef, GrowState, GrowTier } from "./growTypes.ts";
import { orderFirst, turnBack, turned } from "./growFrom.ts";
import { cutDone, stepCut } from "./growRemove.ts";
import { add } from "./inventory.ts";
import { roomFor } from "./stacks.ts";
import { redoDone, stepRedo } from "./growRedo.ts";
import { counted, WAY_MOST } from "./growFree.ts";
import { followsGround, NO_GROUND, quarterLand, tooSteep } from "./quarterHeights.ts";
import { flagAsk, waysOf } from "./quarterWays.ts";
import { buildOf, givesItem, harvestRuleFor, itemOf, nameOf, unlockOf } from "./rules.ts";
import { villageKeep } from "./terraform.ts";
import type { BuildDef, GameState, Placed, Point, Rules, Stack, WorldView } from "./types.ts";

export { growGround, growRange, growStamp, levelsOf } from "./quarterGround.ts";

/** The difference of level a building that stands on one level accepts between its own and the ground it spreads on. */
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

export const defOf = (rules: Rules, build: string): BuildDef | undefined => buildOf(rules, build);
export const growsOf = (rules: Rules, p: Pick<Placed, "build">): GrowsDef | undefined => {
  const g = defOf(rules, p.build)?.grows;
  return g && stagedGrows(rules, g);
};
export const kindOf = (g: GrowsDef, id: string): GrowKind | undefined => g.kinds.find((k) => k.id === id);

const sum = (list: Stack[]): Stack[] => {
  const by = new Map<string, number>();
  for (const s of list) by.set(s.id, (by.get(s.id) ?? 0) + s.n);
  return [...by].map(([id, n]) => ({ id, n }));
};
/** Units one by one, and back to counts. */
export const unitsOf = (units: { kind: string; n: number }[]): string[] => units.flatMap((u) => Array<string>(u.n).fill(u.kind));
export function merged(kinds: readonly string[]): { kind: string; n: number }[] {
  const out: { kind: string; n: number }[] = [];
  for (const kind of kinds) {
    if (out.at(-1)?.kind === kind) out.at(-1)!.n++;
    else out.push({ kind, n: 1 });
  }
  return out;
}

/** What these units cost in all, ordered after `done` (a kind may grow dearer with each unit: `dearer`). */
/** `price`: `GrowState.price`. */
export function growCost(g: GrowsDef, units: { kind: string; n: number }[], done: { kind: string; n: number }[] = [], price = 1): Stack[] {
  const had = new Map<string, number>(), out: Stack[] = [];
  for (const d of done) had.set(d.kind, (had.get(d.kind) ?? 0) + d.n);
  for (const u of units) {
    const k = kindOf(g, u.kind);
    for (let i = 0; k && i < u.n; i++) {
      const at = had.get(u.kind) ?? 0;
      for (const s of k.cost) {
        const n = Math.round(s.n * (1 + (k.dearer ?? 0) * at));
        out.push({ id: s.id, n: price === 1 || !n ? n : Math.max(1, Math.round(n * price)) });
      }
      had.set(u.kind, at + 1);
    }
  }
  return sum(out);
}
export const growSeconds = (g: GrowsDef, units: { kind: string; n: number }[]): number => units.reduce((n, u) => n + (kindOf(g, u.kind)?.seconds ?? 0) * u.n, 0);

/** Why a block may not be added. `ratio`: the tiers; `people`: a monument waits for the town to grow. */
export type GrowWhy = "locked" | "full" | "ratio" | "places" | "most" | "branch" | "branch_key" | "trades" | "asks" | "near" | "people";

/** What a building may still take: after what is grown (`done`) and the order `units`. */
export interface GrowRoom {
  /** Units in all, grown and ordered. */
  total: number;
  max: number;
  /** The tier of the next unit (none: no tiers, or the building is full). */
  tier?: GrowTier;
  /** `limit` 0: not at this size; `opens` is then the number of units in all from which it may be added. */
  kinds: { id: string; count: number; limit: number; locked: boolean; can: boolean; opens?: number; why?: GrowWhy; asks?: string[]; people?: { have: number; need: number } }[];
  /** Of a quarter with levels (quarterRoom.ts). `branches.key`: a new branch waits for a key block. */
  quarter?: {
    places: { used: number; max: number };
    branches?: { taken: string[]; open: string[]; max?: number; key?: boolean };
    trades?: { used: number; max: number };
    decor: number;
    rest: number;
  };
  /** The units of the kinds that work, and their limit for the next one (the tier sets one). */
  working?: { count: number; limit: number };
  /** Ids of the kinds that can be added next. */
  next: string[];
  /** The first unit of `units` that may not be there (`at`: its place, counting one by one). Absent: the order is valid. */
  refused?: { at: number; kind: string; why: "unknown" | GrowWhy; asks?: string[] };
}

const tierOf = (g: GrowsDef, unit: number) => g.tiers?.find((t) => t.upTo >= unit);

/** The units of `k` the yards there are allow (`perYard`): a storage place stays airy. */
const byYards = (g: GrowsDef, k: GrowKind, count: ReadonlyMap<string, number>) => {
  if (!k.perYard) return Infinity;
  const sum = (is: (q: GrowKind) => boolean) => g.kinds.reduce((n, q) => n + (is(q) ? count.get(q.id) ?? 0 : 0), 0);
  // the yards are shared by every kind they limit
  return k.perYard * (1 + sum((q) => isCourtTarget(q.target))) - sum((q) => !!q.perYard && q.id !== k.id);
};

/**
 * The tiers (growTypes.ts), unit by unit in the player's order. What is grown is never judged: a kind above its
 * limit (an older save) is only blocked until a tier allows it. `max`: the size its level allows (levels.ts, `sizeOf`).
 */
export function growRoom(g: GrowsDef, done: { kind: string; n: number }[], units: { kind: string; n: number }[] = [], unlocks: string[] = [], max = g.max, quarter?: RoomContext): GrowRoom {
  if (g.levels && quarter) return quarterRoom(g, done, units, unlocks, max, quarter);
  const count = new Map<string, number>();
  let total = 0, at = 0, refused: GrowRoom["refused"];
  const add = (kind: string, n: number) => (count.set(kind, (count.get(kind) ?? 0) + n), total += kindOf(g, kind)?.way ? 0 : n);
  for (const d of done) add(d.kind, d.n);
  const working = () => g.kinds.reduce((n, k) => n + (k.gives?.work ? count.get(k.id) ?? 0 : 0), 0);
  const locked = (k: GrowKind) => !!k.unlock && !unlocks.includes(k.unlock);
  for (const u of units) {
    for (let i = 0; i < u.n; i++, at++) {
      if (!refused) {
        const k = kindOf(g, u.kind), limit = k?.way ? k.most ?? WAY_MOST : Math.min(tierOf(g, total + 1)?.most[u.kind] ?? g.max, k ? byYards(g, k, count) : g.max);
        const alone = !k?.way && (count.get(u.kind) ?? 0) + 1 > (k?.most ?? Infinity);
        const crowd = !!k?.gives?.work && working() + 1 > (tierOf(g, total + 1)?.working ?? g.max);
        const why = !k ? "unknown" : locked(k) ? "locked" : !k.way && total + 1 > max ? "full" : alone ? "most" : (count.get(u.kind) ?? 0) + 1 > limit || crowd ? "ratio" : undefined;
        if (why) refused = { at, kind: u.kind, why };
      }
      add(u.kind, 1);
    }
  }
  const tier = total < g.max ? tierOf(g, total + 1) : undefined;
  const kinds = g.kinds.map((k) => {
    const n = count.get(k.id) ?? 0, limit = k.way ? k.most ?? WAY_MOST : Math.min(tier?.most[k.id] ?? g.max, byYards(g, k, count), k.most ?? g.max);
    let opens: number | undefined;
    if (limit === 0) {
      const i = g.tiers?.findIndex((t) => (t.most[k.id] ?? g.max) > 0) ?? -1;
      if (i > 0) opens = g.tiers![i - 1].upTo + 1;
    }
    const crowd = !!k.gives?.work && working() >= (tier?.working ?? g.max);
    return { id: k.id, count: n, limit, locked: locked(k), can: !locked(k) && (!!k.way || total < max) && n < limit && !crowd, ...(opens ? { opens } : {}) };
  });
  return { total, max, ...(tier ? { tier } : {}), ...(tier?.working !== undefined ? { working: { count: working(), limit: tier.working } } : {}), kinds, next: kinds.filter((k) => k.can && !kindOf(g, k.id)!.way).map((k) => k.id), ...(refused ? { refused } : {}) };
}

/** What is still to bring for the order (nothing without one), what its first units lack first. `waiting`: what lies at the input already. */
export function growMissing(rules: Rules, p: Placed, waiting: Stack[] = []): Stack[] {
  const g = growsOf(rules, p), o = p.grow?.order;
  // a save of before whose seconds run: paid as a whole, even if the price rose since
  if (!g || !o || (o.since !== undefined && !o.paid)) return [];
  const has = (id: string) => [...o.got, ...waiting].reduce((n, s) => n + (s.id === id ? s.n : 0), 0), all = unitsOf(o.units), paid = o.paid?.length ?? 0;
  return growCost(g, merged(all.slice(paid)), merged([...unitsOf(p.grow!.done), ...all.slice(0, paid)]), p.grow!.price).map((s) => ({ id: s.id, n: s.n - has(s.id) })).filter((s) => s.n > 0);
}

/** One unit of the order, for the window: what it costs and has, and how far its seconds are. */
export interface GrowStep {
  kind: string;
  state: "growing" | "paid" | "waits";
  cost: { id: string; n: number; has: number }[];
  seconds: number;
  /** Seconds done. */
  since: number;
}

/** The queue unit by unit: what was brought goes to the first ones. */
export function growQueue(rules: Rules, p: Placed): GrowStep[] {
  const g = growsOf(rules, p), o = p.grow?.order;
  if (!g || !o) return [];
  const pool = new Map(sum([...o.got, ...p.input]).map((s) => [s.id, s.n])), before = unitsOf(p.grow!.done), all = unitsOf(o.units);
  const paid = o.paid?.length ?? (o.since !== undefined ? all.length : 0);
  let time = o.since ?? 0;
  return all.map((kind, i) => {
    const cost = growCost(g, [{ kind, n: 1 }], merged([...before, ...all.slice(0, i)]), p.grow!.price).map((s) => {
      const has = i < paid ? s.n : Math.min(s.n, pool.get(s.id) ?? 0);
      if (i >= paid) pool.set(s.id, (pool.get(s.id) ?? 0) - has);
      return { ...s, has };
    });
    const seconds = kindOf(g, kind)?.seconds ?? 0, since = i < paid ? Math.min(seconds, time) : 0;
    time -= since;
    return { kind, state: i >= paid ? "waits" as const : i ? "paid" as const : "growing" as const, cost, seconds, since };
  });
}

/** A save of before: the pieces of an order paid as a whole are shared between its units. */
function settlePaid(g: GrowsDef, grow: GrowState): void {
  const o = grow.order!;
  if (o.paid) return;
  o.paid = [];
  if (o.since === undefined) return;
  const all = unitsOf(o.units);
  all.forEach((kind, i) => {
    const cost = growCost(g, [{ kind, n: 1 }], merged([...unitsOf(grow.done), ...all.slice(0, i)]), grow.price);
    o.paid!.push(cost.flatMap((s) => take(o, s.id, s.n)));
  });
}

/** Takes up to `n` pieces out of what was brought. */
function take(o: GrowOrder, id: string, n: number): Stack[] {
  const slot = o.got.find((s) => s.id === id), k = Math.min(n, slot?.n ?? 0);
  if (k > 0) o.got = o.got.flatMap((s) => s !== slot ? [s] : s.n > k ? [{ id, n: s.n - k }] : []);
  return k > 0 ? [{ id, n: k }] : [];
}

/** What was brought pays the units one after another, the first one first. */
function payUnits(g: GrowsDef, grow: GrowState): void {
  const o = grow.order!, all = unitsOf(o.units);
  for (let i = (o.paid ??= []).length; i < all.length; i++) {
    const cost = growCost(g, [{ kind: all[i], n: 1 }], merged([...unitsOf(grow.done), ...all.slice(0, i)]), grow.price);
    if (cost.some((s) => (o.got.find((x) => x.id === s.id)?.n ?? 0) < s.n)) return;
    o.paid = [...o.paid, cost.flatMap((s) => take(o, s.id, s.n))];
  }
}

/** The first unit is no longer in the order: the seconds that ran past its own are those of the next one. */
function shiftUnit(g: GrowsDef, o: GrowOrder): void {
  const [first, ...rest] = unitsOf(o.units);
  o.units = merged(rest);
  o.since = Math.max(0, (o.since ?? 0) - growSeconds(g, [{ kind: first, n: 1 }]));
  if (!o.paid?.length) delete o.since;
}

/** The order is over: what is left of its pieces comes back. */
function endOrder(c: Ctx, p: Placed): void {
  const o = p.grow!.order!;
  delete p.grow!.order;
  giveBack(c, p, [...o.got, ...o.paid?.flat() ?? []]);
}

/**
 * The researches as an order sees them: a kind closed since (or in an older save) keeps the units already ordered
 * (`was`), it only takes no more of them.
 */
function openFor(g: GrowsDef, unlocks: string[], was: readonly string[], next: readonly string[]): string[] {
  const n = (list: readonly string[], id: string) => list.filter((k) => k === id).length;
  const kept = g.kinds.filter((k) => k.unlock && was.includes(k.id) && g.kinds.every((q) => q.unlock !== k.unlock || n(next, q.id) <= n(was, q.id)));
  return [...unlocks, ...kept.map((k) => k.unlock!)];
}

/** Takes the first `n` units off the order with their price, then those the rules no longer allow without them. */
function dropUnits(c: Ctx, p: Placed, n: number): { kind: string; n: number }[] {
  const g = growsOf(c.rules, p)!, grow = p.grow!, o = grow.order!, all = unitsOf(o.units), gone = all.slice(0, n), back = o.paid?.slice(0, n).flat() ?? [];
  o.paid = o.paid?.slice(n);
  o.units = merged(all.slice(n));
  o.since = Math.max(0, (o.since ?? 0) - growSeconds(g, merged(gone)));
  for (;;) {
    const no = growRoom(g, grow.done, o.units, openFor(g, c.s.unlocks, all, unitsOf(o.units)), sizeOf(defOf(c.rules, p.build), p), roomContext(c.s, c.rules, p)).refused;
    if (!no) break;
    const left = unitsOf(o.units);
    gone.push(...left.splice(no.at, 1));
    back.push(...o.paid?.[no.at] ?? []);
    o.paid = o.paid?.filter((_, i) => i !== no.at);
    o.units = merged(left);
  }
  if (!o.paid?.length) delete o.since;
  // pieces brought for the units that left
  const need = growCost(g, merged(unitsOf(o.units).slice(o.paid?.length ?? 0)), merged([...unitsOf(grow.done), ...unitsOf(o.units).slice(0, o.paid?.length ?? 0)]), grow.price);
  for (const s of o.got) back.push(...take(o, s.id, s.n - (need.find((x) => x.id === s.id)?.n ?? 0)));
  if (!o.units.length) endOrder(c, p);
  giveBack(c, p, back);
  return merged(gone);
}

/** Into the bag, then into the reserves; `left`: what fits nowhere. */
export function stowStacks(c: Ctx, list: Stack[], but?: Placed): { left: Stack[] } {
  const left: Stack[] = [];
  for (const s of sum(list.filter((x) => x.n > 0))) {
    const r = add(c.s.inventory, c.rules.items, s.id, s.n);
    c.s.inventory = r.inv;
    let rest = r.left;
    for (const d of c.s.placed) {
      if (rest <= 0) break;
      if (d === but || !d.built || defOf(c.rules, d.build)?.role !== "depot") continue;
      const put = Math.min(rest, roomFor(c.rules, d, s.id)), slot = d.store.find((x) => x.id === s.id);
      if (put <= 0) continue;
      if (slot) slot.n += put;
      else d.store.push({ id: s.id, n: put });
      rest -= put;
    }
    if (s.n > rest) c.events.push({ type: "gain", item: s.id, n: s.n - rest });
    if (rest > 0) left.push({ id: s.id, n: rest });
  }
  return { left };
}

/** Gives pieces back when nobody can be refused: what fits nowhere lies at the building's input, for its next orders. */
export function giveBack(c: Ctx, p: Placed, list: Stack[]): void {
  for (const s of stowStacks(c, list).left) {
    const slot = p.input.find((x) => x.id === s.id);
    if (slot) slot.n += s.n;
    else p.input.push(s);
  }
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
  /** The level without the ground of the grown buildings: the map's, or that of the earthworks. Absent: `level`. */
  under?(x: number, y: number): number;
  /** Ground of a town or a village. */
  kept?(x: number, y: number): boolean;
  /** A seam: a quarter the mayor placed does not grow on it. */
  ore?(x: number, y: number): boolean;
}

/** What forbids a tile to a building. `lane`: the way to its door, `player`: they stand there. */
export type GrowCause = "building" | "path" | "canal" | "water" | "village" | "ore" | "steep" | "lane" | "player";

/** The land about a quarter that follows it (`GrowAsk.land`); undefined: it stands on one level, or there is no land to ask. */
function landAsk(land: GrowGround | undefined, g: GrowsDef, p: Placed): number[] | undefined {
  if (!land || !followsGround(g.config)) return undefined;
  const at = land.under ?? land.level;
  return quarterLand(g.reach, p.grow!.level, (dx, dy) => land.water(p.x + dx, p.y + dy) ? undefined : at(p.x + dx, p.y + dy));
}

/**
 * The tiles forbidden to building `id`, as "x,y" from its start tile, each with all that forbids it. Rocks and plants
 * do not: they go (`clearPlants`). `gate`: where the lane goes (absent: as the building has it; null: no lane).
 */
export function growCauses(s: GameState, rules: Rules, land: GrowGround | undefined, id: number, gate?: number | null, slope?: number[]): Map<string, GrowCause[]> {
  const out = new Map<string, GrowCause[]>(), p = placedOf(s, id), g = p && growsOf(rules, p);
  if (!p?.grow || !g) return out;
  const own = new Set(p.cells.map((c) => tileKey(c.x, c.y))), base = new Set(baseCells(p).map((c) => tileKey(c.x, c.y)));
  // built on by another: not by this building, nor by a part of it
  const built = builtTiles(s.placed), mine = new Set([id, ...s.placed.flatMap((q) => q.part?.of === id ? [q.id] : [])]);
  const taken = { has: (k: string) => !!built.get(k)?.some((o) => !mine.has(o)) };
  const village = villageKeep(s, rules), me = s.player && tileKey(Math.floor(s.player.x), Math.floor(s.player.y));
  // there is always a way to the door
  const lane = new Set(gate === null ? [] : laneOf(p, g.reach, gate));
  const ground = slope ?? landAsk(land, g, p), climbs = ground && tooSteep(ground, g.reach);
  // a camp of miners is there for the seams: its mines stand on them (`seatOf`)
  const digs = g.kinds.some((k) => k.near === "ore");
  const steep = (x: number, y: number) => climbs ? climbs(x - p.x, y - p.y) : Math.abs(land!.level(x, y) - p.grow!.level) > GROW_GAP;
  for (let dx = -g.reach; dx <= g.reach; dx++) {
    for (let dy = -g.reach; dy <= g.reach; dy++) {
      const x = p.x + dx, y = p.y + dy, k = tileKey(x, y);
      if (base.has(k)) continue;
      const why: GrowCause[] = [];
      // the mayor keeps a tile between his quarters and what stands, but for the way in (cityMayor/join.ts), and off the seams
      const edge = !!p.gift?.site && !own.has(k), beside = (is: (k: string) => boolean) => edge && SIDES.some(([a, b]) => is(tileKey(x + a, y + b)));
      if (taken.has(k) || beside((n) => taken.has(n))) why.push("building");
      if (lane.has(`${dx},${dy}`)) why.push("lane");
      if (s.paths[k] || beside((n) => !!s.paths[n])) why.push("path");
      if (edge && !digs && land?.ore?.(x, y)) why.push("ore");
      if (s.canals?.[k] !== undefined || s.banks?.[k] !== undefined) why.push("canal");
      else if (land?.water(x, y)) why.push("water");
      if (village(x, y) || land?.kept?.(x, y)) why.push("village");
      if (k === me) why.push("player");
      if (land && !own.has(k) && steep(x, y)) why.push("steep");
      if (why.length) out.set(`${dx},${dy}`, why);
    }
  }
  return out;
}

/**
 * The tiles forbidden to building `id`: what the generator may not use. Not the one the player stands on: the page
 * moves them off what grows, and a piece tried while they were elsewhere must not fail because they walked there.
 */
export const growBlocked = (s: GameState, rules: Rules, land: GrowGround | undefined, id: number, gate?: number | null): string[] =>
  [...growCauses(s, rules, land, id, gate)].flatMap(([k, why]) => why.some((w) => w !== "player") ? [k] : []);

/** A short print of the ground an ask was made of. */
const groundPrint = (ask: GrowAsk): number => [...`${ask.blocked.join(";")}|${ask.roads?.join(";") ?? ""}|${ask.land?.join() ?? ""}`].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) | 0, -2128831035);

/** A start that found no room is asked again when the ground round it has changed; looked at every few seconds. */
function askStart(c: Ctx, p: Placed, dt: number): void {
  const o = p.grow!.order!;
  if (o.asked && Math.floor(c.s.time / 5) === Math.floor((c.s.time - dt) / 5)) return;
  const ask = askOf(c, p), ground = groundPrint(ask);
  if (o.asked && o.ground === ground) return;
  o.asked = true, o.ground = ground;
  c.events.push({ type: "growReady", id: p.id, ask });
}

/** The village paths a building at `p` may come by. */
export function roadsOf(s: GameState, p: Pick<Placed, "x" | "y">, reach: number): { roads?: string[] } {
  const { x, y } = pathPoints(s.paths), roads: string[] = [];
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - p.x, dy = y[i] - p.y;
    if (Math.abs(dx) <= reach + 1 && Math.abs(dy) <= reach + 1) roads.push(`${dx},${dy}`);
  }
  return roads.length ? { roads } : {};
}

/** Units as the generator takes them. A kind the building no longer grows aims at nothing. */
export const askUnits = (g: GrowsDef, kinds: readonly string[]): GrowAsk["units"] =>
  kinds.map((id) => {
    const k = kindOf(g, id);
    return { target: k?.target ?? "", bias: k?.bias ?? "radial", targetFirst: !!k?.targetFirst, steps: k?.steps ?? 0, ...(k?.group ? { group: k.group } : {}), ...(k?.way ? { way: k.way } : {}) };
  });

/** What will be asked for the first unit of the order, before it is paid: for the page, to mark the ground. Null: nothing to come. */
export function nextAsk(s: GameState, rules: Rules, land: GrowGround | undefined, p: Placed): GrowAsk | null {
  if (!p.grow?.order?.units.length || !p.grow.grown.length || !growsOf(rules, p)) return null;
  return askOf({ s, rules, view: land && { growLand: () => land } } as unknown as Ctx, p);
}

/** What the generator is asked for the first unit of the order of `p`. */
export function askOf(c: Ctx, p: Placed): GrowAsk {
  const g = growsOf(c.rules, p)!, grow = p.grow!, first = grow.order?.units[0];
  const units = first ? askUnits(g, [first.kind]) : [];
  // a new building: the lane is told apart, for one that starts with its own gate
  const { causes, ...ground } = askGround(c.s, c.rules, c.view?.growLand?.(c.s), p, grow.grown.length ? undefined : null);
  // a mine stands on its deposit, a block of water on the shore: they grow that way, whatever the flag of the player says
  const { seams, on: ores, shore } = seatOf(c.s, c.rules, c.view, p, g, first && kindOf(g, first.kind));
  const blocked = [...causes].flatMap(([k, why]) => why.some((w) => w !== "player") ? [k] : []), shut = new Set(blocked);
  // a deposit that something else forbids (a slope, a path, a building) is no place for a mine
  const on = ores?.filter((k) => !shut.has(k)), toward = (on ?? shore)?.[0];
  return {
    config: g.config,
    seed: grow.seed,
    ...(grow.grown.length ? { from: fromOf(grow) } : {}),
    units,
    blocked: [...blocked, ...seams ?? []],
    ...(on ? { on } : {}),
    ...(shore ? { shore } : {}),
    ...(grow.grown.length ? {} : { lane: laneOf(p, g.reach), footprint: baseCells(p).map((c) => `${c.x - p.x},${c.y - p.y}`) }),
    ...ground,
    ...(toward ? { flag: toward.split(",").map(Number) as [number, number] } : {}),
  };
}

/** What stands, as the generator is given it. */
export const fromOf = (grow: GrowState): NonNullable<GrowAsk["from"]> =>
  ({ names: grow.names, grown: grow.grown, done: grow.done, closed: grow.closed, ...(grow.relief ? { relief: grow.relief } : {}) });

/** All an ask says of the place of `p`, but its forbidden tiles, given with what forbids them. */
export function askGround(s: GameState, rules: Rules, land: GrowGround | undefined, p: Placed, gate?: number | null): { causes: Map<string, GrowCause[]> } & Pick<GrowAsk, "roads" | "reach" | "land" | "flag" | "ways"> {
  const g = growsOf(rules, p)!, slope = landAsk(land, g, p);
  return {
    causes: growCauses(s, rules, land, p.id, gate, slope),
    ...roadsOf(s, p, g.reach),
    reach: g.reach,
    ...(slope?.some((v) => v && v !== NO_GROUND) ? { land: slope } : {}),
    ...flagAsk(p),
    ...(followsGround(g.config) ? { ways: waysOf(g, counted(g, p.grow!.done)) } : {}),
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

/** What would be asked next for a building not placed yet, whose start at `at` got this `answer`: its first unit of `kind`. */
export function firstAsk(s: GameState, rules: Rules, view: WorldView, build: string, at: Point, answer: GrowAnswer & { ok: true }, kind: string): GrowAsk {
  const id = s.nextId, { names, grown, closed, relief, gate } = answer, level = view.growLand?.(s).level(at.x, at.y) ?? 0;
  const cells = [at, ...[...grown, ...closed].flatMap(([x, y]) => x || y ? [{ x: at.x + x, y: at.y + y }] : [])];
  const grow: GrowState = { ...newGrow((s.seed + id * 7919) >>> 0, level, 1), names, grown, closed, ...(relief?.some((n) => n) ? { relief } : {}), ...(gate !== undefined ? { gate } : {}), order: { units: [{ kind, n: 1 }] } as GrowState["order"] };
  const p = { id, build, x: at.x, y: at.y, r: 0, cells, grow } as Placed;
  return askOf({ s: { ...s, placed: [...s.placed, p] }, rules, view } as unknown as Ctx, p);
}

/** The pieces brought to the input pay the order unit by unit; the seconds of the first one run, then the page is asked for it alone. */
export function stepGrow(c: Ctx, dt: number): void {
  // how many work at each part (nobody takes a place during this step): only a part with too many looks for whom to send away
  const crews = new Map<number, number>();
  for (const z of c.s.citizens) if (z.job !== null) crews.set(z.job, (crews.get(z.job) ?? 0) + 1);
  for (const p of c.s.placed) {
    if (p.part) tune(c, p, crews.get(p.id) ?? 0);
    // a post with too little around counts again now and then: the camp's nursery may have planted since
    if (p.part && p.supply !== null && c.s.planted && Math.floor(c.s.time / 5) !== Math.floor((c.s.time - dt) / 5)) {
      const need = extractorOf(defOf(c.rules, p.build), p)?.need ?? 0;
      if (p.supply < need) resupply(c, p);
    }
    const g = p.grow && p.built ? growsOf(c.rules, p) : undefined;
    if (!g) continue;
    const grow = p.grow!;
    setShares(c, p);
    if (grow.redo) {
      stepRedo(c, p);
      continue;
    }
    // a save of before, whose rocks and trees still lie under it
    if (grow.grown.length && !grow.cleared && c.view?.near) clearPlants(c, p);
    if (grow.cut && !grow.order?.asked && !grow.cut.after) stepCut(c, p, dt);
    // a building just finished grows its start: an order of nothing
    if (!grow.order && !grow.grown.length) grow.order = { units: [], got: [] };
    const o = grow.order;
    if (!o) continue;
    if (!o.units.length) {
      if (grow.grown.length) endOrder(c, p);
      else askStart(c, p, dt);
      continue;
    }
    settlePaid(g, grow);
    if (o.units.some((u) => !kindOf(g, u.kind))) {
      // a save ordered what the building no longer grows: it is taken out, its pieces given back
      const all = unitsOf(o.units), known = all.filter((k) => kindOf(g, k)), had = o.paid!;
      const back = had.filter((_, i) => !kindOf(g, all[i])).flat();
      if (!kindOf(g, all[0])) delete o.asked, had.length > 1 ? o.since = 0 : delete o.since;
      o.paid = had.filter((_, i) => kindOf(g, all[i]));
      o.units = merged(known);
      if (!o.paid.length) delete o.since;
      if (!known.length) {
        endOrder(c, p);
        giveBack(c, p, back);
        continue;
      }
      const need = growCost(g, merged(known.slice(o.paid.length)), merged([...unitsOf(grow.done), ...known.slice(0, o.paid.length)]), grow.price);
      for (const s of o.got) back.push(...take(o, s.id, s.n - (need.find((x) => x.id === s.id)?.n ?? 0)));
      giveBack(c, p, back);
    }
    // a reserve serves its own order first, but for what it is told to keep
    for (const want of growMissing(c.rules, p, p.input)) {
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
    payUnits(g, grow);
    if (!o.paid!.length) continue;
    // the seconds of the paid units, one after another: with no page to grow them they are not lost
    o.since = Math.min(growSeconds(g, merged(unitsOf(o.units).slice(0, o.paid!.length))), (o.since ?? 0) + dt);
    if (o.asked || (grow.cut && !grow.cut.after) || o.since < growSeconds(g, [{ kind: o.units[0].kind, n: 1 }])) continue;
    o.asked = true;
    c.events.push({ type: "growReady", id: p.id, ask: askOf(c, p) });
  }
}

/** What the state changes of its prices and of its room, kept on it for those that have no state (`growCost`, `capacityOf`). */
function setShares(c: Ctx, p: Placed): void {
  const grow = p.grow!, price = priceFactor(c.s, c.rules), room = capacityFactor(c.s, c.rules, p);
  if (price !== 1) grow.price = price;
  else delete grow.price;
  if (room !== 1) grow.room = room;
  else delete grow.room;
}

/** The unit that grows now, which nothing takes out of the order. */
export const heldOf = (o: GrowOrder | undefined): string | undefined => o?.paid?.length || o?.since !== undefined || o?.asked ? o.units[0]?.kind : undefined;

/** What the building will have once the unit that grows is there and those to take back are gone: what the rules judge. */
export function settledOf(p: Placed): string[] {
  const held = heldOf(p.grow!.order), all = [...unitsOf(p.grow!.done), ...held ? [held] : []];
  const gone = new Set(p.grow!.cut?.units);
  return all.filter((_, i) => !gone.has(i));
}

/** The refusal of an order, in the words of its reason. */
function refuse(c: Ctx, g: GrowsDef, no: NonNullable<GrowRoom["refused"]>, had: { kind: string; n: number }[], rest: string[], max: number, open: string[], at?: RoomContext): never {
  const k = kindOf(g, no.kind)!, before = merged(rest.slice(0, no.at)), named = (ids: string[]) => ids.map((id) => `« ${kindOf(g, id)?.name ?? id} »`).join(" ou ");
  if (no.why === "locked") throw new Refusal("grow_locked", { name: k.name, need: unlockOf(c.rules, k.unlock!)?.name ?? k.unlock! });
  if (no.why === "full") throw new Refusal(max < g.max ? "grow_level" : "grow_full", { n: max });
  if (no.why === "near") throw new Refusal(k.near === "water" ? "grow_near_water" : "grow_near_ore", { name: k.name });
  if (no.why !== "ratio") {
    // the counts as they were just before the refused unit
    const q = growRoom(g, had, before, open, max, at).quarter, branch = k.branch ? (g.family && at?.settings.branches[g.family]?.[k.branch]) || k.branch : "";
    throw new Refusal(`grow_${no.why}`, {
      name: k.name, branch, used: q?.places.used ?? 0, max: q?.places.max ?? max, n: q?.trades?.used ?? 0,
      asks: (no.asks ?? []).map((n) => `« ${n} »`).join(" ou "), keys: named(g.kinds.filter((x) => x.opens === "branch").map((x) => x.id)),
    });
  }
  // what could stand at that place instead
  const can = growRoom(g, had, before, c.s.unlocks, max).next;
  // in the first tier, with one kind only to begin with, it is said so
  const start = can.length === 1 && no.at + had.reduce((n, d) => n + d.n, 0) < (g.tiers?.[0].upTo ?? 0);
  // nothing may stand there before more pieces are researched: name the first of them
  const shut = can.length ? undefined : g.kinds.find((x) => x.unlock && !c.s.unlocks.includes(x.unlock));
  if (shut) throw new Refusal("grow_locked", { name: shut.name, need: unlockOf(c.rules, shut.unlock!)?.name ?? shut.unlock! });
  throw new Refusal(start ? "grow_start" : "grow_ratio", { kinds: named(can) });
}

/**
 * The action `growOrder`: the whole order anew, in the player's order (edit, remove a unit, reorder; none: cancel). The
 * unit that grows stays its first one, whatever is asked. What was brought and is no longer needed is given back.
 */
export function growOrder(c: Ctx, id: number, units: { kind: string; n: number }[]): void {
  const p = placedOf(c.s, id), g = p && growsOf(c.rules, p);
  if (!p?.grow || !g || !p.built || !Array.isArray(units)) throw new Refusal("unknown");
  if (!p.grow.grown.length && !p.grow.order?.asked) throw new Refusal("grow_busy"); // its start is not there yet
  for (const u of units) {
    if (!kindOf(g, u?.kind) || !Number.isInteger(u.n) || u.n < 1) throw new Refusal("unknown");
    if (u.n > g.max) throw new Refusal("grow_full", { n: g.max });
  }
  setShares(c, p);
  const o = p.grow.order;
  if (o) settlePaid(g, p.grow);
  const held = heldOf(o), rest = unitsOf(units);
  if (held && rest[0] === held) rest.shift();
  const next = merged(rest), had = merged(settledOf(p)), max = sizeOf(defOf(c.rules, p.build), p);
  const was = unitsOf(o?.units ?? []).slice(held ? 1 : 0), open = openFor(g, c.s.unlocks, was, rest);
  const at = roomContext(c.s, c.rules, p, c.view), near = at?.near;
  // what was ordered already is not judged again on the land round it
  if (at && near) at.near = (k) => was.includes(k.id) || near(k);
  const no = growRoom(g, had, next, open, max, at).refused;
  if (no) refuse(c, g, no, had, rest, max, open, at);
  // a monument starts only in a town large enough
  for (const k of g.kinds) {
    const short = rest.includes(k.id) && !was.includes(k.id) ? at?.short?.(k) : undefined;
    if (short) throw new Refusal("grow_people", { name: k.name, ...short });
  }
  const paid = held ? o!.paid!.slice(0, 1) : [];
  // the units paid ahead are paid again in their new order, from the same pieces
  let got = o ? sum([...o.got, ...o.paid!.slice(paid.length).flat()]) : [];
  const all = [...held ? [held] : [], ...rest];
  const cost = growCost(g, next, held ? [...p.grow.done, { kind: held, n: 1 }] : p.grow.done, p.grow.price), back: Stack[] = [];
  got = got.flatMap((s) => {
    const n = Math.min(s.n, cost.find((x) => x.id === s.id)?.n ?? 0);
    if (s.n > n) back.push({ id: s.id, n: s.n - n });
    return n > 0 ? [{ id: s.id, n }] : [];
  });
  if (!all.length) delete p.grow.order;
  else {
    p.grow.order = { units: merged(all), got, ...(paid.length ? { paid } : {}), ...(o?.since !== undefined && held ? { since: o.since } : {}), ...(o?.asked && held ? { asked: true as const } : {}) };
    if (held) payUnits(g, p.grow);
  }
  const { left } = stowStacks(c, back);
  if (left.length) throw new Refusal("bag_full");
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

export const where = (p: Placed, cells: GrowCell[]): Point[] => cells.map((k) => ({ x: p.x + k[0], y: p.y + k[1] }));

/** Is this answer one the building can take? `free`: what stood may have moved (a unit taken out). */
export function fits(c: Ctx, p: Placed, a: GrowAnswer & { ok: true }, free = false): boolean {
  const g = growsOf(c.rules, p)!, grow = p.grow!;
  if (!Array.isArray(a.names) || !a.names.every((n) => typeof n === "string") || !Array.isArray(a.grown) || !Array.isArray(a.closed)) return false;
  const cell = (k: GrowCell) => Array.isArray(k) && k.length === 5 && k.every(Number.isInteger) && k[2] >= 0 && k[2] < a.names.length && Math.abs(k[0]) <= g.reach && Math.abs(k[1]) <= g.reach;
  if (!a.grown.every(cell) || !a.closed.every(cell) || !a.grown.length) return false;
  if (a.relief && (!Array.isArray(a.relief) || a.relief.length !== a.grown.length + a.closed.length || !a.relief.every((n) => Number.isInteger(n)))) return false;
  // what stood stays, as it was
  const same = (k: GrowCell, i: number) => {
    const n = a.grown[i];
    return !!n && n[0] === k[0] && n[1] === k[1] && a.names[n[2]] === grow.names[k[2]] && n[3] === k[3] && n[4] === k[4] && (a.relief?.[i] ?? 0) === (grow.relief?.[i] ?? 0);
  };
  if ((!free && !grow.grown.every(same)) || !Array.isArray(a.steps)) return false;
  const no = new Set(growBlocked(c.s, c.rules, c.view?.growLand?.(c.s), p.id, grow.grown.length ? undefined : a.gate));
  return [...a.grown, ...a.closed].every((k) => !no.has(`${k[0]},${k[1]}`));
}

/** The building at a tile: the part that holds it, else the building itself. */
export function buildingAt(s: GameState, x: number, y: number): Placed | undefined {
  const here = s.placed.filter((p) => p.cells.some((k) => k.x === x && k.y === y));
  return here.find((p) => p.part) ?? here[0];
}

/** Keeps what a part gets from its building as the rules say it now. */
function tune(c: Ctx, p: Placed, crew = Infinity): void {
  const of = placedOf(c.s, p.part!.of), g = of && growsOf(c.rules, of), w = g && kindOf(g, p.part!.kind)?.gives?.work, more = p.part!.n - 1;
  // a kind the building no longer grows (the relay of the first depot): its part stands, nobody works there
  if (g && !kindOf(g, p.part!.kind)) p.part!.porters = 0, p.conf = { ...p.conf, off: true };
  if (!w) return;
  // a table that was worked by hand when it grew (an older save) is taken over by the workers
  if (w.worked && p.build === w.build) p.build = partBuild(c.rules, of!.build, p.part!.kind, w.build);
  if (w.porters) p.part!.porters = w.porters * p.part!.n;
  else delete p.part!.porters;
  keepPlots(c, of!, g!, p);
  if (w.radius && more) p.part!.radius = w.radius * more;
  else delete p.part!.radius;
  reachWild(c, g!, p);
  reachPlots(c, of!, g!, p);
  reachDeposits(c, of!, g!, p);
  trim(c, p, crew);
}

/** More people, or a higher number, than the part has places (an older save): the number comes down, they are free. */
function trim(c: Ctx, p: Placed, crew = Infinity): void {
  const places = placesOf(defOf(c.rules, p.build)!, p);
  // all the places is what a part has when no number is given
  if (p.conf?.crew !== undefined && p.conf.crew > places) {
    delete p.conf.crew;
    if (!Object.keys(p.conf).length) delete p.conf;
  }
  if (crew > places) dismiss(c, p, places);
}

/** Of the tiles of a plantation's units, those sown: the yards are drawn over (`Plot`), not the house that came with them. */
export function sown(g: GrowState, cells: [number, number][]): [number, number][] {
  const yards = new Set(g.closed.filter((c) => /Plot\d+$/.test(g.names[c[2]])).map((c) => tileKey(c[0], c[1])));
  return yards.size ? cells.filter(([x, y]) => yards.has(tileKey(x, y))) : cells;
}

/**
 * A part that sows on its own tiles (a field: a planter whose kind has `gives.grove`): they are plantations of the
 * building, as those a nursery is given. A farm grown before it was so gets them here.
 */
function keepPlots(c: Ctx, of: Placed, g: GrowsDef, p: Placed): void {
  if (!kindOf(g, p.part!.kind)?.gives?.grove) return;
  const had = new Set(groveOf(of).map((t) => tileKey(t.x, t.y)));
  const more = sown(of.grow!, p.cells.filter((t) => !had.has(tileKey(t.x, t.y))).map((t): [number, number] => [t.x - of.x, t.y - of.y]));
  if (more.length) of.grow!.grove = [...of.grow!.grove ?? [], ...more];
}

/** A mine reaches from where it stands to the deposits that made it possible, as many as it needs. */
function reachDeposits(c: Ctx, of: Placed, g: GrowsDef, p: Placed): void {
  const k = kindOf(g, p.part!.kind), ex = defOf(c.rules, p.build)?.extractor;
  if (k?.near !== "ore" || !ex || !c.view) return;
  const mid = centerOf(p), gaps = (nearSpots(c.s, c.rules, c.view, of, g.reach, k) ?? []).map((t) => Math.hypot(t.x - mid.x, t.y - mid.y)).sort((a, b) => a - b);
  const far = Math.ceil((gaps[Math.min(ex.need, gaps.length) - 1] ?? 0) - ex.radius);
  if (far > (p.part!.radius ?? 0)) p.part!.radius = far;
}

/** The posts of the harvest camp stand among its houses and groves, where nothing wild is left: each reaches so many tiles more. */
const AMID: Readonly<Record<string, number>> = { grow_harvest1: 6 };
function reachWild(c: Ctx, g: GrowsDef, p: Placed): void {
  const more = AMID[g.config];
  if (more && defOf(c.rules, p.build)?.extractor) p.part!.radius = (p.part!.radius ?? 0) + more;
}

/** A post of the building reaches every tile its plantations grow what it takes on (the reaper its fields). */
function reachPlots(c: Ctx, of: Placed, g: GrowsDef, p: Placed): void {
  const ex = defOf(c.rules, p.build)?.extractor, plots = ex ? groveOf(of) : [];
  if (!ex || !plots.length) return;
  // a field sows what the post takes on; a grove is sown by a kind of its own, the nursery
  const sows = (k: GrowKind) => k.gives?.work && defOf(c.rules, k.gives.work.build)?.planter;
  const reaped = g.kinds.some((k) => k.gives?.grove && sows(k) && sows(k)!.item === ex.item) ||
    g.kinds.some((k) => k.gives?.grove && !k.gives.work) && g.kinds.some((k) => { const pl = sows(k); return !!pl && givesItem(harvestRuleFor(c.rules, pl.sheet, pl.label), ex.item); });
  if (!reaped) return;
  const mid = centerOf(p), far = Math.ceil(Math.max(...plots.map((t) => Math.hypot(t.x - mid.x, t.y - mid.y)))) - ex!.radius;
  if (far > (p.part!.radius ?? 0)) p.part!.radius = far;
}

/**
 * The zone of a part, for the page (zones.ts). `units`: an order being made, `next` is the radius once it is grown.
 */
export function partReach(s: GameState, rules: Rules, part: Placed, units: { kind: string; n: number }[] = []): { x: number; y: number; radius: number; next: number; tiles?: Point[] } | null {
  const zone = zoneAt(s, rules, part), of = part.part && placedOf(s, part.part.of);
  if (!zone) return null;
  const more = of && !zone.tiles ? (kindOf(growsOf(rules, of)!, part.part!.kind)?.gives?.work?.radius ?? 0) * units.reduce((n, u) => n + (u.kind === part.part!.kind ? u.n : 0), 0) : 0;
  // a part not tuned yet has not got its reach past the camp: it comes with the order
  const past = more && !part.part!.radius ? AMID[growsOf(rules, of!)!.config] ?? 0 : 0;
  return { ...zone.mid, radius: zone.radius, next: zone.radius + more + (extractorOf(defOf(rules, part.build), part) ? past : 0), ...(zone.tiles ? { tiles: zone.tiles } : {}) };
}

/** A post's plants are counted round its middle; with too few it stands all the same (and says so). */
function resupply(c: Ctx, p: Placed): void {
  const ex = extractorOf(defOf(c.rules, p.build), p);
  if (ex && c.view?.near) p.supply = supplyAround(c.s, c.rules, c.view, ex, centerOf(p));
}

/**
 * A unit that works: the first of a kind opens a part (a building of its own, on the tiles it grew), the next ones
 * raise it and add their tiles.
 */
function openPart(c: Ctx, p: Placed, kind: string, tiles: GrowCell[]): void {
  const work = kindOf(growsOf(c.rules, p)!, kind)?.gives?.work, cells = where(p, tiles);
  if (work && cells.length) {
    let q = c.s.placed.find((q) => q.part?.of === p.id && q.part.kind === kind);
    if (q) {
      q.part!.n++;
      q.cells = [...q.cells, ...cells];
    } else {
      q = { id: c.s.nextId++, build: partBuild(c.rules, p.build, kind, work.build), part: { of: p.id, kind, n: 1 }, x: cells[0].x, y: cells[0].y, r: p.r, cells, age: c.s.age, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...(defOf(c.rules, work.build)?.herd ? { heads: 0 } : {}) }; // a pen starts empty, as one placed alone
      // a monument is a site of its own: its first stage came with the block
      if (defOf(c.rules, q.build)?.stages?.length) Object.assign(q, { built: false, progress: 0, stage: 1, ...(p.grow!.price ? { costFactor: p.grow!.price } : {}) });
      startLimit(c.rules, q);
      c.s.placed.push(q);
    }
    c.events.push(q.part!.n === 1 ? { type: "partOpened", id: q.id, of: p.id, kind } : { type: "partGrown", id: q.id, of: p.id, kind, n: q.part!.n });
  }
  tuneParts(c, p);
}

/** Every part of the building gets again what its units give it. */
export function tuneParts(c: Ctx, p: Placed): void {
  for (const q of c.s.placed) if (q.part?.of === p.id) tune(c, q), resupply(c, q);
  shareHands(c, p);
}

/** The places of its halls go to the workshops that ask for more people than they have places; what is left is offered to each. */
export function shareHands(c: Ctx, p: Placed): void {
  const g = growsOf(c.rules, p), shops = c.s.placed.filter((q) => q.part?.of === p.id && defOf(c.rules, q.build)?.workshop);
  let left = (p.grow?.done ?? []).reduce((n, d) => n + d.n * (g && kindOf(g, d.kind)?.gives?.hands || 0), 0);
  const used = shops.map((q) => {
    const n = Math.min(left, Math.max(0, (q.conf?.crew ?? 0) - q.part!.n));
    left -= n;
    return n;
  });
  shops.forEach((q, i) => {
    if (used[i] + left) q.part!.hands = used[i] + left;
    else delete q.part!.hands;
    trim(c, q);
  });
}

/** The action `grown`: the generator's answer to the `growReady` of building `id`: one unit of its order, or one taken out. */
export function grown(c: Ctx, id: number, answer: GrowAnswer): void {
  const p = placedOf(c.s, id), o = p?.grow?.order;
  if (p?.grow?.redo && p.grow.asked) return redoDone(c, p, answer);
  if (p?.grow?.cut?.asked) return cutDone(c, p, answer);
  if (!p?.grow || !o?.asked) throw new Refusal("unknown");
  const defs = growsOf(c.rules, p)!, unit = o.units[0]?.kind;
  delete o.asked;
  if (p.grow.cut) delete p.grow.cut.after;
  if (!answer?.ok || !fits(c, p, answer) || (unit && !answer.steps.length)) {
    const why = answer && !answer.ok ? answer.why : "no_room";
    if (p.grow.was) return turnBack(c, p, why === "no_room");
    // a start that fails keeps its empty order: asked again once the ground has changed (askStart), not at every step
    if (!unit) o.asked = true, o.got = [];
    // the unit leaves the order with its price, and those that needed it; the others go on
    else c.events.push({ type: "growFailed", id, why, units: dropUnits(c, p, why === "config" ? unitsOf(o.units).length : 1) });
    return;
  }
  const g = p.grow, sat = g.grown.length ? grownSeats(c.rules, p) : [];
  if (!g.grown.length && answer.gate !== undefined && SIDES[answer.gate]) g.gate = answer.gate;
  takeTiles(c, p, answer);
  if (unit) {
    const paid = o.paid?.shift() ?? [], used = growCost(defs, [{ kind: unit, n: 1 }], g.done, g.price);
    // a saved order may have been paid at an older price
    giveBack(c, p, paid.map((x) => ({ id: x.id, n: x.n - (used.find((y) => y.id === x.id)?.n ?? 0) })));
    // nobody paid it: the mayor gave it (gift.ts)
    if (!paid.length && used.length) addGift(p, unit);
    g.done = merged([...unitsOf(g.done), unit]);
    // the count of a building grown before there was one covers its last units only
    g.tiles = [...g.tiles ?? [], answer.steps.length];
    shiftUnit(defs, o);
    const cells = answer.steps.map((t): [number, number] => [t.cell[0], t.cell[1]]);
    if (kindOf(defs, unit)?.gives?.grove) g.grove = [...g.grove ?? [], ...sown(g, cells)];
    // where people will sit: the first tile of each unit (the older units first, as read from their tiles)
    if (kindOf(defs, unit)?.seats) g.seats = [...sat, [unit, ...cells[0]]];
    else if (g.seats) g.seats = sat;
  }
  if (!o.units.length) endOrder(c, p);
  clearPlants(c, p);
  if (unit) openPart(c, p, unit, answer.steps.map((t) => t.cell)), turned(c, p);
  else orderFirst(p, defs);
  c.events.push({ type: "grown", id, refunded: [] });
}

/** The tiles of an answer are the building's from now on. */
export function takeTiles(c: Ctx, p: Placed, answer: GrowAnswer & { ok: true }): void {
  const g = p.grow!, base = baseCells(p);
  g.base = base.length;
  g.names = [...answer.names];
  g.grown = answer.grown.map((k) => [...k] as GrowCell);
  g.closed = answer.closed.map((k) => [...k] as GrowCell);
  if (answer.relief?.some((n) => n)) g.relief = [...answer.relief];
  else delete g.relief;
  setCells(p, base);
  courtsChanged(c, p);
}

/** The ground a building holds: its first tiles, and all its growth covers now. */
export function setCells(p: Placed, base = baseCells(p)): void {
  const g = p.grow!, own = new Set(base.map((k) => tileKey(k.x, k.y))), cells = [...base];
  for (const t of where(p, [...g.grown, ...g.closed])) {
    const k = tileKey(t.x, t.y);
    if (!own.has(k)) own.add(k), cells.push(t);
  }
  p.cells = cells;
}

/**
 * What stood where the building now is, is gone: the rocks, trees and bushes of the wild for good (nothing is given, and
 * they do not come back when a piece is taken down), what a nursery planted too, but on its plantations. A seam of ore
 * stays under the floor, for the mines around.
 */
export function clearPlants(c: Ctx, p: Placed): void {
  clearGround(c.s, c.view, p.cells, new Set(groveOf(p).map((t) => tileKey(t.x, t.y))));
  if (c.view?.near) p.grow!.cleared = true;
}

/** The tiles a growing building keeps for trees: its nursery plants there and nowhere else. */
export const groveOf = (p: Placed): Point[] => (p.grow?.grove ?? []).map(([x, y]) => ({ x: p.x + x, y: p.y + y }));

/** What a growing building took besides its own cost: given back when it is dismantled. */
export function growSpent(rules: Rules, p: Placed): Stack[] {
  const g = growsOf(rules, p);
  return g && p.grow ? sum([...lessGift(g, p.gift, growCost(g, p.grow.done, [], p.grow.price)), ...p.grow.order?.got ?? [], ...p.grow.order?.paid?.flat() ?? []]) : [];
}
