/**
 * Jobs: which building a citizen without work takes (a post, a workshop, a relay), the reserves
 * a post delivers to, and why a citizen cannot take a job.
 */
import { ageWhy, roomFor as storeRoom, takes } from "../goods/stacks.ts";
import { extractorOf } from "../sites/levels.ts";
import type { Ctx, OpenPlaces } from "../ctx.ts";
import { builtOf } from "../kinds.ts";
import { buildOf, goneCode, goneWhy } from "../rules/lookup.ts";
import { crewOf, isOff, priorityOf, wantedOf } from "../conf.ts";
import { depotRoom } from "../goods/piles.ts";
import { fullWhy, goTo, why } from "./walking.ts";
import { nearestOf, reachable, routeBetween } from "../roads/links.ts";
import { putDown, release } from "./leaving.ts";
import { centerOf } from "../roads/graph.ts";
import { beltDrains } from "../machines/belts.ts";
import { seedComing } from "../day/nourriture.ts";
import { farFromWork, homeSpan } from "./needs.ts";
import { plantInReach } from "../work/harvestPlants.ts";
import { hasSeed } from "../work/planting.ts";
import { gradeOf, GRADE_SPEED, suits } from "../research/skills.ts";
import { homeGift } from "./dwellers.ts";
import { homeBars, homeWhy, placeAge } from "./ageJobs.ts";
import { ageWorkOf } from "../rules/ageBands.ts";
import { onBreak } from "../day/rules.ts";
import type { Citizen, ExtractorDef, GameState, Placed, Rules, Why } from "../types.ts";

/** The linked depot that takes `item`, the shortest way from the post, even a full one (a full depot only makes the citizen wait). */
export function bestDepotAny(c: Ctx, postId: number, item?: string, fits: (d: Placed) => boolean = () => true): Placed | null {
  const linked = reachable(c, postId);
  return nearestOf(c, postId, builtOf(c.s, c.rules, "depot").filter((d) => linked.has(d.id) && (item === undefined || takes(c.rules, d, item)) && fits(d)));
}

/** The same, with room left. */
export const bestDepot = (c: Ctx, postId: number, item?: string): Placed | null =>
  bestDepotAny(c, postId, item, (d) => (item === undefined ? depotRoom(d, buildOf(c.rules, d.build)) : storeRoom(c.rules, d, item)) > 0);

/** Why a full-handed citizen finds no depot. */
export function noDepotWhy(c: Ctx, postId: number, item?: string): Why {
  const depots = builtOf(c.s, c.rules, "depot");
  if (!depots.length) return why("no_depot_built");
  const linkedOnes = depots.filter((d) => reachable(c, postId).has(d.id));
  if (!linkedOnes.length) return why("no_path_depot");
  if (item !== undefined && !linkedOnes.some((d) => takes(c.rules, d, item))) return ageWhy(c.rules, linkedOnes, item) ?? why("nowhere_to_store");
  return fullWhy(c.rules, linkedOnes.find((d) => item === undefined || takes(c.rules, d, item)) ?? linkedOnes[0], item);
}

// ---------- jobs ----------

/** The jobs of the camp: posts, workshops and relays (the carriers' base). */
const JOB_ROLES: readonly string[] = ["post", "workshop", "relay", "school", "trade", "nursery"];

export const jobPosts = (s: GameState, rules: Rules): Placed[] => s.placed.filter((p) => p.built && !isOff(p) && (JOB_ROLES.includes(buildOf(rules, p.build)?.role ?? "") || !!buildOf(rules, p.build)?.shop));
export const jobsOf = (c: Ctx) => jobPosts(c.s, c.rules);

/** Is there a place left at this building? As many people as wanted (see `conf.crew`): one, a relay all its places. */
function isOpen(c: Ctx, p: Placed): boolean {
  return crewOf(c.s, p).length < wantedOf(buildOf(c.rules, p.build)!, p);
}


/** A mark gone may be old. The ground is costly to read: looked at for 2 s out of 10 (an idle one asks every second). */
const backAgain = (c: Ctx, post: Placed, ex: ExtractorDef) => c.s.time % 10 < 2 && plantInReach(c, post, ex);

/** Why this citizen cannot take this job now, or null when it can (and the depot to use, for a post). */
export function cannotTake(c: Ctx, cit: Citizen, post: Placed): { why: Why } | { depot: Placed | null } {
  const home = homeWhy(c.s, c.rules, cit, post);
  return home ? { why: home } : cannotUse(c, cit, post);
}

/** The same without the age of the home: it depends on the paths of the home only. */
export function cannotUse(c: Ctx, cit: Citizen, post: Placed): { why: Why } | { depot: Placed | null } {
  const def = buildOf(c.rules, post.build)!;
  if (!reachable(c, cit.home).has(post.id)) return { why: why("no_path_home", { build: def.name }) };
  if (def.planter && !hasSeed(c, def.planter.item)) return { why: why("no_seed", { item: c.rules.items.find((i) => i.id === def.planter!.item)!.name }) };
  if (def.role !== "post") return { depot: null };
  const ex = extractorOf(def, post)!;
  if (post.supply !== null && post.supply < ex.need) return { why: why(ex.fewCode ?? "few_trees", { n: post.supply, need: ex.need }) };
  const gone = goneCode(ex); // a seed on its way keeps the plant post waiting
  if (post.empty === gone && !ex.restPerMin && !(gone === "plants_gone" && (seedComing(c, centerOf(post), ex.radius, ex.item) || backAgain(c, post, ex)))) return { why: goneWhy(c.rules, ex) };
  const depot = bestDepotAny(c, post.id, ex.item);
  if (!depot && !beltDrains(c.s, c.rules, post)) return { why: noDepotWhy(c, post.id, ex.item) };
  return { depot };
}

/** The jobs with a free place: those with nobody first, then the places in addition, each by priority. */
function countOpen(c: Ctx): OpenPlaces {
  const byPriority = (a: Placed, b: Placed) => priorityOf(b) - priorityOf(a);
  const jobs = jobsOf(c);
  // one pass over the citizens, not one for each job
  const crew = new Map<number, number>(), staffed = new Set<number>();
  for (const z of c.s.citizens) {
    if (z.job === null) continue;
    staffed.add(z.job);
    if (!z.stuck) crew.set(z.job, (crew.get(z.job) ?? 0) + 1);
  }
  const open = jobs.filter((p) => (crew.get(p.id) ?? 0) < wantedOf(buildOf(c.rules, p.build)!, p));
  const places = [
    ...open.filter((p) => !staffed.has(p.id)).sort(byPriority),
    ...open.filter((p) => staffed.has(p.id)).sort(byPriority),
  ];
  return { places, staffed };
}
export const placesOpen = (c: Ctx): Placed[] => countOpen(c).places;

/** The same, kept while the citizens are stepped, until somebody takes or leaves a place. */
function openNow(c: Ctx): OpenPlaces {
  if (c.open) return c.open;
  const open = countOpen(c);
  if (c.open === null) c.open = open;
  return open;
}

/**
 * Takes a job that the paths link to the hut, or says why not. A building without any worker
 * comes first (the oldest first), then the second carrier of a relay. A post also needs a reserve linked.
 */
export function findJob(c: Ctx, cit: Citizen) {
  // fair: first one person at every building that has nobody, by priority (2, then 1, then 0; the oldest first),
  // then the places in addition, by priority too
  const open = openNow(c).places;
  if (!open.length) {
    cit.why = why(jobsOf(c).length ? "post_taken" : "no_post");
    return;
  }
  let reason: Why = why("no_path_home");
  for (const post of open) {
    const can = cannotTake(c, cit, post);
    if ("why" in can) {
      reason = can.why;
      continue;
    }
    // somebody else without work sleeps nearer or suits it better: it is theirs, and `cit` goes on looking
    const other = betterThan(c, cit, post);
    if (!other) return takeJob(c, cit, post, can.depot);
    takeJob(c, other.cit, post, other.depot);
    reason = why("post_taken");
  }
  cit.why = reason;
}

/**
 * Who `post` should go to, smallest first: those who sleep near enough to it (see `farFromWork`), then the best
 * suited (their home, their grade), then the shortest way from home.
 */
function rank(c: Ctx, z: Citizen, post: Placed): [number, number, number] {
  const span = homeSpan(c, z.home, post.id);
  const far = Number(span > (c.rules.settings.sleepReach ?? 40));
  // by age, a carrier place goes first to those the open trades suit least
  if (ageWorkOf(c.rules) && isCarrier(c, post)) return [far, 100 * bestOpenTrade(c, z) - gradeOf(z, post.build), span];
  return [far, -suits(c.s, c.rules, z, post), span];
}

/** The best share of speed the home of `z` gives at an open trade it may hold; -1: it suits none. */
function bestOpenTrade(c: Ctx, z: Citizen): number {
  let best = -1;
  for (const p of openNow(c).places) {
    const age = placeAge(c.s, c.rules, p);
    if (age === null || isCarrier(c, p) || homeGift(c.rules, z, age) <= best) continue;
    if (!homeBars(c.s, c.rules, z, p) && reachable(c, z.home).has(p.id)) best = homeGift(c.rules, z, age);
  }
  return best;
}
const byRank = (a: number[], b: number[]) => a[0] - b[0] || (Math.abs(a[1] - b[1]) > 1e-6 ? a[1] - b[1] : 0) || a[2] - b[2];

/** The one who waits for a job and comes before `cit` for `post` (see `rank`). */
function betterThan(c: Ctx, cit: Citizen, post: Placed): { cit: Citizen; depot: Placed | null } | null {
  const mine = rank(c, cit, post);
  const list = c.s.citizens.filter((z) => z !== cit && z.job === null && (z.phase === "idle" || z.phase === "home") && !z.carry?.n)
    .map((z) => ({ z, at: rank(c, z, post) }))
    .filter(({ at }) => byRank(at, mine) < 0)
    .sort((a, b) => byRank(a.at, b.at));
  for (const { z } of list) {
    const can = cannotTake(c, z, post);
    if (!("why" in can)) return { cit: z, depot: can.depot };
  }
  return null;
}

/** The citizen goes to work at `post` (the paths link it to its hut). `depot`: where a post's pieces go. */
export function takeJob(c: Ctx, cit: Citizen, post: Placed, depot: Placed | null) {
  const def = buildOf(c.rules, post.build)!;
  cit.depot = depot ? depot.id : null;
  if (def.role !== "relay" && (post.worker === null || !c.s.citizens.some((z) => z.id === post.worker))) post.worker = cit.id;
  cit.job = post.id;
  if (c.open) c.open = null;
  if (c.spare) c.spare = null;
  cit.since = c.s.time;
  delete cit.helps;
  delete cit.trip; // on its way to fetch for a site: nobody would bring that piece any more
  putDown(c, cit); // what was left in the hands of a former job is not this job's
  cit.why = null;
  goTo(c, cit, "toPost", routeBetween(c, cit.home, post.id)!);
  c.events.push({ type: "citizenWorks", id: cit.id, post: post.id });
}

/**
 * The player asked for more people at `post`: the free citizens that a path links to it come at once, in the order of
 * `rank`. When there is none, the next one that is freed takes the place (see `findJob`).
 */
export function callCrew(c: Ctx, post: Placed) {
  const def = buildOf(c.rules, post.build);
  if (!def || !post.built || isOff(post)) return;
  while (isOpen(c, post)) {
    let best: { cit: Citizen; depot: Placed | null } | null = null;
    let bestAt: number[] | null = null;
    for (const cit of c.s.citizens) {
      if (cit.job !== null || cit.phase === "arriving" || cit.phase === "toSite" || cit.phase === "build") continue;
      const can = cannotTake(c, cit, post);
      if ("why" in can) continue;
      const at = rank(c, cit, post);
      if (!bestAt || byRank(at, bestAt) < 0) {
        best = { cit, depot: can.depot };
        bestAt = at;
      }
    }
    if (!best) return;
    takeJob(c, best.cit, post, best.depot);
  }
}

/**
 * A carrier that has nothing to carry and is not alone at its relay lets go of its place when a
 * building elsewhere has no worker at all (and a path links its hut to it): it walks home and
 * takes that job.
 */
export function shouldMove(c: Ctx, cit: Citizen): boolean {
  if (cit.pinned || cit.robot) return false; // the player sent it there; a robot keeps its relay
  const { places, staffed } = openNow(c), linked = reachable(c, cit.home);
  const near = places.filter((p) => p.id !== cit.job && linked.has(p.id) && !staffed.has(p.id));
  if (!near.length || !c.s.citizens.some((z) => z.job === cit.job && z !== cit)) return false;
  return near.some((p) => !("why" in cannotTake(c, cit, p)));
}

// ---------- the best people at a place ----------

/** Neither the player's own choice, nor somebody on the way out. */
const movable = (z: Citizen) => !z.pinned && !z.quit && !z.robot && z.phase !== "arriving";

export interface Swap {
  /** Who leaves the place, and who comes from `from` (null: without work). */
  out: Citizen;
  in: Citizen;
  from: Placed | null;
  /** The speed the two places win together (1: one person at the usual speed). */
  gain: number;
}

/**
 * The exchanges that bring people of the right age to `p`, the best first: each gives the place of the other, so none
 * is left empty, and the two places together work faster. `can`: may this one work there (the paths; the page does without).
 */
export function betterCrew(s: GameState, rules: Rules, p: Placed, can: (z: Citizen, at: Placed) => boolean = () => true): Swap[] {
  const placed = new Map(s.placed.map((q) => [q.id, q]));
  const gift = (z: Citizen, q: Placed) => homeGift(rules, z, placeAge(s, rules, q));
  const speed = (z: Citizen, q: Placed) => GRADE_SPEED[gradeOf(z, q.build)] * (1 + gift(z, q));
  const crew = s.citizens.filter((z) => z.job === p.id && movable(z)), used = new Set<number>(), out: Swap[] = [];
  for (const w of crew.sort((a, b) => speed(a, p) - speed(b, p))) {
    let best: Swap | null = null, most = 0.001;
    for (const z of s.citizens) {
      if (z.job === p.id || used.has(z.id) || !movable(z) || gift(z, p) <= gift(w, p)) continue;
      if (z.job === null && z.phase !== "idle" && z.phase !== "home") continue;
      const from = z.job === null ? null : placed.get(z.job) ?? null;
      const gain = speed(z, p) - speed(w, p) + (from ? speed(w, from) - speed(z, from) : 0);
      if (gain <= most || homeBars(s, rules, z, p) || (from && homeBars(s, rules, w, from)) || !can(z, p) || (from && !can(w, from))) continue;
      best = { out: w, in: z, from, gain }, most = gain;
    }
    if (!best) continue;
    used.add(best.in.id);
    out.push(best);
  }
  return out;
}

/** `leaving` let go of their places, then each of `takes` goes to its new one. */
function exchange(c: Ctx, leaving: Citizen[], takes: [Citizen, Placed][]) {
  for (const z of leaving) release(c, z);
  for (const [z, at] of takes) {
    const ok = cannotTake(c, z, at);
    takeJob(c, z, at, "why" in ok ? null : ok.depot);
  }
}

/** The exchanges of `betterCrew` that the paths allow; by age, nobody is sent to work far from home. */
export function crewSwaps(c: Ctx, post: Placed): Swap[] {
  const near = (z: Citizen, at: Placed) => !ageWorkOf(c.rules) || !farFromWork(c, z.home, at.id);
  return betterCrew(c.s, c.rules, post, (z, at) => !("why" in cannotTake(c, z, at)) && near(z, at));
}

/** The action `bestCrew`. */
export function bestCrew(c: Ctx, post: Placed): number {
  const list = crewSwaps(c, post);
  for (const { out, in: z, from } of list) exchange(c, z.job === null ? [out] : [out, z], from ? [[z, post], [out, from]] : [[z, post]]);
  return list.length;
}

// ---------- by the age of the home (`settings.ageWork`) ----------

const isCarrier = (c: Ctx, p: Placed) => buildOf(c.rules, p.build)?.role === "relay";

/**
 * The relay of places: an open place that nobody without work may take goes to somebody at work who may, and one
 * without work takes the place left. One exchange at most, and each fills one more place, so nothing goes back and
 * forth. A carrier is taken first (anyone may replace it); never the player's own choice, never a robot.
 */
export function relayPlaces(c: Ctx): boolean {
  const idle = c.s.citizens.filter((z) => z.job === null && !z.robot && z.homeless === undefined && (z.phase === "idle" || z.phase === "home") && !z.carry?.n);
  if (!idle.length) return false;
  const jobs = new Map(jobsOf(c).map((p) => [p.id, p])), can = (z: Citizen, at: Placed) => !("why" in cannotTake(c, z, at));
  let workers: Citizen[] | undefined;
  for (const p of placesOpen(c)) {
    if (idle.some((z) => can(z, p))) continue;
    workers ??= c.s.citizens.filter((z) => z.job !== null && jobs.has(z.job) && movable(z) && !z.stuck && !z.carry?.n && !onBreak(z))
      .sort((a, b) => Number(!isCarrier(c, jobs.get(a.job!)!)) - Number(!isCarrier(c, jobs.get(b.job!)!)));
    for (const w of workers) {
      if (w.job === p.id || !can(w, p)) continue;
      const from = jobs.get(w.job!)!, next = idle.find((z) => can(z, from));
      if (!next) continue;
      exchange(c, [w], [[w, p], [next, from]]);
      return true;
    }
  }
  return false;
}

/** Once a second with the setting: those whose home forbids their place leave it, then one relay of places. */
export function stepAgeWork(c: Ctx) {
  if (!ageWorkOf(c.rules)) return;
  const placed = new Map(c.s.placed.map((p) => [p.id, p]));
  for (const z of c.s.citizens) {
    const p = z.job === null ? undefined : placed.get(z.job);
    // one that eats or sleeps leaves when it is back
    if (p && !onBreak(z) && homeBars(c.s, c.rules, z, p)) release(c, z);
  }
  relayPlaces(c);
}
