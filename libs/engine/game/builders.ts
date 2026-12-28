/**
 * Ghost sites and builders. A building placed with `plan: true` costs nothing at once: it keeps the
 * pieces it needs (`Placed.due`). Jobless citizens take them from a reserve and carry them there
 * (phases fetch, then haul); the player can also bring them by working on the site.
 * Once everything is there, the site is built like any other.
 */
import { builtOf, placedOf } from "./kinds.ts";
import type { Ctx } from "./ctx.ts";
import { count, remove } from "./inventory.ts";
import { centerOf } from "./graph.ts";
import { used } from "./stats.ts";
import { amountOf, takeFrom } from "./piles.ts";
import { carryOf } from "./effects.ts";
import { goTo, walk } from "./walking.ts";
import { release } from "./leaving.ts";
import { routeBetween } from "./links.ts";
import type { Citizen, Placed, Point } from "./types.ts";

/** What a building waits for: the pieces of a ghost site, or those of its improvement (rise.ts). */
const wantedOf = (p: Placed) => p.due ?? p.rise?.due;

/** How far (tiles, straight line) a builder goes when no path leads there. */
const HAUL_REACH = 40;

/** May `cit` go to `site` to bring it something? (near enough, or a path from its home; siteStatus.ts says the same) */
export const haulerReaches = (c: Ctx, cit: Citizen, site: Placed): boolean => distance(cit, centerOf(site)) <= HAUL_REACH || !!routeBetween(c, cit.home, site.id);

/** Pieces of `item` the builders already carry to this site, or are going to fetch. */
export function coming(c: Ctx, site: number, item: string): number {
  const load = carryOf(c.s, c.rules);
  let n = 0;
  for (const z of c.s.citizens) {
    if (z.trip?.work !== site || z.trip.item !== item) continue;
    if (z.phase === "fetch") n += load;
    if (z.phase === "haul") n += z.carry?.n ?? 0;
  }
  return n;
}

export const depotsOf = (c: Ctx) => builtOf(c.s, c.rules, "depot");
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * A jobless citizen looks for a building that waits for pieces a reserve holds: a site the player put first
 * (`Placed.first`) before the others, then the nearest. `only`: the sites put first alone. True: it went.
 */
export function findHaul(c: Ctx, cit: Citizen, only = false): boolean {
  const sites = (c.sites ?? c.s.placed).filter((p) => wantedOf(p)?.length && (!only || p.first));
  if (!sites.length) return false;
  const here = { x: cit.x, y: cit.y };
  sites.sort((a, b) => Number(!!b.first) - Number(!!a.first) || distance(here, centerOf(a)) - distance(here, centerOf(b)));
  for (const site of sites) {
    if (!haulerReaches(c, cit, site)) continue;
    for (const st of wantedOf(site)!) {
      if (st.n <= coming(c, site.id, st.id)) continue;
      const from = depotsOf(c).filter((d) => amountOf(d.store, st.id) > 0).sort((a, b) => distance(here, centerOf(a)) - distance(here, centerOf(b)))[0];
      if (!from) continue;
      cit.at = site.id;
      cit.why = null;
      cit.trip = { work: site.id, source: from.id, item: st.id };
      goTo(c, cit, "fetch", [here, centerOf(from)]);
      return true;
    }
  }
  return false;
}

/** The load goes back to a reserve (the site is gone or needs no more of it). */
function giveBack(c: Ctx, cit: Citizen) {
  release(c, cit); // what it holds is put down on the way (leaving.ts)
}

/** Takes `n` pieces of what the site waits for. The site is ready once nothing is left. */
function arrived(c: Ctx, site: Placed, item: string, n: number) {
  const left = wantedOf(site)!.map((x) => x.id === item ? { id: x.id, n: x.n - n } : x).filter((x) => x.n > 0);
  if (site.due) {
    if (left.length) site.due = left;
    else delete site.due;
  } else {
    site.rise!.due = left;
    const slot = site.rise!.got.find((x) => x.id === item);
    if (slot) slot.n += n;
    else site.rise!.got.push({ id: item, n });
  }
  used(c, item, n);
}

export function stepHauler(c: Ctx, cit: Citizen, dt: number) {
  const trip = cit.trip;
  const site = trip ? placedOf(c.s, trip.work) : undefined;
  const want = site && wantedOf(site)?.find((x) => x.id === trip!.item)?.n || 0;
  if (!trip || !site || want <= 0) return giveBack(c, cit);
  if (!walk(c, cit, dt)) return;
  if (cit.phase === "fetch") {
    const depot = trip.source === null ? undefined : placedOf(c.s, trip.source);
    const n = depot ? Math.min(carryOf(c.s, c.rules), want, amountOf(depot.store, trip.item!)) : 0;
    if (!depot || n <= 0) return release(c, cit);
    takeFrom(depot.store, trip.item!, n);
    cit.carry = { id: trip.item!, n };
    c.events.push({ type: "hauled", id: cit.id, site: site.id, item: trip.item!, n });
    goTo(c, cit, "haul", routeBetween(c, depot.id, site.id) ?? [{ x: cit.x, y: cit.y }, centerOf(site)]);
    return;
  }
  const n = Math.min(want, cit.carry?.n ?? 0);
  if (n > 0) {
    arrived(c, site, trip.item!, n);
    cit.carry!.n -= n;
    c.events.push({ type: "hauled", id: cit.id, site: site.id, item: trip.item!, n });
  }
  if (cit.carry && cit.carry.n <= 0) cit.carry = null;
  if (!site.built && !site.due && !cit.carry) {
    // the last piece is there: this builder starts the work
    delete cit.trip;
    cit.phase = "build";
    return;
  }
  giveBack(c, cit);
}

/** The player works on a ghost site, or brings for an improvement: the bag gives what it can. */
export function payFromBag(c: Ctx, site: Placed) {
  for (const st of [...wantedOf(site) ?? []]) {
    const n = Math.min(st.n, count(c.s.inventory, st.id));
    if (n <= 0) continue;
    c.s.inventory = remove(c.s.inventory, st.id, n)!;
    arrived(c, site, st.id, n);
  }
}
