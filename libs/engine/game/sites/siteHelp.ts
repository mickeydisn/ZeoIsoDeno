/**
 * Helping on the building sites: a citizen without a job brings to a site or builds it (toSite -> build), those the
 * player put first before the others.
 */
import type { Ctx } from "../ctx.ts";
import { findHaul } from "./builders.ts";
import { buildOn, peopleShort, waitingStage } from "./building.ts";
import { centerOf } from "../roads/graph.ts";
import { buildOf, unlockOf } from "../rules/lookup.ts";
import { goTo, walk } from "../people/walking.ts";
import { placedOf } from "../kinds.ts";
import { release } from "../people/leaving.ts";
import { routeBetween } from "../roads/links.ts";
import type { Citizen, Placed, Point } from "../types.ts";

/** A citizen builds this fast, next to the player's hands (1): helping never replaces them at the start. */
const HELP_PACE = 0.5;
/** How far from its hut (tiles, in a straight line) a citizen goes to help when no path leads there. */
const HELP_REACH = 14;
/** The same, with the research of the builders. */
const HELP_REACH_FAR = 40;

/** The research of the builders: 1 without it, else its `builders` (2 = they build twice as fast and come from farther). */
function buildersOf(c: Ctx): number {
  let n = 1;
  for (const id of c.s.unlocks) n = Math.max(n, unlockOf(c.rules, id)?.effects.builders ?? 1);
  return n;
}

/** How far (tiles, straight line) one goes to build when no path leads there (also read by siteStatus.ts). */
export const siteReach = (c: Ctx): number => c.rules.settings.lively?.reach ?? (buildersOf(c) > 1 ? HELP_REACH_FAR : HELP_REACH);

/** How many may work at once at a site put first. */
const FIRST_ROOM = 3;

/** How many may work at this site at once. */
export function siteRoom(c: Ctx, p: Placed): number {
  const def = buildOf(c.rules, p.build);
  // nothing to do until the town has grown
  if (def?.stages && peopleShort(c.s, def, p)) return 0;
  // a great work that waits for its materials or its feast: one person is enough
  if (def?.stages && (waitingStage(def, p) || p.progress >= 0.99)) return 1;
  const most = c.rules.settings.lively?.sites ?? 1;
  return p.first ? Math.max(FIRST_ROOM, most) : most;
}

/** What a jobless citizen does for the sites: all for those put first (bring, then build), before anything for another. */
export function findWork(c: Ctx, cit: Citizen): boolean {
  return findHaul(c, cit, true) || findSite(c, cit, true) || findHaul(c, cit) || findSite(c, cit);
}

/**
 * Those without a job who build, walk to build or go to fetch for another site come to one put first, when they are of
 * use there; else they go on. One who carries something finishes its trip. What was built where they were stays.
 */
export function callFirst(c: Ctx): void {
  const first = new Set(c.s.placed.filter((p) => p.first && !p.built).map((p) => p.id));
  if (!first.size) return;
  for (const z of c.s.citizens) {
    if (z.job !== null || z.carry?.n || (z.phase !== "toSite" && z.phase !== "build" && z.phase !== "fetch")) continue;
    if (first.has((z.phase === "fetch" ? z.trip?.work : z.at) ?? -1)) continue;
    // each of the two sets all of its new task, and nothing when it finds none
    const trip = z.trip;
    if (findHaul(c, z, true)) continue;
    if (findSite(c, z, true)) {
      if (trip) delete z.trip;
    }
  }
}

/**
 * A citizen without a job goes to the nearest building site where nobody helps yet (or not enough people, see
 * lively.ts), those put first before the others. `only`: those alone. True: it went.
 */
export function findSite(c: Ctx, cit: Citizen, only = false): boolean {
  const s = c.s;
  let best: { p: Placed; route: Point[] } | null = null;
  let bestLen = Infinity;
  for (const p of c.sites ?? s.placed) {
    if (only && !p.first || best?.p.first && !p.first) continue;
    if (p.built || p.due || s.citizens.filter((z) => z.at === p.id && (z.phase === "toSite" || z.phase === "build")).length >= siteRoom(c, p)) continue;
    const to = centerOf(p), here = { x: cit.x, y: cit.y };
    const d = Math.hypot(to.x - here.x, to.y - here.y);
    const linked = routeBetween(c, cit.home, p.id);
    if (!linked && d > siteReach(c)) continue;
    if (d < bestLen || p.first && !best?.p.first) {
      best = { p, route: linked ?? [here, to] };
      bestLen = d;
    }
  }
  if (!best) return false;
  cit.at = best.p.id;
  cit.why = null;
  goTo(c, cit, "toSite", best.route);
  return true;
}

export function toSite(c: Ctx, cit: Citizen, dt: number) {
  const site = cit.at == null ? undefined : placedOf(c.s, cit.at);
  if (!site || site.built) return release(c, cit); // finished or gone meanwhile
  if (walk(c, cit, dt)) cit.phase = "build";
}

export function build(c: Ctx, cit: Citizen, dt: number) {
  const site = cit.at == null ? undefined : placedOf(c.s, cit.at);
  const def = site && buildOf(c.rules, site.build);
  if (site && def && !site.built) buildOn(c, site, def, dt * HELP_PACE * buildersOf(c));
  if (!site || !def || site.built || (def.stages && peopleShort(c.s, def, site))) release(c, cit);
}
