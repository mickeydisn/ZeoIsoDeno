/**
 * Units taken back from a growing building, as many at once as the player chose.
 *
 *   growRemove -> judged by the rules on what is left at the end: it must be a building the player could have ordered
 *   (`restWhy`), with beds for those who live there and still what the order needs -> `GrowState.cut`
 *   -> after the unit that grows, before the next one: the page takes the tiles out (generator, grow/shrink.ts)
 *   -> `grown`: people, goods and pieces go elsewhere, the ground is free. No room for the goods: it waits, all stays.
 *
 * Pure.
 */
import { type Gift, giftWithout, lessGift } from "./gift.ts";
import { placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { isCourtTarget } from "./types.ts";
import type { GrowAnswer, GrowAsk, GrowsDef } from "./types.ts";
import { isFreeKind } from "./free.ts";
import { clearPlants, fits, takeTiles, tuneParts, where } from "./parts.ts";
import { lodgedAt } from "../people/homes.ts";
import { nameOf } from "../rules/lookup.ts";
import { type RoomContext, roomContext } from "../quarters/room.ts";
import { grownSeats } from "../people/seats.ts";
import { roomFor, stacksTotal } from "../goods/stacks.ts";
import { bedsByKind, dwellerOf } from "../people/dwellers.ts";
import type { Dweller, GameState, Placed, Rules, Stack } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { release } from "../people/leaving.ts";
import { routeBetween } from "../roads/links.ts";
import { stockTotal } from "../goods/piles.ts";
import { capacityOf, sizeOf } from "../sites/levels.ts";
import { defOf, growCost, growsOf, kindOf, merged, unitsOf } from "./lookup.ts";
import { growRoom } from "./room.ts";
import { giveBack, heldOf, settledOf, stowStacks } from "./pay.ts";
import { askOf, askUnits, type GrowGround } from "./land.ts";

export interface CutWhy {
  code: string;
  vars: Record<string, string | number>;
}

/**
 * Units put in an order the rules allow, from nothing: the courts first, then any (a limit only ever opens with the
 * size, so one good choice never shuts another). `left`: those that can never come.
 */
export function growSequence(g: GrowsDef, kinds: readonly string[], quarter?: RoomContext, max = g.max): { order: string[]; left: string[] } {
  const known = new Set(g.kinds.map((k) => k.id)), order: string[] = [], left = kinds.filter((k) => known.has(k) && !isFreeKind(g, k));
  const open = g.kinds.flatMap((k) => k.unlock ? [k.unlock] : []);
  while (left.length) {
    const next = growRoom(g, merged(order), [], open, max, quarter).next;
    const court = left.findIndex((k) => next.includes(k) && isCourtTarget(kindOf(g, k)!.target));
    const at = court >= 0 ? court : left.findIndex((k) => next.includes(k));
    if (at < 0) break;
    order.push(...left.splice(at, 1));
  }
  // the widenings of ways fit any building
  return { order: [...order, ...kinds.filter((k) => isFreeKind(g, k))], left };
}

const without = (all: readonly string[], kind: string) => all.toSpliced(all.lastIndexOf(kind), 1);

/** Why a building made of `all` may not become `rest` (null: it may). */
export function restWhy(g: GrowsDef, all: readonly string[], rest: readonly string[], at?: RoomContext, max = g.max): CutWhy | null {
  // what is near or stands elsewhere is not judged again for what is already there
  const q = at && { age: at.age, settings: at.settings };
  if (rest.length >= all.length) return { code: "grow_cut_none", vars: {} };
  const { order, left } = growSequence(g, rest, q, max);
  // an older building above the limits of today may always come closer to them
  if (!left.length || left.length < growSequence(g, all, q, max).left.length) return null;
  const count = (id: string) => rest.filter((k) => k === id).length, named = (ids: string[]) => ids.map((id) => `« ${kindOf(g, id)!.name} »`).join(" ou ");
  const stuck = [...new Set(left)], room = growRoom(g, merged(order), [], []);
  const shared = stuck.filter((id) => kindOf(g, id)!.perYard), yards = rest.filter((k) => isCourtTarget(kindOf(g, k)?.target ?? "")).length;
  const held = g.kinds.filter((k) => k.perYard && count(k.id));
  if (shared.length && held.reduce((n, k) => n + count(k.id), 0) > Math.max(...held.map((k) => k.perYard!)) * (1 + yards)) {
    return { code: "grow_cut_yards", vars: { n: held.reduce((n, k) => n + count(k.id), 0), ...held.length > 4 ? { kinds: "bâtiments", first: "l’un d’eux" } : { kinds: held.map((k) => `« ${k.name} »`).join(" et "), first: named(held.map((k) => k.id)) } } };
  }
  const works = stuck.filter((id) => kindOf(g, id)!.gives?.work);
  if (works.length === stuck.length && room.working && room.working.count >= room.working.limit) {
    return { code: "grow_cut_working", vars: { n: rest.filter((k) => kindOf(g, k)?.gives?.work).length, first: named(works) } };
  }
  return { code: "grow_cut_ratio", vars: { n: count(stuck[0]), kinds: named([stuck[0]]), first: named(stuck.slice(0, 2)) } };
}

/** Why one unit of `kind` cannot leave a building made of `all` (null: it can). */
export const cutWhy = (g: GrowsDef, all: readonly string[], kind: string, at?: RoomContext, max?: number): CutWhy | null => all.includes(kind) ? restWhy(g, all, without(all, kind), at, max) : { code: "grow_cut_none", vars: {} };

/** For each kind the building has: may a unit leave it now, or why not. For the window; the action asks the same. */
/** `s`: the game, for the rules of the quarters and the monument. */
export function growRemovable(rules: Rules, p: Placed, s?: GameState): { kind: string; n: number; why: CutWhy | null }[] {
  const g = growsOf(rules, p);
  if (!g || !p.grow) return [];
  const all = settledOf(p), at = s && roomContext(s, rules, p), max = sizeOf(defOf(rules, p.build), p);
  return g.kinds.filter((k) => all.includes(k.id)).map((k) => ({ kind: k.id, n: all.filter((x) => x === k.id).length, why: (s && monumentWhy(s, p, g, all, without(all, k.id))) ?? cutWhy(g, all, k.id, at, max) ?? orderWhyNot(rules, g, p, without(all, k.id), at) }));
}

/** The order still to come must hold without the units. */
function orderWhyNot(rules: Rules, g: GrowsDef, p: Placed, rest: readonly string[], at?: RoomContext): CutWhy | null {
  const o = p.grow!.order, next = o ? unitsOf(o.units).slice(heldOf(o) ? 1 : 0) : [];
  const open = g.kinds.flatMap((k) => k.unlock ? [k.unlock] : []);
  const q = at && { age: at.age, settings: at.settings };
  return next.length && growRoom(g, merged(rest), merged(next), open, sizeOf(defOf(rules, p.build), p), q).refused ? { code: "grow_cut_order", vars: {} } : null;
}

/** A monument whose first stage is done stays: its families came. */
function monumentWhy(s: GameState, p: Placed, g: GrowsDef, all: readonly string[], rest: readonly string[]): CutWhy | null {
  const started = s.placed.some((q) => q.part?.of === p.id && kindOf(g, q.part.kind)?.role === "monument" && all.includes(q.part.kind) && !rest.includes(q.part.kind) && (q.built || q.progress > 0 || (q.stage ?? 0) > 1));
  return started ? { code: "grow_cut_monument", vars: {} } : null;
}

/** Those who live there must have moved out of the beds that go (homes.ts, `conf.beds`). */
function bedsWhy(s: GameState, rules: Rules, p: Placed, rest: readonly string[]): CutWhy | null {
  if (!defOf(rules, p.build)?.houses) return null;
  const n = lodgedAt(s, p.id), beds = bedsOf(s, rules, { ...p, grow: { ...p.grow!, done: merged(rest) } });
  return n > beds ? { code: "grow_cut_beds", vars: { n, beds } } : null;
}

/** The unit that grows now counts with those there: it will be. */
const allOf = (p: Placed): string[] => {
  const held = heldOf(p.grow!.order);
  return [...unitsOf(p.grow!.done), ...held ? [held] : []];
};

export interface CutLoss {
  /** What leaves, kind by kind. */
  kinds: { kind: string; n: number }[];
  beds: number;
  /** Whose beds: by kind of inhabitant. */
  bedsOf: { kind: Dweller; n: number }[];
  capacity: number;
  /** Trades that close, and the people who work there. */
  closes: string[];
  workers: number;
  /** People who must find another bed. */
  moving: number;
  back: Stack[];
  /** Pieces that must find another storage. */
  goods: Stack[];
  why: CutWhy | null;
}

/** What the units at these places (of the list `done`) take away with them, what comes back, and why they may not go. */
export function cutLoss(s: GameState, rules: Rules, p: Placed, units: readonly number[]): CutLoss {
  const g = growsOf(rules, p)!, gone = new Set(units), all = allOf(p), rest = all.filter((_, i) => !gone.has(i)), out = all.filter((_, i) => gone.has(i));
  const give = (key: "beds" | "capacity") => out.reduce((n, k) => n + (kindOf(g, k)?.gives?.[key] ?? 0), 0);
  const closed = closing(s, p, all, rest), after = { ...p, grow: { ...p.grow!, done: merged(rest) } };
  return {
    kinds: g.kinds.flatMap((k) => out.includes(k.id) ? [{ kind: k.id, n: out.filter((x) => x === k.id).length }] : []),
    beds: give("beds"),
    bedsOf: bedsByKind(out.flatMap((k) => {
      const d = dwellerOf(defOf(rules, p.build)!, k), n = kindOf(g, k)?.gives?.beds ?? 0;
      return d ? [{ piece: k, name: k, ...d, beds: n, all: n }] : [];
    })),
    capacity: give("capacity"),
    closes: closed.map((q) => q.part!.kind),
    workers: s.citizens.filter((z) => closed.some((q) => q.id === z.job)).length,
    moving: defOf(rules, p.build)?.houses ? Math.max(0, lodgedAt(s, p.id) - bedsOf(s, rules, after)) : 0,
    back: refund(g, all, rest, p.gift, p.grow!.price),
    goods: excess(rules, after, merged(all)),
    why: monumentWhy(s, p, g, all, rest) ?? restWhy(g, all, rest, roomContext(s, rules, p), sizeOf(defOf(rules, p.build), p)) ?? orderWhyNot(rules, g, p, rest, roomContext(s, rules, p)) ?? bedsWhy(s, rules, p, rest),
  };
}

/** What is in `all` and no longer in `rest`. */
function gone(all: readonly string[], rest: readonly string[]): string[] {
  const left = [...rest];
  return all.filter((k) => left.includes(k) ? (left.splice(left.indexOf(k), 1), false) : true);
}

/** The price of the units that leave, the dearest ones of their kind, as when a building is dismantled. */
function refund(g: GrowsDef, all: readonly string[], rest: readonly string[], gift?: Gift, price?: number): Stack[] {
  const left = gift && giftWithout(gift, gone(all, rest));
  const kept = new Map(lessGift(g, left, growCost(g, merged(rest), [], price)).map((s) => [s.id, s.n]));
  return lessGift(g, gift, growCost(g, merged(all), [], price)).map((s) => ({ id: s.id, n: s.n - (kept.get(s.id) ?? 0) })).filter((s) => s.n > 0);
}

/** The action `growRemove`: the units to take back, all together (none: they stay after all). */
export function growRemove(c: Ctx, id: number, units: number[]): void {
  const p = placedOf(c.s, id), g = p && growsOf(c.rules, p);
  if (!p?.grow?.grown.length || !g || !p.built || !Array.isArray(units)) throw new Refusal("unknown");
  if (p.grow.cut?.asked) throw new Refusal("grow_busy");
  const n = unitsOf(p.grow.done).length, places = [...new Set(units)].sort((a, b) => a - b);
  if (places.some((i) => !Number.isInteger(i) || i < 0 || i >= n)) throw new Refusal("unknown");
  delete p.grow.cut;
  if (places.length) {
    const no = cutLoss(c.s, c.rules, p, places).why;
    if (no) throw new Refusal(no.code, no.vars);
    p.grow.cut = { units: places, ...(heldOf(p.grow.order) ? { after: true } : {}) };
  }
  c.events.push({ type: "growOrdered", id });
}

/** What the generator is asked to take these units out. `same`: one unit, and another of its kind does as well. */
export function cutAsk(s: GameState, rules: Rules, land: GrowGround | undefined, p: Placed, units: readonly number[], same = false): GrowAsk {
  const g = growsOf(rules, p)!, all = unitsOf(p.grow!.done);
  return { ...askOf({ s, rules, view: land && { growLand: () => land } } as unknown as Ctx, p), units: [], undo: { out: [...units], ...(same ? { same: true } : {}), units: askUnits(g, all), ...(p.grow!.tiles ? { tiles: p.grow!.tiles } : {}) } };
}

/** Do the tiles of this answer still fit where the building is? What the player was shown is then what is done. */
export function stillFits(ask: GrowAsk, answer: GrowAnswer): boolean {
  const blocked = new Set(ask.blocked), had = new Set(ask.from?.grown.map(([x, y]) => `${x},${y}`));
  return answer.ok && [...answer.grown, ...answer.closed].every(([x, y]) => had.has(`${x},${y}`) || !blocked.has(`${x},${y}`));
}

/** What a storage no longer has a place for, once it lost a unit (`was`: its units before). What had no place of its age already stays, as far as there is room in all. */
function excess(rules: Rules, p: Placed, was: { kind: string; n: number }[]): Stack[] {
  const def = defOf(rules, p.build);
  if (def?.role !== "depot") return [];
  const { stacks: _, only: __, ...conf } = p.conf ?? {};
  /** Of each stack, the pieces with a place of their age. */
  const placed = (done: { kind: string; n: number }[]) => {
    const kept: Placed = { ...p, conf, grow: { ...p.grow!, done }, store: [] };
    return p.store.map((s) => {
      const n = Math.min(s.n, roomFor(rules, kept, s.id));
      if (n > 0) kept.store.push({ id: s.id, n });
      return n;
    });
  };
  const before = placed(was), now = placed(p.grow!.done), out = p.store.map((_, i) => Math.max(0, before[i] - now[i]));
  let over = stockTotal(p) - out.reduce((a, n) => a + n, 0) - capacityOf(def, p);
  p.store.forEach((s, i) => {
    const n = Math.max(0, Math.min(over, s.n - out[i] - now[i]));
    out[i] += n, over -= n;
  });
  return p.store.flatMap((s, i) => out[i] > 0 ? [{ id: s.id, n: out[i] }] : []);
}

/**
 * The building with only `rest`: its goods above its places go to the reserves a path links to it, else to the bag and the others; so do
 * the price of the units and what a part that closes holds. False: something fits nowhere, and nothing changed but `cut.wait`.
 */
function empty(c: Ctx, p: Placed, rest: string[], dry: boolean): boolean {
  const { s, rules } = c, g = growsOf(rules, p)!, grow = p.grow!, all = unitsOf(grow.done);
  const was = { inventory: s.inventory, stores: s.placed.map((q) => q.store.map((x) => ({ ...x }))), done: grow.done, gift: p.gift, events: c.events.length };
  const undo = () => {
    s.inventory = was.inventory, grow.done = was.done, (was.gift ? p.gift = was.gift : delete p.gift), c.events.length = was.events;
    s.placed.forEach((q, i) => (q.store = was.stores[i]));
  };
  const back = refund(g, all, rest, p.gift, grow.price);
  for (const part of closing(s, p, all, rest)) {
    const w = part.cycle === undefined ? undefined : defOf(rules, part.build)?.workshop;
    back.push(...part.store, ...part.input, ...part.by ?? [], ...w?.in ?? []);
  }
  if (p.gift) p.gift = giftWithout(p.gift, gone(all, rest));
  grow.done = merged(rest);
  let goods = excess(rules, p, was.done);
  for (const x of goods) p.store = p.store.flatMap((y) => y.id !== x.id ? [y] : y.n > x.n ? [{ id: y.id, n: y.n - x.n }] : []);
  if (goods.length) {
    for (const d of s.placed) {
      if (d === p || !d.built || defOf(rules, d.build)?.role !== "depot" || !routeBetween(c, p.id, d.id)) continue;
      goods = goods.flatMap((x) => {
        const put = Math.min(x.n, roomFor(rules, d, x.id)), slot = d.store.find((y) => y.id === x.id);
        if (put > 0) slot ? slot.n += put : d.store.push({ id: x.id, n: put });
        return x.n > put ? [{ id: x.id, n: x.n - put }] : [];
      });
    }
  }
  const lost = stowStacks(c, goods, p).left[0], unpaid = lost ? undefined : stowStacks(c, back).left[0], no = lost ?? unpaid;
  if (no || dry) undo();
  if (no) grow.cut!.wait = { code: lost ? "grow_cut_goods" : "grow_cut_refund", vars: { n: no.n, item: nameOf(rules, no.id) } };
  else delete grow.cut!.wait;
  return !no;
}

/** The parts with no unit left. (One whose units a save lost long ago stays as it is.) */
const closing = (s: GameState, p: Placed, all: readonly string[], rest: readonly string[]): Placed[] =>
  s.placed.filter((q) => q.part?.of === p.id && all.includes(q.part.kind) && !rest.includes(q.part.kind));

/** One step: the page is asked as soon as people and goods allow it. */
export function stepCut(c: Ctx, p: Placed, dt: number): void {
  const grow = p.grow!, cut = grow.cut!, g = growsOf(c.rules, p)!;
  if (cut.asked || (cut.wait && Math.floor(c.s.time) === Math.floor(c.s.time - dt))) return;
  const all = unitsOf(grow.done), gone = new Set(cut.units), rest = all.filter((_, i) => !gone.has(i)), no = cut.units.some((i) => i >= all.length) ? { code: "grow_cut_none", vars: {} } : restWhy(g, all, rest, roomContext(c.s, c.rules, p), sizeOf(defOf(c.rules, p.build), p));
  if (no) {
    // the unit it waited for found no room: what is left would no longer hold
    delete grow.cut;
    c.events.push({ type: "growCutFailed", id: p.id, ...no });
    return;
  }
  const people = bedsWhy(c.s, c.rules, p, rest);
  if (people) return void (cut.wait = people);
  if (!empty(c, p, rest, true)) return;
  cut.asked = true;
  c.events.push({ type: "growReady", id: p.id, ask: cutAsk(c.s, c.rules, c.view?.growLand?.(c.s), p, cut.units) });
}

/** The generator's answer to units to take out. */
export function cutDone(c: Ctx, p: Placed, answer: GrowAnswer): void {
  const grow = p.grow!, cut = grow.cut!, all = unitsOf(grow.done), u = answer?.ok ? answer.undone : undefined;
  delete cut.asked;
  const sound = answer?.ok && u && u.out.join() === cut.units.join() && u.tiles.length === all.length - u.out.length && u.tiles.every((n) => Number.isInteger(n) && n >= 0) &&
    u.tiles.reduce((a, n) => a + n, 0) <= answer.grown.length && fits(c, p, answer, true);
  if (!sound) {
    delete grow.cut;
    c.events.push({ type: "growCutFailed", id: p.id, code: "grow_cut_shape" });
    return;
  }
  const gone = new Set(cut.units), rest = all.filter((_, i) => !gone.has(i)), people = bedsWhy(c.s, c.rules, p, rest);
  // somebody or something came in meanwhile: asked again once there is room
  if (people) return void (cut.wait = people);
  // the seats of a building of before are read from its tiles, while they are there
  const g = growsOf(c.rules, p)!, closed = new Set(closing(c.s, p, all, rest)), seated = !!grow.seats || grownSeats(c.rules, p).length > 0;
  if (!empty(c, p, rest, false)) return;
  takeTiles(c, p, answer);
  grow.tiles = u.tiles;
  grow.cuts = (grow.cuts ?? 0) + 1;
  let from = answer.grown.length - u.tiles.reduce((a, n) => a + n, 0);
  const cells = u.tiles.map((n) => grow.grown.slice(from, from += n));
  if (seated) grow.seats = rest.flatMap((k, i): [string, number, number][] => kindOf(g, k)?.seats && cells[i].length ? [[k, cells[i][0][0], cells[i][0][1]]] : []);
  // a part closes: its people are free, with nothing in their hands
  // what was brought for the improvement of a part that closes
  for (const q of closed) if (q.rise?.got.length) giveBack(c, p, q.rise.got);
  c.s.placed = c.s.placed.filter((q) => !closed.has(q));
  for (const z of c.s.citizens) if ([...closed].some((q) => q.id === z.job)) release(c, z);
  for (const q of c.s.placed.filter((q) => q.part?.of === p.id && rest.includes(q.part.kind))) {
    const own = where(p, rest.flatMap((k, i) => k === q.part!.kind ? cells[i] : []));
    q.part!.n = rest.filter((k) => k === q.part!.kind).length;
    if (!own.length) continue;
    q.cells = own;
    if (!own.some((t) => t.x === q.x && t.y === q.y)) q.x = own[0].x, q.y = own[0].y;
  }
  // what closes it now may stand on other tiles
  clearPlants(c, p);
  tuneParts(c, p);
  trimConf(c, p);
  delete grow.cut;
  c.events.push({ type: "growCut", id: p.id, kinds: all.filter((_, i) => gone.has(i)), moved: u.again.length });
}

/** The choices of the player that no longer have their places: closed beds that are all the beds, stacks above the stacks there are. */
function trimConf(c: Ctx, p: Placed): void {
  const conf = p.conf;
  if (!conf) return;
  if (conf.beds !== undefined && conf.beds >= bedsOf(c.s, c.rules, p, true)) delete conf.beds;
  if (conf.stacks) {
    const total = stacksTotal(defOf(c.rules, p.build), p), stacks = { ...conf.stacks };
    let over = Object.values(stacks).reduce((a, n) => a + n, 0) - total;
    while (over-- > 0) {
      const [most] = Object.entries(stacks).sort((a, b) => b[1] - a[1])[0];
      stacks[most]--;
    }
    conf.stacks = stacks;
  }
  if (!Object.keys(conf).length) delete p.conf;
}
