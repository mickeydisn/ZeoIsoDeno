/**
 * Jobs: which building a citizen without work takes (a post, a workshop, a relay), the reserves
 * a post delivers to, and why a citizen cannot take a job.
 */
import type { Ctx } from "./ctx.ts";
import { route, routeLength } from "./graph.ts";
import { buildOf, nameOf } from "./rules.ts";
import { accepts, isOff, priorityOf } from "./conf.ts";
import { depotRoom, goTo, why } from "./walking.ts";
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
    const r = route(c.s, postId, d.id);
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
  const linkedOnes = depots.filter((d) => route(c.s, postId, d.id));
  if (!linkedOnes.length) return why("no_path_depot");
  if (item !== undefined && !linkedOnes.some((d) => accepts(d, item))) return why("nowhere_to_store");
  return why("depot_full", { build: buildOf(c.rules, linkedOnes[0].build)?.name ?? "" });
}

// ---------- jobs ----------

/** The jobs of the camp: posts, workshops and relays (the carriers' base). */
const JOB_ROLES: readonly string[] = ["post", "workshop", "relay", "school"];

const jobsOf = (c: Ctx) => c.s.placed.filter((p) => p.built && !isOff(p) && JOB_ROLES.includes(buildOf(c.rules, p.build)?.role ?? ""));

/** Is there a place left at this building? A relay has `porters` places, the others one. */
function isOpen(c: Ctx, p: Placed): boolean {
  const def = buildOf(c.rules, p.build)!;
  if (def.role === "relay") return c.s.citizens.filter((z) => z.job === p.id).length < (def.porters ?? 1);
  return p.worker === null;
}

const isStaffed = (c: Ctx, p: Placed) => p.worker !== null || c.s.citizens.some((z) => z.job === p.id);

/** Why this citizen cannot take this job now, or null when it can (and the depot to use, for a post). */
function cannotTake(c: Ctx, cit: Citizen, post: Placed): { why: Why } | { depot: Placed | null } {
  const def = buildOf(c.rules, post.build)!;
  if (!route(c.s, cit.home, post.id)) return { why: why("no_path_home", { build: def.name }) };
  if (def.role !== "post") return { depot: null };
  const ex = def.extractor!;
  if (post.supply !== null && post.supply < ex.need) return { why: why(ex.fewCode ?? "few_trees", { n: post.supply, need: ex.need }) };
  if (post.empty === "plants_gone") return { why: why("plants_gone", { item: nameOf(c.rules, ex.item) }) };
  const depot = bestDepotAny(c, post.id, ex.item);
  if (!depot) return { why: noDepotWhy(c, post.id, ex.item) };
  return { depot };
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
  const open = [...jobs.filter((p) => isOpen(c, p) && !isStaffed(c, p)), ...jobs.filter((p) => isOpen(c, p) && isStaffed(c, p))];
  // the buildings set to priority 2 are served first, then the normal ones, then those set to 0 (the order above is kept inside each)
  open.sort((a, b) => priorityOf(b) - priorityOf(a));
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
    const def = buildOf(c.rules, post.build)!;
    cit.depot = can.depot ? can.depot.id : null;
    if (def.role !== "relay") post.worker = cit.id;
    cit.job = post.id;
    cit.carry = null; // what was left in the hands of a former job is not this job's
    cit.why = null;
    goTo(cit, "toPost", route(s, cit.home, post.id)!);
    c.events.push({ type: "citizenWorks", id: cit.id, post: post.id });
    return;
  }
  cit.why = reason;
}

/**
 * A carrier that has nothing to carry and is not alone at its relay lets go of its place when a
 * building elsewhere has no worker at all (and a path links its hut to it): it walks home and
 * takes that job.
 */
export function shouldMove(c: Ctx, cit: Citizen): boolean {
  const mates = c.s.citizens.filter((z) => z.job === cit.job && z !== cit);
  if (!mates.length) return false;
  return jobsOf(c).some((p) => p.id !== cit.job && isOpen(c, p) && !isStaffed(c, p) && !("why" in cannotTake(c, cit, p)));
}

/** A linked depot, even a full one (a full depot only makes the citizen wait). */
function bestDepotAny(c: Ctx, postId: number, item?: string): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const d of c.s.placed) {
    if (!d.built || buildOf(c.rules, d.build)?.role !== "depot") continue;
    if (item !== undefined && !accepts(d, item)) continue;
    const r = route(c.s, postId, d.id);
    if (!r) continue;
    const len = routeLength(r);
    if (len < bestLen) {
      best = d;
      bestLen = len;
    }
  }
  return best;
}
