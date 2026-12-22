/**
 * Jobs: which building a citizen without work takes (a post, a workshop, a relay), the reserves
 * a post delivers to, and why a citizen cannot take a job.
 */
import type { Ctx } from "./ctx.ts";
import { routeLength } from "./graph.ts";
import { buildOf, goneCode, nameOf } from "./rules.ts";
import { accepts, crewOf, isOff, priorityOf, wantedOf } from "./conf.ts";
import { depotRoom, fullWhy, goTo, routeBetween, why } from "./walking.ts";
import { centerOf } from "./graph.ts";
import { seedComing } from "./nourriture.ts";
import type { Citizen, Placed, Why } from "./types.ts";

/** The linked depot with room that is the shortest way from the post. */
export function bestDepot(c: Ctx, postId: number, item?: string): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const d of c.s.placed) {
    const def = buildOf(c.rules, d.build);
    if (!d.built || def?.role !== "depot") continue;
    if (item !== undefined && !accepts(d, item)) continue; // a reserve set to take other things only
    if (depotRoom(d, def) <= 0) continue;
    const r = routeBetween(c, postId, d.id);
    if (!r) continue;
    const len = routeLength(r);
    if (len < bestLen) {
      best = d;
      bestLen = len;
    }
  }
  return best;
}

/** Why a full-handed citizen finds no depot. */
export function noDepotWhy(c: Ctx, postId: number, item?: string): Why {
  const depots = c.s.placed.filter((d) => d.built && buildOf(c.rules, d.build)?.role === "depot");
  if (!depots.length) return why("no_depot_built");
  const linkedOnes = depots.filter((d) => routeBetween(c, postId, d.id));
  if (!linkedOnes.length) return why("no_path_depot");
  if (item !== undefined && !linkedOnes.some((d) => accepts(d, item))) return why("nowhere_to_store");
  return fullWhy(c.rules, linkedOnes.find((d) => item === undefined || accepts(d, item)) ?? linkedOnes[0]);
}

// ---------- jobs ----------

/** The jobs of the camp: posts, workshops and relays (the carriers' base). */
const JOB_ROLES: readonly string[] = ["post", "workshop", "relay", "school"];

const jobsOf = (c: Ctx) => c.s.placed.filter((p) => p.built && !isOff(p) && JOB_ROLES.includes(buildOf(c.rules, p.build)?.role ?? ""));

/** Is there a place left at this building? As many people as wanted (see `conf.crew`): one, a relay all its places. */
function isOpen(c: Ctx, p: Placed): boolean {
  return crewOf(c.s, p).length < wantedOf(buildOf(c.rules, p.build)!, p);
}


const isStaffed = (c: Ctx, p: Placed) => c.s.citizens.some((z) => z.job === p.id);

/** Why this citizen cannot take this job now, or null when it can (and the depot to use, for a post). */
function cannotTake(c: Ctx, cit: Citizen, post: Placed): { why: Why } | { depot: Placed | null } {
  const def = buildOf(c.rules, post.build)!;
  if (!routeBetween(c, cit.home, post.id)) return { why: why("no_path_home", { build: def.name }) };
  if (def.role !== "post") return { depot: null };
  const ex = def.extractor!;
  if (post.supply !== null && post.supply < ex.need) return { why: why(ex.fewCode ?? "few_trees", { n: post.supply, need: ex.need }) };
  const gone = goneCode(ex); // a seed on its way keeps the plant post waiting
  if (post.empty === gone && !(gone === "plants_gone" && seedComing(c, centerOf(post), ex.radius, ex.item))) return { why: why(gone, { item: nameOf(c.rules, ex.item) }) };
  const depot = bestDepotAny(c, post.id, ex.item);
  if (!depot) return { why: noDepotWhy(c, post.id, ex.item) };
  return { depot };
}

/** The jobs with a free place: those with nobody first, then the places in addition, each by priority. */
export function placesOpen(c: Ctx): Placed[] {
  const byPriority = (a: Placed, b: Placed) => priorityOf(b) - priorityOf(a);
  const jobs = jobsOf(c);
  // one pass over the citizens: asked for each job, it froze the game in a big town
  const crew = new Map<number, number>(), staffed = new Set<number>();
  for (const z of c.s.citizens) {
    if (z.job === null) continue;
    staffed.add(z.job);
    if (!z.stuck) crew.set(z.job, (crew.get(z.job) ?? 0) + 1);
  }
  const open = jobs.filter((p) => (crew.get(p.id) ?? 0) < wantedOf(buildOf(c.rules, p.build)!, p));
  return [
    ...open.filter((p) => !staffed.has(p.id)).sort(byPriority),
    ...open.filter((p) => staffed.has(p.id)).sort(byPriority),
  ];
}

/**
 * Takes a job that the paths link to the hut, or says why not. A building without any worker
 * comes first (the oldest first), then the second carrier of a relay. A post also needs a reserve linked.
 */
export function findJob(c: Ctx, cit: Citizen) {
  const s = c.s;
  const jobs = jobsOf(c);
  if (!jobs.length) {
    cit.why = why("no_post");
    return;
  }
  // fair: first one person at every building that has nobody, by priority (2, then 1, then 0; the oldest first),
  // then the places in addition, by priority too
  const open = placesOpen(c);
  if (!open.length) {
    cit.why = why("post_taken");
    return;
  }
  let reason: Why = why("no_path_home");
  for (const post of open) {
    const can = cannotTake(c, cit, post);
    if ("why" in can) {
      reason = can.why;
      continue;
    }
    takeJob(c, cit, post, can.depot);
    return;
  }
  cit.why = reason;
}

/** The citizen goes to work at `post` (the paths link it to its hut). `depot`: where a post's pieces go. */
export function takeJob(c: Ctx, cit: Citizen, post: Placed, depot: Placed | null) {
  const def = buildOf(c.rules, post.build)!;
  cit.depot = depot ? depot.id : null;
  if (def.role !== "relay" && (post.worker === null || !c.s.citizens.some((z) => z.id === post.worker))) post.worker = cit.id;
  cit.job = post.id;
  cit.since = c.s.time;
  cit.carry = null; // what was left in the hands of a former job is not this job's
  cit.why = null;
  goTo(cit, "toPost", routeBetween(c, cit.home, post.id)!);
  c.events.push({ type: "citizenWorks", id: cit.id, post: post.id });
}

/**
 * The player asked for more people at `post`: the free citizens that a path links to it, the nearest
 * first, come at once. When there is none, the next one that is freed takes the place (see `findJob`).
 */
export function callCrew(c: Ctx, post: Placed) {
  const def = buildOf(c.rules, post.build);
  if (!def || !post.built || isOff(post)) return;
  while (isOpen(c, post)) {
    let best: { cit: Citizen; depot: Placed | null } | null = null;
    let bestLen = Infinity;
    for (const cit of c.s.citizens) {
      if (cit.job !== null || cit.phase === "arriving" || cit.phase === "toSite" || cit.phase === "build") continue;
      const can = cannotTake(c, cit, post);
      if ("why" in can) continue;
      const d = Math.hypot(cit.x - post.x, cit.y - post.y);
      if (d < bestLen) {
        best = { cit, depot: can.depot };
        bestLen = d;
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
  const mates = c.s.citizens.filter((z) => z.job === cit.job && z !== cit);
  if (!mates.length) return false;
  return jobsOf(c).some((p) => p.id !== cit.job && isOpen(c, p) && !isStaffed(c, p) && !("why" in cannotTake(c, cit, p)));
}

/** A linked depot, even a full one (a full depot only makes the citizen wait). */
export function bestDepotAny(c: Ctx, postId: number, item?: string): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const d of c.s.placed) {
    if (!d.built || buildOf(c.rules, d.build)?.role !== "depot") continue;
    if (item !== undefined && !accepts(d, item)) continue;
    const r = routeBetween(c, postId, d.id);
    if (!r) continue;
    const len = routeLength(r);
    if (len < bestLen) {
      best = d;
      bestLen = len;
    }
  }
  return best;
}
