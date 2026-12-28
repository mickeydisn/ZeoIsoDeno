/**
 * What every citizen job shares: the numbers of the researches (load, speed), the stock of a
 * building, the walk along a route, leaving a job, and the routes kept for one tick.
 * Used by workers.ts (posts, arrivals), workshops.ts and porters.ts.
 */
import { growGives } from "./growing.ts";
import { capacityOf, levelBeds } from "./levels.ts";
import { ageWhy, roomFor as storeRoom, takes } from "./stacks.ts";
import { tableBuilds } from "./tableWork.ts";
import { quarterOf } from "./quarters.ts";
import type { Ctx } from "./ctx.ts";
import { bumpTraffic } from "./conf.ts";
import { byCourts } from "./inside.ts";
import { paceOf } from "./dailyLife.ts";
import { weatherFactor } from "./weather.ts";
import { linkedAround, linkedTo, centerOf, nearest, newGraphIndex, route, routeSpan, tileKey } from "./graph.ts";
import { buildOf, nameOf, unlockOf } from "./rules.ts";
import { paceAt } from "./roads.ts";
import { powerFactor } from "./power.ts";
import { jamFactor, wearStep } from "./traffic.ts";
import type { BuildDef, Citizen, GameState, Placed, Point, Rules, Why } from "./types.ts";

/** How often (game seconds) a waiting citizen looks again. */
export const RETRY = 1;
/** A step of the simulation is never longer than this, so a big `dt` walks the same way as small ones. */
export const MAX_STEP = 0.25;

export const placedOf = (s: GameState, id: number) => s.placed.find((p) => p.id === id);

export const why = (code: string, vars?: Why["vars"]): Why => ({ code, ...(vars ? { vars } : {}) });

/** Pieces a carrier takes in one trip: the starting load, or the best research. */
export function carryOf(s: GameState, rules: Rules): number {
  let n = rules.settings.carry;
  for (const id of s.unlocks) {
    const c = unlockOf(rules, id)?.effects.carry;
    if (c !== undefined && c > n) n = c;
  }
  return n;
}

/** Tiles per second a citizen walks: the base speed, plus every research that makes walking faster. */
export function speedOf(s: GameState, rules: Rules): number {
  // the same for everybody during a step
  const l = lastSpeed;
  if (l && l.s === s && l.rules === rules && l.time === s.time && l.age === s.age && l.unlocks === s.unlocks && l.n === s.unlocks.length) return l.speed;
  const speed = speedNow(s, rules);
  lastSpeed = { s, rules, time: s.time, age: s.age, unlocks: s.unlocks, n: s.unlocks.length, speed };
  return speed;
}
let lastSpeed: { s: GameState; rules: Rules; time: number; age: number; unlocks: string[]; n: number; speed: number } | null = null;

function speedNow(s: GameState, rules: Rules): number {
  let more = 0;
  for (const id of s.unlocks) more += unlockOf(rules, id)?.effects.walk ?? 0;
  return rules.settings.citizenSpeed * (1 + more) * weatherFactor(s, rules, "walk");
}

/** How much faster the posts work: 1 at the start, 1.5 with the iron tools. */
export function postsFactor(s: GameState, rules: Rules, post?: Placed): number {
  let more = post ? auraOf(s, rules, post) : 0; // the monuments near the post
  for (const id of s.unlocks) more += unlockOf(rules, id)?.effects.posts ?? 0;
  return (1 + more) * (post ? powerFactor(s, rules, post) : 1); // machines: short of power = slower
}

/** Citizens that every home holds more than its `houses` (the research of the tarred roofs). */
export function housesBonus(s: GameState, rules: Rules): number {
  let more = 0;
  for (const id of s.unlocks) more += unlockOf(rules, id)?.effects.houses ?? 0;
  return more;
}

/**
 * Beds of a home that stands: its `houses`, the research, and one more near a market, but no more than the player left
 * open (`conf.beds`; `all`: those too). 0 for another building.
 */
export function bedsOf(s: GameState, rules: Rules, p: Placed, all = false): number {
  const houses = buildOf(rules, p.build)?.houses ?? 0;
  if (!all && p.conf?.beds !== undefined) return Math.min(p.conf.beds, bedsOf(s, rules, p, true));
  return houses && p.built ? houses + growGives(rules, p).beds + housesBonus(s, rules) + levelBeds(buildOf(rules, p.build), p) + (quarterOf(s, p) === "market" ? 1 : 0) : 0;
}

/** The research that makes a fed village work faster: { item eaten, bonus }, or null. */
export function fedEffect(s: GameState, rules: Rules): { item: string; bonus: number; slow?: number } | null {
  let best: { item: string; bonus: number; slow?: number } | null = null;
  for (const id of s.unlocks) {
    const f = unlockOf(rules, id)?.effects.fed;
    if (f && (!best || f.bonus > best.bonus)) best = f;
  }
  return best;
}

/** 1, or 1 + the bonus while the village is fed. It speeds up the posts and the workshops. */
export function fedFactor(s: GameState, rules: Rules): number {
  const f = fedEffect(s, rules);
  if (!f) return 1;
  if ((s.fedUntil ?? 0) > s.time) return 1 + f.bonus;
  return 1 - (f.slow ?? 0); // a hungry village slows down (never worse than that, nobody dies)
}

/** How many tiles of water one path may cross: the setting, or more with a bridge research. */
export function bridgeLimit(s: GameState, rules: Rules): number {
  let n = rules.settings.bridgeMax;
  for (const id of s.unlocks) n = Math.max(n, unlockOf(rules, id)?.effects.bridgeMax ?? 0);
  return n;
}

/** The speed bonus of the workshop `p`: the best built `boost` building (a water wheel) near enough, or a part of the same growing building. */
export function boostOf(s: GameState, rules: Rules, p: Placed): number {
  let best = 0;
  const here = centerOf(p);
  for (const q of s.placed) {
    if (!q.built || q === p) continue;
    const b = buildOf(rules, q.build)?.boost;
    if (!b || (b.only && !b.only.includes(p.build))) continue;
    const there = centerOf(q);
    if ((p.part && q.part?.of === p.part.of) || Math.hypot(here.x - there.x, here.y - there.y) <= b.radius) best = Math.max(best, b.bonus);
  }
  return best;
}

/** What the monuments built within their radius add to the pace of this building (0.15 = 15 % faster); the monuments add up. */
export function auraOf(s: GameState, rules: Rules, p: Placed): number {
  let sum = 0;
  const here = centerOf(p);
  for (const q of s.placed) {
    if (!q.built || q === p) continue;
    const a = buildOf(rules, q.build)?.aura;
    if (!a) continue;
    const there = centerOf(q);
    if (Math.hypot(here.x - there.x, here.y - there.y) <= a.radius) sum += a.bonus;
  }
  return sum;
}

export const stockTotal = (p: Placed) => p.store.reduce((n, st) => n + st.n, 0);

/** Pieces that still fit in a depot. */
export function depotRoom(p: Placed, def: BuildDef | undefined): number {
  return Math.max(0, capacityOf(def, p) - stockTotal(p));
}

/** The pieces of `item` in a list of stacks. */
export const amountOf = (list: { id: string; n: number }[], item: string) => list.find((x) => x.id === item)?.n ?? 0;

/** Adds `n` of `item` to a list of stacks. */
export function addTo(list: { id: string; n: number }[], item: string, n: number) {
  const slot = list.find((x) => x.id === item);
  if (slot) slot.n += n;
  else list.push({ id: item, n });
}

/** Takes `n` of `item` out of a list of stacks (the stack goes when it is empty). */
export function takeFrom(list: { id: string; n: number }[], item: string, n: number) {
  const i = list.findIndex((x) => x.id === item);
  if (i < 0) return;
  list[i].n -= n;
  if (list[i].n <= 0) list.splice(i, 1);
}

/**
 * The route from building `a` to building `b`, kept for the rest of this tick (the paths and the
 * buildings do not change while time passes). null: not linked.
 */
export function routeBetween(c: Ctx, a: number, b: number): Point[] | null {
  const cache = c.routes ?? (c.routes = new Map());
  const key = `${a}>${b}`;
  if (cache.has(key)) return cache.get(key)!;
  const r = route(c.s, a, b, c.rules, c.view, c.graph ??= newGraphIndex());
  cache.set(key, r);
  return r;
}

/** Length in tiles of the route from `a` to `b`, or null when not linked. No list of points is built. */
export function spanBetween(c: Ctx, a: number, b: number): number | null {
  return routeSpan(c.s, a, b, c.rules, c.view, c.graph ??= newGraphIndex());
}

/** Of the buildings `list`, the one with the shortest route from `a` (the first on a tie), or null. */
export function nearestOf(c: Ctx, a: number, list: Placed[]): Placed | null {
  const id = nearest(c.s, a, list.map((p) => p.id), c.rules, c.view, c.graph ??= newGraphIndex());
  return id === null ? null : list.find((p) => p.id === id)!;
}

/** Length in tiles of the route from `a` to `b`, or Infinity when not linked. */
export function distanceBetween(c: Ctx, a: number, b: number): number {
  return a === b ? 0 : spanBetween(c, a, b) ?? Infinity;
}

/** The buildings that can be reached from `a`, itself included. */
export const reachable = (c: Ctx, a: number): ReadonlySet<number> => linkedTo(c.s, a, c.rules, c.view, c.graph ??= newGraphIndex());

/** Those, and what can be reached from them. */
export const reachableAround = (c: Ctx, a: number): ReadonlySet<number> => linkedAround(c.s, a, c.rules, c.view, c.graph ??= newGraphIndex());

/** Walks along the route; true when the end is reached. */
export function walk(c: Ctx, cit: Citizen, dt: number): boolean {
  if (!c.rules.settings.trailSteps) return walkRoute(c, cit, dt);
  const from = tileKey(Math.round(cit.x), Math.round(cit.y));
  const end = walkRoute(c, cit, dt);
  wearStep(c, from, cit);
  return end;
}

function walkRoute(c: Ctx, cit: Citizen, dt: number): boolean {
  let reach = speedOf(c.s, c.rules) * dt * (cit.job === null ? 1 : paceOf(c.rules, cit)); // tiles of a dirt track
  while (cit.leg < cit.route.length) {
    const to = cit.route[cit.leg];
    const dx = to.x - cit.x, dy = to.y - cit.y;
    const d = Math.hypot(dx, dy);
    // a better path is walked faster; the last steps to a building keep the pace of the tile left
    const on = c.s.paths[tileKey(to.x, to.y)] ? to : cit.route[cit.leg - 1];
    let pace = on ? paceAt(c.s, c.rules, on.x, on.y) : 1;
    if (on && cit.carry) pace *= jamFactor(c.s, c.rules, tileKey(on.x, on.y)); // a jam slows the loaded ones
    if (d / pace <= reach) {
      cit.x = to.x;
      cit.y = to.y;
      reach -= d / pace;
      cit.leg++;
      // the pieces it carries went over this path tile (the flow view)
      if (cit.carry && cit.carry.n > 0 && c.s.paths[tileKey(to.x, to.y)]) bumpTraffic(c.s, c.rules, tileKey(to.x, to.y), cit.carry.n);
    } else {
      cit.x += dx / d * reach * pace;
      cit.y += dy / d * reach * pace;
      return false;
    }
  }
  return true;
}

/** Sends a citizen by these points, never through the walls of a growing building. Point 0 is where it should stand: it leaves from where it is. */
export function goTo(c: Ctx, cit: Citizen, phase: Citizen["phase"], points: Point[]) {
  const from = { x: cit.x, y: cit.y };
  cit.phase = phase;
  cit.route = [from, ...byCourts(c, from, points.slice(1))];
  cit.leg = 1;
  cit.timer = 0;
}

/**
 * Only `keep` people stay at `p`: the last ones that came go, the ones the player sent last of all; one that carries
 * something puts it down first.
 */
export function dismiss(c: Ctx, p: Placed, keep: number) {
  const crew = c.s.citizens.filter((z) => z.job === p.id && !z.stuck && !z.quit);
  if (crew.length <= keep) return;
  const order = crew.sort((a, b) => Number(!!a.pinned) - Number(!!b.pinned) || (b.since ?? 0) - (a.since ?? 0) || b.id - a.id);
  for (const z of order.slice(0, crew.length - keep)) {
    if (z.carry && z.carry.n > 0) z.quit = true;
    else release(c, z);
  }
}

/** How many of `item` may go back to the output of the workshop `p`; null when it does not make it. */
export function returnRoom(c: Ctx, p: Placed, item: string): number | null {
  const def = buildOf(c.rules, p.build), w = def?.workshop;
  if (!w) return null;
  const made = def.tableOf ? tableBuilds(c.rules, p).some((b) => b.workshop!.out.some((o) => o.id === item)) : w.out.some((o) => o.id === item);
  return made ? Math.max(0, w.outCap - (def.tableOf ? amountOf(p.store, item) : stockTotal(p))) : null;
}

/**
 * Empties the hands of a citizen who is let go, so that no piece is lost: back into the reserve or the output it was
 * taken from, else into the reserves with room (nearest first), else in excess into a reserve, and with no reserve at
 * all into the building it came from or worked at.
 */
export function putDown(c: Ctx, cit: Citizen) {
  const carry = cit.carry;
  if (!carry) return;
  const from = cit.from === undefined ? undefined : placedOf(c.s, cit.from);
  const work = from ?? (cit.job === null ? undefined : placedOf(c.s, cit.job)) ?? placedOf(c.s, cit.home);
  const depot = (p: Placed) => p.built && buildOf(c.rules, p.build)?.role === "depot";
  const put = (p: Placed, room: number) => {
    const n = Math.min(carry.n, room);
    if (n > 0) addTo(p.store, carry.id, n);
    carry.n -= Math.max(0, n);
  };
  if (from && depot(from)) put(from, carry.n);
  else if (from) put(from, returnRoom(c, from, carry.id) ?? 0);
  const at = work ? centerOf(work) : cit;
  const far = (p: Placed) => Math.hypot(centerOf(p).x - at.x, centerOf(p).y - at.y);
  const depots = carry.n > 0 ? c.s.placed.filter(depot).sort((a, b) => far(a) - far(b)) : [];
  for (const d of depots) if (takes(c.rules, d, carry.id)) put(d, storeRoom(c.rules, d, carry.id));
  const last = depots.find((d) => takes(c.rules, d, carry.id)) ?? depots[0] ?? work;
  if (last) put(last, carry.n);
  if (carry.n <= 0) cit.carry = null;
}

/** The citizen leaves its job (it was lost or the way is cut) and walks home. */
export function release(c: Ctx, cit: Citizen) {
  const post = cit.job === null ? undefined : placedOf(c.s, cit.job);
  // the next one of the crew becomes the first
  if (post && post.worker === cit.id) post.worker = c.s.citizens.find((z) => z !== cit && z.job === post.id)?.id ?? null;
  delete cit.pinned;
  delete cit.quit;
  delete cit.helps;
  delete cit.since;
  delete cit.stuck;
  putDown(c, cit);
  delete cit.from;
  cit.job = null;
  if (c.open) c.open = null;
  if (c.spare) c.spare = null;
  cit.depot = null;
  delete cit.at;
  delete cit.trip;
  const home = placedOf(c.s, cit.home);
  cit.phase = "home";
  cit.route = home ? byCourts(c, cit, [centerOf(home)]) : [];
  cit.leg = 0;
  cit.timer = 0;
}

/** "Reserve full of X": the full reserve says what fills it (its biggest stack), so the player knows what to take out; `item`: or its places of that age are. */
export function fullWhy(rules: Rules, depot: Placed, item?: string): Why {
  const aged = item === undefined ? null : ageWhy(rules, [depot], item);
  if (aged) return aged;
  const big = [...depot.store].sort((a, b) => b.n - a.n)[0];
  return why("reserve_full", { item: big ? nameOf(rules, big.id) : "", build: buildOf(rules, depot.build)?.name ?? "" });
}
