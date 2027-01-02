/**
 * The life of the town, in a game that asks for it (`settings.lively`, off when absent). A person without
 * work helps by itself, unless the player said how many people a building gets or switched it off:
 *   1. a post that has nobody, as in every game (jobs.ts);
 *   2. what waits on a building site: up to `sites` people at one of them, from farther;
 *   3. a free place beside somebody at work, of the age of its home first, then the nearest. These helpers leave it (`Citizen.helps`) as soon as a
 *      building has nobody, or a site waits;
 *   4. a post far away that has a home beside it with an empty bed: somebody without work moves there;
 *   5. else a walk in the village by day, from one door to another.
 */
import { isOff, placesOf } from "../conf.ts";
import type { Ctx, HelpPlace } from "../ctx.ts";
import { DAY, onBreak } from "../day/rules.ts";
import { phaseOf } from "../day/clock.ts";
import { centerOf } from "../roads/graph.ts";
import { cannotTake, cannotUse, jobsOf, placesOpen, takeJob } from "./jobs.ts";
import { buildOf } from "../rules/lookup.ts";
import { homeBars } from "./ageJobs.ts";
import { bedFits } from "./homes.ts";
import { suits } from "../research/skills.ts";
import type { Citizen, Placed, Rules } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { goTo } from "./walking.ts";
import { release } from "./leaving.ts";
import { reachable, routeBetween, spanBetween } from "../roads/links.ts";

/** People at one site, tiles they come from without a path, seconds between two walks of one person. */
export const LIVELY = { sites: 4, reach: 40, walk: 9, day: DAY };

/** Points of the feast asked before a great work opens: few, since nothing else goes on meanwhile. */
const FETE = 2;

export const livelyRules = (rules: Rules): Rules => ({ ...rules, builds: rules.builds.map((b) => b.fete ? { ...b, fete: Math.min(FETE, b.fete) } : b), settings: { ...rules.settings, lively: LIVELY } });

/** The free places beside people at work, where the player set no number (those of the halls are for the player to give). One that is stopped needs no help. */
function sparePlaces(c: Ctx): Placed[] {
  // one pass over the citizens (as crewOf): asked for each job by each person without work, it slowed a big town
  const crew = new Map<number, number>(), stopped = new Set<number>();
  for (const z of c.s.citizens) {
    if (z.job === null || z.stuck) continue;
    crew.set(z.job, (crew.get(z.job) ?? 0) + 1);
    if (z.why) stopped.add(z.job);
  }
  return jobsOf(c).filter((p) => {
    const n = crew.get(p.id) ?? 0;
    return n > 0 && p.conf?.crew === undefined && !p.empty && !stopped.has(p.id) && n < placesOf(buildOf(c.rules, p.build)!, p) - (p.part?.hands ?? 0);
  });
}

/** The free places that `cit` can take from its home: looked for once for all those the same paths link. */
function helpFrom(c: Ctx, cit: Citizen): HelpPlace[] {
  const spare = c.spare ?? sparePlaces(c), linked = reachable(c, cit.home);
  if (c.spare === null) c.spare = spare;
  if (c.helps?.spare !== spare) c.helps = { spare, of: new Map() };
  let list = c.helps.of.get(linked);
  if (!list) {
    list = spare.flatMap((p) => {
      const can = cannotUse(c, cit, p);
      return "why" in can ? [] : [{ p, depot: can.depot }];
    });
    c.helps.of.set(linked, list);
  }
  // (kept for all those of the same paths: the age of the home is each one's own)
  return list.filter(({ p }) => !homeBars(c.s, c.rules, cit, p));
}

/** Takes a free place beside somebody at work: of the age of its home first, then the nearest. True: it went. */
export function helpAtWork(c: Ctx, cit: Citizen): boolean {
  const places = helpFrom(c, cit), fits = places.map(({ p }) => suits(c.s, c.rules, cit, p)), top = Math.max(...fits);
  let best: HelpPlace | null = null, bestSpan = Infinity;
  for (const [i, place] of places.entries()) {
    const span = fits[i] === top ? spanBetween(c, cit.home, place.p.id) ?? Infinity : Infinity;
    if (span < bestSpan) best = place, bestSpan = span;
  }
  if (!best) return false;
  takeJob(c, cit, best.p, best.depot);
  cit.helps = true;
  return true;
}

/** Once a second: one helper leaves its place for a building that has nobody, else for a site nobody works at. */
export function freeHelper(c: Ctx, findSite: (c: Ctx, cit: Citizen) => unknown): void {
  const manned = new Map<number | null, number>();
  for (const z of c.s.citizens) manned.set(z.job, (manned.get(z.job) ?? 0) + 1);
  // one of each home and place, never the last one at work there
  const seen = new Set<string>(), helpers = c.s.citizens.filter((z) => {
    if (!z.helps || onBreak(z) || z.pinned || z.quit || z.carry?.n || manned.get(z.job)! < 2 || seen.has(`${z.home}>${z.job}`)) return false;
    return !!seen.add(`${z.home}>${z.job}`);
  });
  if (!helpers.length) return;
  for (const p of placesOpen(c)) {
    if (manned.has(p.id) || isOff(p)) continue;
    for (const z of [...helpers].sort((a, b) => suits(c.s, c.rules, b, p) - suits(c.s, c.rules, a, p))) {
      const can = cannotTake(c, z, p);
      if ("why" in can) continue;
      release(c, z);
      return takeJob(c, z, p, can.depot);
    }
  }
  if (!c.s.placed.some((p) => !p.built && !p.due && !c.s.citizens.some((z) => z.at === p.id && (z.phase === "toSite" || z.phase === "build")))) return;
  const z = helpers[0], job = z.job, depot = z.depot;
  release(c, z);
  findSite(c, z);
  if (z.phase === "toSite") return;
  // too far from every site: it stays where it was
  const post = c.s.placed.find((p) => p.id === job)!;
  takeJob(c, z, post, c.s.placed.find((p) => p.id === depot) ?? null);
  z.helps = true;
}

/** Once a second: for a building that has nobody, a person without work moves to an empty bed of a home joined to it, when no path leads there from its own home. */
export function moveNear(c: Ctx): void {
  const { s, rules } = c, lodged = new Map<number, number>(), manned = new Set<number | null>();
  for (const z of s.citizens) {
    if (z.homeless === undefined) lodged.set(z.home, (lodged.get(z.home) ?? 0) + 1);
    manned.add(z.job);
  }
  const beds = s.placed.filter((p) => bedsOf(s, rules, p) > (lodged.get(p.id) ?? 0));
  if (!beds.length) return;
  for (const post of jobsOf(c)) {
    if (manned.has(post.id)) continue;
    const home = beds.find((p) => spanBetween(c, p.id, post.id) !== null && bedFits(c, p, post));
    if (!home || s.citizens.some((z) => z.home === home.id && z.job === null)) continue; // its people are there, or on the way
    const z = s.citizens.find((z) => (z.job === null ? z.phase === "idle" || z.phase === "home" : z.helps && !onBreak(z)) && !z.pinned && !z.quit && !z.carry?.n && z.homeless === undefined && spanBetween(c, z.home, post.id) === null);
    if (!z) continue;
    if (z.job !== null) release(c, z);
    z.home = home.id;
    return goTo(c, z, "arriving", [{ x: z.x, y: z.y }, centerOf(home)]);
  }
}

/** By day, now and then, a person without work goes to the door of another building of the village and looks for a job there. */
export function stroll(c: Ctx, cit: Citizen, every: number): void {
  const { s } = c, turn = Math.floor(s.time) + cit.id * 7;
  if (turn % every || phaseOf(s.time, c.rules.settings, s.clockStart) === "night") return;
  const near = s.placed.filter((p) => p.built && p.id !== cit.home && Math.hypot(p.x - cit.x, p.y - cit.y) < 16);
  if (!near.length) return;
  const to = near[(turn * 31 + cit.id) % near.length];
  // from home to there by the paths; the way back is the same rule, from the next door
  const way = routeBetween(c, cit.home, to.id);
  if (!way) return;
  const at = way.reduce((best, q, i) => Math.hypot(q.x - cit.x, q.y - cit.y) < Math.hypot(way[best].x - cit.x, way[best].y - cit.y) ? i : best, 0);
  goTo(c, cit, "home", [{ x: cit.x, y: cit.y }, ...way.slice(at)]);
}
