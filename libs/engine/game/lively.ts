/**
 * The life of the town, in a game that asks for it (`settings.lively`, off when absent: the 3D game). A person without
 * work helps by itself, unless the player said how many people a building gets or switched it off:
 *   1. a post that has nobody, as in every game (jobs.ts);
 *   2. what waits on a building site: up to `sites` people at one of them, from farther;
 *   3. a free place beside somebody at work, the nearest first. These helpers leave it (`Citizen.helps`) as soon as a
 *      building has nobody, or a site waits;
 *   4. else a walk in the village by day, from one door to another.
 */
import { crewOf, isOff, placesOf } from "./conf.ts";
import type { Ctx } from "./ctx.ts";
import { phaseOf } from "./clock.ts";
import { cannotTake, jobsOf, placesOpen, takeJob } from "./jobs.ts";
import { buildOf } from "./rules.ts";
import type { Citizen, Placed, Rules } from "./types.ts";
import { goTo, release, routeBetween, spanBetween } from "./walking.ts";

/** People at one site, tiles they come from without a path, seconds between two walks of one person. */
export const LIVELY = { sites: 4, reach: 40, walk: 9 };

/** The points of the feast asked before a great work opens (42 in the 3D game: 14 minutes with three shops, 84 with none). Here 3, 9 or 18. */
const FETE = 9;

export const livelyRules = (rules: Rules): Rules => ({ ...rules, builds: rules.builds.map((b) => b.fete ? { ...b, fete: Math.min(FETE, b.fete) } : b), settings: { ...rules.settings, lively: LIVELY } });

/** The free places beside people at work, where the player set no number. One that is stopped needs no help. */
function sparePlaces(c: Ctx): Placed[] {
  return jobsOf(c).filter((p) => {
    if (p.conf?.crew !== undefined || p.empty) return false;
    const crew = crewOf(c.s, p);
    return crew.length > 0 && crew.length < placesOf(buildOf(c.rules, p.build)!) && !crew.some((z) => z.why);
  });
}

/** Takes the nearest free place beside somebody at work. True: it went. */
export function helpAtWork(c: Ctx, cit: Citizen): boolean {
  let best: { p: Placed; depot: Placed | null } | null = null, bestSpan = Infinity;
  for (const p of sparePlaces(c)) {
    const span = spanBetween(c, cit.home, p.id);
    if (span === null || span >= bestSpan) continue;
    const can = cannotTake(c, cit, p);
    if (!("why" in can)) [best, bestSpan] = [{ p, depot: can.depot }, span];
  }
  if (!best) return false;
  takeJob(c, cit, best.p, best.depot);
  cit.helps = true;
  return true;
}

/** Once a second: one helper leaves its place for a building that has nobody, else for a site nobody works at. */
export function freeHelper(c: Ctx, findSite: (c: Ctx, cit: Citizen) => void): void {
  const manned = new Map<number | null, number>();
  for (const z of c.s.citizens) manned.set(z.job, (manned.get(z.job) ?? 0) + 1);
  // one of each home and place, never the last one at work there
  const seen = new Set<string>(), helpers = c.s.citizens.filter((z) => {
    if (!z.helps || z.pinned || z.quit || z.carry?.n || manned.get(z.job)! < 2 || seen.has(`${z.home}>${z.job}`)) return false;
    return !!seen.add(`${z.home}>${z.job}`);
  });
  if (!helpers.length) return;
  for (const p of placesOpen(c)) {
    if (manned.has(p.id) || isOff(p)) continue;
    for (const z of helpers) {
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
  goTo(cit, "home", [{ x: cit.x, y: cit.y }, ...way.slice(at)]);
}
