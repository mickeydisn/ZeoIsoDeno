/**
 * Who lives where. The player may close beds of a home (`conf.beds`), a home may stop being one (an older save) or
 * hold more people than beds: one rule for all, once a game second.
 *
 *   1. those above the beds go out one after another (`PACE` of the time between two arrivals), the ones without
 *      work first, then the last ones that came;
 *   2. each takes a free bed elsewhere, before any newcomer, the nearest to its work. It keeps its work and its trade;
 *   3. no free bed: it is `homeless`, goes on working, takes the first bed that opens, and leaves the village after
 *      HOMELESS seconds. The last inhabitant never leaves.
 *
 * The action `sendAway` does not wait: the player empties a home at once (to take it down).
 *
 * Pure functions for the page: `lodgedAt`, `homesNow`, `evictions`.
 */
import { placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { bedAllows, bedGroups, settleBeds } from "./dwellers.ts";
import { ageWorkOf } from "../rules/ageBands.ts";
import { ageAllows } from "./ageJobs.ts";
import { centerOf } from "../roads/graph.ts";
import type { Citizen, Dweller, GameState, Placed, Rules } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { goTo } from "./walking.ts";
import { release } from "./leaving.ts";
import { farFromWork } from "./needs.ts";
import { routeBetween, spanBetween } from "../roads/links.ts";

/** Seconds without a bed before leaving the village: half a day. */
export const HOMELESS = 720;
/** The time between two departures, as a share of the time between two arrivals. */
const PACE = 0.35;

/** The people a building houses (those who lost their bed there are no longer counted). */
export const lodgedAt = (s: GameState, id: number): number => s.citizens.reduce((n, z) => n + (z.home === id && z.homeless === undefined ? 1 : 0), 0);

export interface Homes {
  /** The beds left open, all together. */
  beds: number;
  /** The beds the player closed. */
  closed: number;
  /** The beds nobody has. */
  free: Map<number, number>;
  freeBeds: number;
  /** People above the beds of their home: they are about to go out. */
  over: number;
  homeless: Citizen[];
}

/** The count of the beds, for the engine and the page. */
export function homesNow(s: GameState, rules: Rules): Homes {
  const lodged = new Map<number, number>(), out: Homes = { beds: 0, closed: 0, free: new Map(), freeBeds: 0, over: 0, homeless: [] };
  for (const z of s.citizens) {
    if (z.homeless !== undefined) out.homeless.push(z);
    else lodged.set(z.home, (lodged.get(z.home) ?? 0) + 1);
  }
  let housed = 0;
  for (const p of s.placed) {
    const beds = bedsOf(s, rules, p), n = lodged.get(p.id) ?? 0;
    housed += Math.min(n, beds);
    if (!beds && p.conf?.beds === undefined) continue;
    out.beds += beds;
    if (p.conf?.beds !== undefined) out.closed += bedsOf(s, rules, p, true) - beds;
    if (beds > n) out.free.set(p.id, beds - n), out.freeBeds += beds - n;
  }
  out.over = s.citizens.length - out.homeless.length - housed;
  return out;
}

/** What closing the home `p` down to `beds` would do: people out, those who find a bed elsewhere, those who would end up leaving. */
export function evictions(s: GameState, rules: Rules, p: Placed, beds: number): { out: number; moved: number; leave: number } {
  const now = homesNow(s, rules), here = lodgedAt(s, p.id), out = Math.max(0, here - beds);
  const elsewhere = now.freeBeds - (now.free.get(p.id) ?? 0);
  // the people already waiting for a bed take theirs first
  const waiting = now.homeless.length + now.over - Math.max(0, here - bedsOf(s, rules, p));
  const moved = Math.min(out, Math.max(0, elsewhere - waiting));
  return { out, moved, leave: Math.max(0, Math.min(out - moved, s.citizens.length - 1)) };
}

/** Who goes out first: those without work, then the last ones that came. */
const firstOut = (a: Citizen, b: Citizen) => Number(a.job !== null) - Number(b.job !== null) || b.id - a.id;

/** It leaves the village for good: its work, seat and load are given back first. */
function leave(c: Ctx, z: Citizen, why: string) {
  release(c, z);
  c.s.citizens = c.s.citizens.filter((q) => q !== z);
  c.events.push({ type: "citizenLeft", id: z.id, why });
}

/** Has `home` a bed nobody has that lets somebody work at `work`? Always without `settings.ageWork`. */
export function bedFits(c: Ctx, home: Placed, work: Placed): boolean {
  if (!ageWorkOf(c.rules)) return true;
  return bedGroups(c.s, c.rules, home).some((g) =>
    ageAllows(c.s, c.rules, g.age, work) && g.beds > c.s.citizens.filter((z) => z.home === home.id && z.homeless === undefined && z.lives?.home === home.id && z.lives.piece === g.piece).length
  );
}

/** The free bed `z` takes: joined by a path to its work, the shortest way; else the nearest one. One that lets it keep its job comes first. */
function bedFor(c: Ctx, z: Citizen, free: Map<number, number>): Placed | null {
  const work = z.job === null ? undefined : placedOf(c.s, z.job), near = work ? centerOf(work) : z;
  const fit = work && ageWorkOf(c.rules) ? [...free.keys()].filter((id) => bedFits(c, placedOf(c.s, id)!, work)) : [];
  let best: Placed | null = null, cost = Infinity;
  // with no such bed anywhere, a roof is still better than leaving the village: the job is given up
  for (const id of fit.length ? fit : free.keys()) {
    const p = placedOf(c.s, id)!, m = centerOf(p), far = Math.hypot(m.x - near.x, m.y - near.y);
    const way = work ? spanBetween(c, id, work.id) ?? 10000 + far : far;
    if (way < cost) best = p, cost = way;
  }
  return best;
}

function moveIn(c: Ctx, z: Citizen, home: Placed, free: Map<number, number>) {
  const from = z.home, left = free.get(home.id)! - 1;
  if (left) free.set(home.id, left);
  else free.delete(home.id);
  z.home = home.id;
  delete z.homeless;
  c.events.push({ type: "citizenMoved", id: z.id, home: home.id });
  // without a task it walks there now, by the paths when there are some; else it goes there when its day ends
  if (z.job === null && ["arriving", "home", "idle"].includes(z.phase)) {
    const way = placedOf(c.s, from) && Math.hypot(centerOf(placedOf(c.s, from)!).x - z.x, centerOf(placedOf(c.s, from)!).y - z.y) < 2 ? routeBetween(c, from, home.id) : null;
    goTo(c, z, "arriving", [{ x: z.x, y: z.y }, ...way ?? [centerOf(home)]]);
  }
}

/** Not on the way to bed or in it: its home can change under it. */
const canSwap = (z: Citizen) => !z.robot && z.homeless === undefined && !["arriving", "home", "toBed", "sleep"].includes(z.phase);
const sameKind = (a: Citizen, b: Citizen) => a.lives?.kind === b.lives?.kind && a.lives?.age === b.lives?.age;

/**
 * Two inhabitants exchange their beds, one pair at a time: one who lives too far from its work takes the bed of
 * somebody it brings near, and that other is no worse off for it. So the well housed only grow in number. A partner
 * of the same kind and age of home comes first.
 */
export function swapHomes(c: Ctx): boolean {
  const { s } = c, far = new Set(s.needs?.far);
  if (!far.size) return false;
  // the homes lived in that are near enough to a work: asked once by work, and mostly there is none
  const lived = [...new Set(s.citizens.filter(canSwap).map((z) => z.home))], near = new Map<number, Set<number>>();
  const homesNear = (job: number) => {
    let set = near.get(job);
    if (!set) near.set(job, set = new Set(lived.filter((h) => !farFromWork(c, h, job))));
    return set;
  };
  for (const a of s.citizens) {
    if (!far.has(a.id) || a.job === null || !canSwap(a) || !farFromWork(c, a.home, a.job)) continue;
    const reach = homesNear(a.job);
    if (!reach.size) continue;
    const fits = (b: Citizen) =>
      reach.has(b.home) && b.home !== a.home && canSwap(b) &&
      (b.job === null || !farFromWork(c, a.home, b.job) || farFromWork(c, b.home, b.job)) &&
      (!b.lives || bedAllows(s, c.rules, a, b.lives.age)) && (!a.lives || bedAllows(s, c.rules, b, a.lives.age));
    let b: Citizen | undefined;
    for (const z of s.citizens) {
      if (z === a || !fits(z)) continue;
      b ??= z;
      if (sameKind(a, z)) {
        b = z;
        break;
      }
    }
    if (!b) continue;
    [a.home, b.home] = [b.home, a.home];
    [a.lives, b.lives] = [b.lives, a.lives];
    return true;
  }
  return false;
}

/** One step; what it does, it does once a game second. */
export function stepHomes(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (Math.floor(s.time) === Math.floor(s.time - dt)) return;
  swapHomes(c);
  const now = homesNow(s, rules);
  for (const z of now.homeless) {
    if (z.robot) continue;
    const home = bedFor(c, z, now.free);
    if (home) moveIn(c, z, home, now.free);
    else if (s.time - z.homeless! >= HOMELESS && s.citizens.length > 1) {
      leave(c, z, "no_bed");
    }
  }
  if (now.over <= 0) {
    delete s.moveAt;
    return;
  }
  if (s.moveAt === undefined) s.moveAt = s.time + rules.settings.arrivalEvery * PACE;
  if (s.time < s.moveAt) return;
  s.moveAt = s.time + rules.settings.arrivalEvery * PACE;
  // the home with the most people above its beds
  let from = -1, most = 0;
  for (const id of new Set(s.citizens.filter((z) => z.homeless === undefined).map((z) => z.home))) {
    const p = placedOf(s, id), more = lodgedAt(s, id) - (p ? bedsOf(s, rules, p) : 0);
    if (more > most) from = id, most = more;
  }
  // in a home that stands: those whose piece has no open bed left for them
  const [z] = (settleBeds(s, rules).get(from) ?? s.citizens.filter((z) => z.home === from && z.homeless === undefined)).sort(firstOut);
  if (!z) return;
  const home = bedFor(c, z, now.free);
  if (home) moveIn(c, z, home, now.free);
  else {
    z.homeless = s.time;
    c.events.push({ type: "homeless", id: z.id });
  }
}

/**
 * The action `sendAway`: `n` inhabitants of the home `id` (of this kind; without: any) go, and as many beds are closed
 * so that no newcomer takes their place. Each takes a free open bed elsewhere at once, else leaves the village.
 */
export function sendAway(c: Ctx, id: number, kind?: Dweller, n = 1): void {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p || !Number.isInteger(n) || n < 1) throw new Refusal("unknown");
  if (!bedsOf(s, rules, p, true)) throw new Refusal("not_a_home");
  settleBeds(s, rules); // who is of which kind, as things stand
  const here = s.citizens.filter((z) => z.home === id && z.homeless === undefined && !z.robot);
  const going = here.filter((z) => kind === undefined || z.lives?.kind === kind).sort(firstOut).slice(0, n);
  if (!going.length) throw new Refusal("nobody_here");
  // those already above the open beds had theirs closed before
  const open = bedsOf(s, rules, p), shut = Math.max(0, going.length - Math.max(0, here.length - open));
  if (shut) (p.conf ??= {}).beds = open - shut;
  const free = homesNow(s, rules).free;
  free.delete(id);
  for (const z of going) {
    const home = bedFor(c, z, free);
    if (home) moveIn(c, z, home, free);
    else leave(c, z, "sent_away");
  }
  settleBeds(s, rules); // those who stay take the beds left open
  c.events.push({ type: "configured", id });
}
