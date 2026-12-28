/**
 * The day of the inhabitants, in a game that has it (`settings.lively.day`): the 3D game and the shared numbers do
 * without. Each keeps its work and its place meanwhile; a robot has no day.
 *
 *   noon      one meal a day: each in its turn walks to the nearest building that holds food it may take, takes one
 *             piece out of it, and goes to eat at a decoration near (seats.ts); with no free seat, beside the food
 *   evening   a while at a decoration, by the fire when there is one; those without work go there by day too
 *   night     to bed after midnight, up at dawn. Too far from its work, one sleeps at the post, badly. One person in
 *             five whose work is lit stays up, in turn
 *
 * One stops only between two tasks (never with a load it could put down), and every phase has an end: a walk, or a
 * number of seconds. What is asked for in return is small: `paceOf` makes a rested person work faster, by about what
 * its night costs, so a village makes in a day what it made without sleep.
 */
import { clockOf, TWILIGHT } from "./clock.ts";
import type { Ctx } from "./ctx.ts";
import { isFire } from "./arrivals.ts";
import { amountOf, fedEffect, goTo, nearestOf, placedOf, release, RETRY, routeBetween, takeFrom, walk } from "./walking.ts";
import { centerOf, tileKey } from "./graph.ts";
import { wayFrom } from "./inside.ts";
import { isLit } from "./light.ts";
import { reserved } from "./meals.ts";
import type { CitizenDay, SeatUse } from "./lifeTypes.ts";
import { buildOf } from "./rules.ts";
import { type Spot, spotsOf, standAround, takenSeats } from "./seats.ts";
import { used } from "./stats.ts";
import type { Citizen, GameState, Placed, Point, Rules } from "./types.ts";

/** The numbers of the day, `settings.lively.day`. */
export interface DayRules {
  /** The first hour of the meals, the hours they spread over, the last hour one looks for food. */
  noon: number;
  spread: number;
  late: number;
  /** Seconds to eat, to sit. */
  eat: number;
  sit: number;
  /** Tiles to a seat, from the food, the home or the work; tiles crossed without a path. */
  reach: number;
  /** Hours of sleep, before dawn. */
  sleep: number;
  /** What a good night adds to the pace; each other food eaten lately (3 at most), a meal at a decoration. */
  rested: number;
  variety: number;
  cosy: number;
  /** One in this many stays up at a lit post. */
  watch: number;
  /** From this age somebody who found nothing to eat slows the village: the share of a full lack before `needsFrom`. */
  hungryFrom: number;
  hungry: number;
}
export const DAY: DayRules = { noon: 11, spread: 2.5, late: 20, eat: 12, sit: 16, reach: 14, sleep: 4.5, rested: 0.4, variety: 0.01, cosy: 0.02, watch: 4, hungryFrom: 2, hungry: 0.25 };

const BREAKS: readonly string[] = ["toFood", "take", "toSeat", "seat", "toBed", "sleep"];
/** Is it eating, resting or sleeping (its work waits)? */
export const onBreak = (z: Citizen): boolean => BREAKS.includes(z.phase);

/** A number from 0 to 1 that stays the same for one person. */
const own = (id: number, salt = 0): number => (Math.imul(id + salt * 97, 2654435761) >>> 0) / 4294967296;

export interface Now {
  day: number;
  hour: number;
  /** Game seconds of an hour, and until the next dawn. */
  hourLength: number;
  dawnIn: number;
  /** The night: the number of its morning. */
  night: number;
  dusk: number;
}
export function nowOf(s: GameState, rules: Rules): Now {
  const set = rules.settings, k = clockOf(s.time, set, s.clockStart), hourLength = set.dayMinutes * 60 / 24, dawn = k.rise - TWILIGHT;
  const left = (dawn - k.hour + 24) % 24;
  return { day: k.day, hour: k.hour, hourLength, dawnIn: left * hourLength, night: k.day + (dawn > k.hour ? 0 : 1), dusk: k.set };
}

/** How fast one works and walks (1: as without a day). */
export function paceOf(rules: Rules, z: Citizen): number {
  const d = rules.settings.lively?.day;
  if (!d || z.robot) return 1;
  const t = z.day;
  return 1 + d.rested * (t?.rest ?? 1) + d.variety * Math.max(0, new Set(t?.last ?? []).size - 1) + (t?.cosy ? d.cosy : 0);
}
/** The mean pace of those at work at `p` (1 with nobody). */
export function crewPace(s: GameState, rules: Rules, p: Placed): number {
  if (!rules.settings.lively?.day) return 1;
  let sum = 0, n = 0;
  for (const z of s.citizens) if (z.job === p.id && z.phase === "work") sum += paceOf(rules, z), n++;
  return n ? sum / n : 1;
}

const change = (z: Citizen, more: Partial<CitizenDay>, ...drop: (keyof CitizenDay)[]) => {
  z.day = { ...z.day, ...more };
  for (const k of drop) delete z.day[k];
};

// ---------- the ways ----------

/** The building one stands at: the ways start there. */
function hereOf(c: Ctx, z: Citizen): number {
  const last = z.day?.at;
  const at = z.phase === "drop" ? z.depot : z.phase === "wait" ? z.at ?? z.job : z.phase === "gather" || z.phase === "work" ? z.job : z.phase === "build" ? null : last ?? null;
  return at != null && placedOf(c.s, at) ? at : z.home;
}

/** The points of a way, from where one stands: what is already behind is left out. */
function onWay(z: Citizen, way: Point[]): Point[] {
  let best = 0, far = Infinity;
  way.forEach((q, i) => {
    const d = Math.hypot(q.x - z.x, q.y - z.y);
    if (d < far) best = i, far = d;
  });
  return [{ x: z.x, y: z.y }, ...way.slice(best)];
}

/** Straight on over the ground, when it is near and dry. */
function straight(c: Ctx, z: Point, to: Point, reach: number): Point[] | null {
  const d = Math.hypot(to.x - z.x, to.y - z.y), n = Math.ceil(d);
  if (d > reach) return null;
  if (c.view?.water?.(Array.from({ length: n }, (_, i) => ({ x: Math.round(z.x + (to.x - z.x) * (i + 1) / n), y: Math.round(z.y + (to.y - z.y) * (i + 1) / n) }))).length) return null;
  return [{ x: z.x, y: z.y }, { x: to.x, y: to.y }];
}

// ---------- the food ----------

/** Pieces of `item` that stay for a research one can make now: the village does not eat its next lesson. */
function kept(s: GameState, rules: Rules, item: string): number {
  let n = 0;
  for (const u of rules.unlocks) if ((u.age ?? 1) <= s.age && !s.unlocks.includes(u.id)) n = Math.max(n, u.cost.find((x) => x.id === item)?.n ?? 0);
  return n;
}

const holdsFood = (rules: Rules, p: Placed) => {
  const def = p.built ? buildOf(rules, p.build) : undefined;
  return !!def && (def.role === "depot" || !!def.workshop);
};

/** The foods anybody may take, with how many of each (what work waits for is left, as in a meal of the village). */
export function freeFood(c: Ctx): Map<string, number> {
  const out = new Map<string, number>(), { s, rules } = c, places = s.placed.filter((p) => holdsFood(rules, p) && p.store.length);
  const depots = places.filter((p) => buildOf(rules, p.build)!.role === "depot");
  for (const item of rules.settings.foods ?? []) {
    const all = places.reduce((n, p) => n + amountOf(p.store, item), 0);
    if (!all) continue;
    const free = all - kept(s, rules, item) - reserved(c, item, depots);
    if (free > 0) out.set(item, free);
  }
  return out;
}

/** What one takes out of `p`: another food than the last ones, when there is a choice. */
function pickFood(z: Citizen, p: Placed, free: Map<string, number>): string | null {
  const last = z.day?.last ?? [], here = p.store.filter((x) => x.n > 0 && free.has(x.id)).map((x) => x.id);
  return here.sort((a, b) => last.indexOf(a) - last.indexOf(b) || free.get(b)! - free.get(a)!)[0] ?? null;
}

/** The foods found free are looked for once for all those who are hungry at the same step. */
const FREE = new WeakMap<Ctx, Map<string, number>>();
const freeNow = (c: Ctx) => {
  let f = FREE.get(c);
  if (!f) FREE.set(c, f = freeFood(c));
  return f;
};

function goEat(c: Ctx, z: Citizen, d: DayRules): boolean {
  const { s, rules } = c, free = freeNow(c), from = hereOf(c, z);
  const places = free.size ? s.placed.filter((p) => holdsFood(rules, p) && p.store.some((x) => x.n > 0 && free.has(x.id))) : [];
  let to = places.length ? nearestOf(c, from, places) : null, way = to && (to.id === from ? [centerOf(to)] : routeBetween(c, from, to.id));
  if (!way) {
    to = places.map((p) => ({ p, d: Math.hypot(centerOf(p).x - z.x, centerOf(p).y - z.y) })).sort((a, b) => a.d - b.d)[0]?.p ?? null;
    way = to && straight(c, z, centerOf(to), d.reach);
  }
  if (!to || !way) {
    change(z, { hungry: true, next: s.time + 30 });
    return false;
  }
  leave(z);
  change(z, { at: to.id }, "seat", "food");
  goTo(c, z, "toFood", onWay(z, way));
  return true;
}

// ---------- the seats ----------

const SOLID = new WeakMap<Ctx, { solid: ReadonlySet<string>; spots: Spot[] }>();
/** The built tiles, kept from a step to the next while no building changed (its cells are replaced, never changed in place). */
let builtTiles: { cells: Placed["cells"][]; solid: Set<string> } | null = null;
export function solidOf(placed: Placed[]): ReadonlySet<string> {
  if (builtTiles?.cells.length !== placed.length || placed.some((p, i) => p.cells !== builtTiles!.cells[i])) {
    builtTiles = { cells: placed.map((p) => p.cells), solid: new Set(placed.flatMap((p) => p.cells.map((q) => tileKey(q.x, q.y)))) };
  }
  return builtTiles!.solid;
}
const seatsNow = (c: Ctx) => {
  let k = SOLID.get(c);
  if (!k) SOLID.set(c, k = { solid: solidOf(c.s.placed), spots: spotsOf(c.s, c.rules) });
  return k;
};

/**
 * Goes to a free seat: near where one stands, better if near its home or its work, not the same as last time. `want`:
 * what one comes for. False: none in reach.
 */
function goSit(c: Ctx, z: Citizen, d: DayRules, want: "eat" | "evening" | "free"): boolean {
  const { s, rules } = c, { solid, spots } = seatsNow(c), taken = takenSeats(s), from = hereOf(c, z);
  const mine = [z.home, z.job].flatMap((id) => { const p = id === null ? undefined : placedOf(s, id); return p ? [centerOf(p)] : []; });
  // one who only rests leaves its seat to one who eats
  const resting = (key: string) => want === "eat" ? s.citizens.find((q) => q.phase === "seat" && q.day?.seat?.spot === key && !q.day.food) : undefined;
  const last = z.day?.seat?.spot, turn = Math.floor(s.time / 60);
  const list = spots.flatMap((q) => {
    const here = Math.hypot(q.x - z.x, q.y - z.y);
    if (here > d.reach || (want === "eat" && !q.does.includes("eat")) || ((taken.get(q.key)?.size ?? 0) >= q.n && !resting(q.key))) return [];
    const near = Math.min(here, ...mine.map((m) => Math.hypot(m.x - q.x, m.y - q.y)));
    const warm = want === "evening" && isFire(buildOf(rules, placedOf(s, q.id)!.build)) ? -6 : 0;
    return [{ q, cost: here + near / 2 + warm + (q.key === last ? 8 : 0) + own(z.id + q.id, turn) * 5 }];
  }).sort((a, b) => a.cost - b.cost).slice(0, 4);
  for (const { q } of list) {
    const open = Array.from({ length: q.n }, (_, k) => k).find((k) => !taken.get(q.key)?.has(k)), i = open ?? resting(q.key)!.day!.seat!.i;
    const p = placedOf(s, q.id)!, at = standAround(s, c.view, q, i, solid);
    const linked = from === p.id ? null : routeBetween(c, from, p.id);
    let way: Point[] | null;
    if (linked) {
      const end = linked[linked.length - 1];
      way = onWay(z, linked);
      // on by the courts of the building, to the tile itself; closed in, one stays where the way ends
      if (at) way.push(...wayFrom(s, p, end, at, true)?.slice(1) ?? [], at);
    } else {
      const to = at ?? { x: q.x, y: q.y }, inside = at ? wayFrom(s, p, z, at, true) : null;
      way = inside && Math.hypot(inside[0].x - z.x, inside[0].y - z.y) < 3 ? [{ x: z.x, y: z.y }, ...inside, at!] : straight(c, z, to, d.reach);
    }
    if (!way) continue;
    if (open === undefined) back(c, resting(q.key)!);
    const use = q.does.includes("eat") && want === "eat" ? "eat" : pickUse(q, z.id + turn);
    leave(z);
    change(z, { seat: { id: q.id, spot: q.key, i, use, x: q.x, y: q.y }, at: linked ? p.id : from });
    goTo(c, z, "toSeat", way);
    return true;
  }
  return false;
}
const pickUse = (q: Spot, turn: number): SeatUse => {
  const does = q.does.filter((x) => x !== "eat");
  return does.length ? does[turn % does.length] : "rest";
};

// ---------- a break starts, a break ends ----------

/** Leaves what it was doing, not its place. */
function leave(z: Citizen) {
  delete z.at;
  delete z.far;
  z.why = null;
}

/** Back to its work by the paths; without work it stays there and looks for some. */
function back(c: Ctx, z: Citizen) {
  change(z, {}, "food");
  if (z.job === null) {
    z.phase = "idle";
    z.timer = RETRY;
    return;
  }
  const from = z.day?.at ?? z.home, way = from === z.job ? [centerOf(placedOf(c.s, z.job) ?? { cells: [z], x: z.x, y: z.y } as unknown as Placed)] : routeBetween(c, from, z.job) ?? routeBetween(c, z.home, z.job);
  if (!way || !placedOf(c.s, z.job)) return release(c, z);
  goTo(c, z, "toPost", onWay(z, way));
}

/** Between two tasks: nothing in the hands that could be put down, and nobody waits for it. */
function ready(z: Citizen): boolean {
  const empty = !z.carry?.n;
  if (z.robot || z.quit || z.stuck) return false;
  switch (z.phase) {
    case "gather":
      // one far away is computed by rate: just after a load
      return empty ? !z.far || z.timer < 1.5 || !!z.why : !!z.why;
    case "drop":
      return !!z.why;
    case "wait":
      return empty && !z.trip;
    case "work":
    case "build":
      return true;
    case "idle":
      return empty;
    default:
      return false;
  }
}

/** How many of its crew may be away at the same time at noon and in the evening. */
const away = (s: GameState, z: Citizen): boolean => {
  if (z.job === null) return false;
  let crew = 0, out = 0;
  for (const q of s.citizens) if (q.job === z.job) crew++, out += Number(q !== z && onBreak(q) && q.phase !== "sleep");
  return out >= Math.max(1, Math.floor(crew / 3));
};

/** Seconds from now to its bedtime (0: it is time), or Infinity by day. */
function bedtime(now: Now, z: Citizen, d: DayRules): boolean {
  const left = now.dawnIn / now.hourLength;
  return left <= d.sleep + 0.5 - own(z.id, 1) && left > 1.5;
}

function goToBed(c: Ctx, z: Citizen, d: DayRules, now: Now) {
  const { s, rules } = c, home = placedOf(s, z.home), post = z.job === null ? undefined : placedOf(s, z.job);
  // in turn, some stay up where there is light
  if (post && (z.id + now.night) % d.watch === 0 && isLit(s, rules, post)) return change(z, { night: now.night });
  const from = hereOf(c, z), wake = s.time + now.dawnIn + own(z.id, 2) * 0.7 * now.hourLength;
  const m = home && centerOf(home), far = m ? Math.hypot(m.x - z.x, m.y - z.y) : Infinity;
  const way = !home || z.homeless !== undefined || far > 2 * (rules.settings.sleepReach ?? 40) ? null : from === home.id ? [m!] : routeBetween(c, from, home.id) ?? straight(c, z, m!, far + 1);
  leave(z);
  change(z, { night: now.night, wake, at: way ? home!.id : from }, "seat", "food");
  if (way) return goTo(c, z, "toBed", onWay(z, way));
  // too far, or no home: it sleeps where it is, badly
  change(z, { bed: s.time });
  z.phase = "sleep";
  z.timer = 0;
}

/** Looks whether it is time to eat, to sleep or to go out. True: it went. */
function start(c: Ctx, z: Citizen, d: DayRules, now: Now): boolean {
  const s = c.s, t = z.day;
  if (bedtime(now, z, d)) {
    // (one that got up for a task and has none any more goes back to bed)
    if (t?.night === now.night && !(z.job === null && z.phase === "idle" && z.why && (t.wake ?? 0) > s.time + 20)) return false;
    goToBed(c, z, d, now);
    return onBreak(z);
  }
  if (t?.next !== undefined && s.time < t.next) return false;
  if (t?.ate !== now.day && now.hour >= d.noon + d.spread * own(z.id, 3) && now.hour < d.late) {
    if (!away(s, z)) return goEat(c, z, d);
    change(z, { next: s.time + 4 });
    return false;
  }
  // the evening: once for those who work, spread between sunset and bedtime
  if (z.job !== null) {
    const h = now.hour < 12 ? now.hour + 24 : now.hour, first = now.dusk + own(z.id, 4) * 3.5;
    if (t?.eve === now.night || h < first || h > first + 2) return false;
    if (away(s, z)) return change(z, { next: s.time + 4 }), false;
    change(z, { eve: now.night });
    return goSit(c, z, d, "evening");
  }
  // without work: a decoration, then another
  if (z.phase !== "idle" || !z.why) return false;
  if (goSit(c, z, d, now.hour > now.dusk || now.hour < 6 ? "evening" : "free")) return true;
  change(z, { next: s.time + 10 });
  return false;
}

// ---------- one person, one step ----------

/** `look`: gives a person without work something to do, if there is any (it changes its phase). True: this step is done. */
export function stepDaily(c: Ctx, z: Citizen, dt: number, now: Now | null, look: (z: Citizen) => void): boolean {
  const d = c.rules.settings.lively?.day;
  if (!onBreak(z)) return !!d && !!now && ready(z) && start(c, z, d, now);
  // a game without days that reads a save made with them
  if (!d || !now) return back(c, z), true;
  const s = c.s, t = z.day ?? {};
  switch (z.phase) {
    case "toFood": {
      if (!walk(c, z, dt)) return true;
      z.phase = "take";
      z.timer = 0;
      return true;
    }
    case "take": {
      z.timer += dt;
      if (z.timer < c.rules.settings.dropSeconds) return true;
      const p = t.at === undefined ? undefined : placedOf(s, t.at), food = p && pickFood(z, p, freeNow(c));
      if (!p || !food) {
        // somebody took the last piece: it looks again in a moment
        change(z, { hungry: true, next: s.time + 15 });
        back(c, z);
        return true;
      }
      p.store = p.store.map((x) => ({ ...x }));
      takeFrom(p.store, food, 1);
      FREE.delete(c);
      used(c, food, 1, p.id);
      c.events.push({ type: "ate", item: food, n: 1 });
      // the meals of the village (meals.ts) count it as eaten
      if (fedEffect(s, c.rules)) s.lunches = (s.lunches ?? 0) + 1;
      change(z, { ate: now.day, food, last: [food, ...t.last ?? []].slice(0, 3) }, "hungry", "stood", "cosy");
      if (goSit(c, z, d, "eat")) return true;
      change(z, { stood: p.id }, "seat");
      z.phase = "seat";
      z.timer = 0;
      return true;
    }
    case "toSeat": {
      if (!walk(c, z, dt)) return true;
      z.phase = "seat";
      z.timer = 0;
      if (t.food && t.seat) change(z, { cosy: true });
      return true;
    }
    case "seat": {
      z.timer += dt;
      // a task that turns up is taken at once
      if (z.job === null && !t.food && Math.floor(z.timer) !== Math.floor(z.timer - dt)) {
        look(z);
        if (z.phase !== "seat") return true;
      }
      if (z.timer >= (t.food ? d.eat : d.sit * (1 + own(z.id, 5))) || (t.seat && !placedOf(s, t.seat.id))) back(c, z);
      return true;
    }
    case "toBed": {
      if (!walk(c, z, dt)) return true;
      z.phase = "sleep";
      z.timer = 0;
      change(z, { bed: s.time });
      return true;
    }
    case "sleep": {
      z.timer += dt;
      if (z.job === null && Math.floor(z.timer / 3) !== Math.floor((z.timer - dt) / 3)) {
        look(z);
        if (z.phase !== "sleep") return true;
      }
      if (s.time < (t.wake ?? 0)) return true;
      const slept = (s.time - (t.bed ?? s.time)) / (now.hourLength * (d.sleep - 0.8)), home = t.at === z.home && z.homeless === undefined;
      change(z, { rest: Math.max(0, Math.min(1, slept)) * (home ? 1 : 0.5) }, "bed", "wake", "seat");
      back(c, z);
      return true;
    }
  }
  return true;
}

/** The share of the village that found something to eat (1 with no day). */
export function eatenShare(s: GameState): number {
  return s.citizens.length ? 1 - s.citizens.filter((z) => z.day?.hungry).length / s.citizens.length : 1;
}
