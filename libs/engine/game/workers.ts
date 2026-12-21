/**
 * The citizens: they arrive when there is a fire and a free bed, take a post that a path
 * links to their hut and to a depot, then go, pick, carry and drop, again and again.
 *
 *   arriving -> idle -> toPost -> gather -> toDepot -> drop -> toPost -> ...
 *
 * Nothing is random about work: the same state gives the same minute. A citizen that
 * cannot work says why (`why`), in a code of the rules' texts.
 *
 *   tickCitizens(state, dt, rules)   pure: { state, events }
 *   stepCitizens(ctx, dt)            the same on the private copy of the reducer
 */
import type { Ctx } from "./ctx.ts";
import { random } from "./ctx.ts";
import { centerOf, route, routeLength, tileKey } from "./graph.ts";
import { buildOf, harvestRuleFor, nameOf } from "./rules.ts";
import { made, picked } from "./stats.ts";
import type { BuildDef, Citizen, ExtractorDef, GameEvent, GameState, Placed, Point, Rules, Why } from "./types.ts";

/** How often (game seconds) a waiting citizen looks again. */
const RETRY = 1;
/** A step of the simulation is never longer than this, so a big `dt` walks the same way as small ones. */
export const MAX_STEP = 0.25;

const placedOf = (s: GameState, id: number) => s.placed.find((p) => p.id === id);

/** Pieces a carrier takes in one trip: the starting load, or the best research. */
export function carryOf(s: GameState, rules: Rules): number {
  let n = rules.settings.carry;
  for (const id of s.unlocks) {
    const c = rules.unlocks.find((u) => u.id === id)?.effects.carry;
    if (c !== undefined && c > n) n = c;
  }
  return n;
}

export const stockTotal = (p: Placed) => p.store.reduce((n, st) => n + st.n, 0);

/** Pieces that still fit in a depot. */
export function depotRoom(p: Placed, def: BuildDef | undefined): number {
  return Math.max(0, (def?.capacity ?? 0) - stockTotal(p));
}

const why = (code: string, vars?: Why["vars"]): Why => ({ code, ...(vars ? { vars } : {}) });

/** Pure version: `state` is not touched. */
export function tickCitizens(state: GameState, dt: number, rules: Rules): { state: GameState; events: GameEvent[] } {
  const c: Ctx = { s: structuredClone(state), rules, events: [] };
  for (let left = dt; left > 1e-9;) {
    const step = Math.min(MAX_STEP, left);
    left -= step;
    stepCitizens(c, step);
  }
  return { state: c.s, events: c.events };
}

/** One step of at most MAX_STEP seconds, on the private copy. */
export function stepCitizens(c: Ctx, dt: number) {
  arrivals(c);
  for (const cit of c.s.citizens) stepCitizen(c, cit, dt);
}

// ---------- arrivals ----------

function beds(c: Ctx): number {
  let n = 0;
  for (const p of c.s.placed) {
    if (!p.built) continue;
    const def = buildOf(c.rules, p.build);
    if (def && (def.role === "home" || def.role === "house")) n += def.houses ?? 0;
  }
  return n;
}

/** A hut of the camp with a free bed. */
function freeHome(c: Ctx): Placed | null {
  for (const p of c.s.placed) {
    if (!p.built) continue;
    const def = buildOf(c.rules, p.build);
    if (!def || (def.role !== "home" && def.role !== "house")) continue;
    const used = c.s.citizens.filter((z) => z.home === p.id).length;
    if (used < (def.houses ?? 0)) return p;
  }
  return null;
}

function arrivals(c: Ctx) {
  const s = c.s;
  const fire = s.placed.some((p) => p.built && buildOf(c.rules, p.build)?.role === "fire");
  const free = fire && s.citizens.length < beds(c);
  if (!free) {
    s.arrivalAt = null;
    return;
  }
  const set = c.rules.settings;
  if (s.arrivalAt === null) s.arrivalAt = s.time + (s.citizens.length === 0 ? set.arrivalFirst : set.arrivalEvery);
  if (s.time < s.arrivalAt) return;
  const home = freeHome(c);
  s.arrivalAt = null;
  if (!home) return;
  const h = centerOf(home);
  const dx = s.world.arrival.x - h.x, dy = s.world.arrival.y - h.y;
  const len = Math.hypot(dx, dy);
  const d = Math.min(len, set.arrivalDistance);
  const ux = len > 1e-6 ? dx / len : -1, uy = len > 1e-6 ? dy / len : 0;
  const start = { x: h.x + ux * d, y: h.y + uy * d };
  const names = set.names;
  const cit: Citizen = {
    id: s.nextId++,
    name: names[Math.floor(random(s) * names.length) % names.length],
    home: home.id,
    job: null,
    depot: null,
    phase: "arriving",
    x: start.x,
    y: start.y,
    carry: null,
    route: [h],
    leg: 0,
    timer: 0,
    why: null,
  };
  s.citizens.push(cit);
  c.events.push({ type: "citizenArrived", id: cit.id, x: cit.x, y: cit.y });
}

// ---------- one citizen ----------

/** Walks along the route; true when the end is reached. */
function walk(c: Ctx, cit: Citizen, dt: number): boolean {
  let reach = c.rules.settings.citizenSpeed * dt;
  while (cit.leg < cit.route.length) {
    const to = cit.route[cit.leg];
    const dx = to.x - cit.x, dy = to.y - cit.y;
    const d = Math.hypot(dx, dy);
    if (d <= reach) {
      cit.x = to.x;
      cit.y = to.y;
      reach -= d;
      cit.leg++;
    } else {
      cit.x += dx / d * reach;
      cit.y += dy / d * reach;
      return false;
    }
  }
  return true;
}

function goTo(cit: Citizen, phase: Citizen["phase"], points: Point[]) {
  cit.phase = phase;
  cit.route = points;
  cit.leg = 1; // point 0 is where the citizen already stands (the middle of a building)
  cit.timer = 0;
}

function stepCitizen(c: Ctx, cit: Citizen, dt: number) {
  const s = c.s;
  const set = c.rules.settings;
  switch (cit.phase) {
    case "arriving":
    case "home": {
      if (walk(c, cit, dt)) {
        cit.phase = "idle";
        cit.timer = RETRY; // look for a job at once
      }
      return;
    }
    case "idle": {
      cit.timer += dt;
      if (cit.timer < RETRY) return;
      cit.timer = 0;
      findJob(c, cit);
      return;
    }
    case "toPost": {
      if (!walk(c, cit, dt)) return;
      cit.phase = "gather";
      cit.timer = 0;
      return;
    }
    case "gather": {
      const post = cit.job === null ? undefined : placedOf(s, cit.job);
      const ex = post && buildOf(c.rules, post.build)?.extractor;
      if (!post || !ex) return release(c, cit);
      if (post.supply !== null && post.supply < ex.need) {
        cit.why = why(ex.fewCode ?? "few_trees", { n: post.supply, need: ex.need });
        return;
      }
      const cap = carryOf(s, c.rules);
      const carry = cit.carry ?? (cit.carry = { id: ex.item, n: 0 });
      if (carry.n < cap) {
        cit.why = null;
        cit.timer += dt;
        const unit = 60 / ex.perMin;
        while (cit.timer >= unit && carry.n < cap) {
          // a piece comes from a real plant near the post, which is then taken from the world
          const took = takeFromGround(c, post, ex);
          if (took !== "ok") {
            post.empty = took === "gone" ? "plants_gone" : "plants_regrow";
            cit.timer = unit - RETRY; // look again in a second
            break;
          }
          delete post.empty;
          cit.timer -= unit;
          carry.n++;
          picked(c, ex.item, post.id);
        }
        if (carry.n < cap && !post.empty) return;
        if (post.empty) {
          const code = post.empty;
          cit.why = why(code, { item: nameOf(c.rules, ex.item) });
          if (carry.n === 0) {
            // nothing in hand: a post whose plants will never come back lets its worker go
            if (code === "plants_gone") release(c, cit);
            return;
          }
          // a partial load is carried to the depot rather than kept
        }
        cit.timer = RETRY; // choose a depot now
      }
      // the load is full: look for a depot
      cit.timer += dt;
      if (cit.timer < RETRY) return;
      cit.timer = 0;
      const depot = bestDepot(c, post.id);
      if (!depot) {
        cit.why = noDepotWhy(c, post.id);
        return;
      }
      cit.depot = depot.id;
      cit.why = null;
      goTo(cit, "toDepot", route(s, post.id, depot.id)!);
      return;
    }
    case "toDepot": {
      if (!walk(c, cit, dt)) return;
      cit.phase = "drop";
      cit.timer = 0;
      return;
    }
    case "drop": {
      cit.timer += dt;
      if (cit.timer < set.dropSeconds) return;
      const depot = cit.depot === null ? undefined : placedOf(s, cit.depot);
      const def = depot && buildOf(c.rules, depot.build);
      const carry = cit.carry;
      if (!depot || !def || !carry) return release(c, cit);
      const room = depotRoom(depot, def);
      const put = Math.min(room, carry.n);
      if (put <= 0) {
        cit.why = why("depot_full", { build: def.name });
        cit.timer = set.dropSeconds - RETRY; // look again in a second
        return;
      }
      const slot = depot.store.find((x) => x.id === carry.id);
      if (slot) slot.n += put;
      else depot.store.push({ id: carry.id, n: put });
      made(c, carry.id, put, cit.job ?? undefined, false);
      c.events.push({ type: "delivered", id: cit.id, item: carry.id, n: put, depot: depot.id });
      carry.n -= put;
      if (carry.n > 0) {
        cit.why = why("depot_full", { build: def.name });
        cit.timer = set.dropSeconds - RETRY;
        return;
      }
      cit.carry = null;
      cit.why = null;
      const back = cit.job === null ? null : route(s, depot.id, cit.job);
      if (back) goTo(cit, "toPost", back);
      else release(c, cit); // the path was cut: go home and look again
      return;
    }
  }
}

/**
 * One piece for a post, taken from the nearest plant alive around it: the plant is marked taken
 * once all its pieces are gone (it grows back after its `regrow`, or never for a rock).
 *   "ok"     a piece was taken (or the world is unknown: nothing to take from, the post works);
 *   "regrow" no plant now, but some grow back: wait;
 *   "gone"   no plant alive and none coming back: the post is dry for good.
 */
function takeFromGround(c: Ctx, post: Placed, ex: ExtractorDef): "ok" | "regrow" | "gone" {
  const near = c.view?.near;
  if (!near) return "ok";
  const s = c.s;
  let best: { x: number; y: number; d: number; n: number; regrow: number | null } | null = null;
  let coming = false;
  for (const pl of near(post.x, post.y, ex.radius)) {
    const rule = harvestRuleFor(c.rules, pl.sheet, pl.label);
    if (!rule?.gives || rule.gives.id !== ex.item) continue;
    const until = s.harvested[tileKey(pl.x, pl.y)];
    if (until !== undefined) {
      if (until !== null) coming = true;
      continue;
    }
    const d = Math.hypot(pl.x - post.x, pl.y - post.y);
    if (!best || d < best.d || (d === best.d && (pl.x < best.x || (pl.x === best.x && pl.y < best.y)))) {
      best = { x: pl.x, y: pl.y, d, n: rule.gives.n, regrow: rule.regrow };
    }
  }
  if (!best) return coming ? "regrow" : "gone";
  const key = tileKey(best.x, best.y);
  const taken = (s.hits[key] ?? 0) + 1;
  const done = taken >= best.n;
  if (done) {
    s.harvested[key] = best.regrow === null ? null : s.time + best.regrow;
    delete s.hits[key];
  } else s.hits[key] = taken;
  c.events.push({ type: "plantTaken", post: post.id, x: best.x, y: best.y, item: ex.item, done, regrow: best.regrow });
  return "ok";
}

/** The citizen leaves its post (it was lost or the way is cut) and walks home. */
function release(c: Ctx, cit: Citizen) {
  const post = cit.job === null ? undefined : placedOf(c.s, cit.job);
  if (post && post.worker === cit.id) post.worker = null;
  cit.job = null;
  cit.depot = null;
  const home = placedOf(c.s, cit.home);
  cit.phase = "home";
  cit.route = home ? [centerOf(home)] : [];
  cit.leg = 0;
  cit.timer = 0;
}

/** The linked depot with room that is the shortest way from the post. */
function bestDepot(c: Ctx, postId: number): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const d of c.s.placed) {
    const def = buildOf(c.rules, d.build);
    if (!d.built || def?.role !== "depot") continue;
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
function noDepotWhy(c: Ctx, postId: number): Why {
  const depots = c.s.placed.filter((d) => d.built && buildOf(c.rules, d.build)?.role === "depot");
  if (!depots.length) return why("no_depot_built");
  const linkedOnes = depots.filter((d) => route(c.s, postId, d.id));
  if (!linkedOnes.length) return why("no_path_depot");
  return why("depot_full", { build: buildOf(c.rules, linkedOnes[0].build)?.name ?? "" });
}

// ---------- jobs ----------

/** Takes a post that the paths link to the hut and to a depot, or says why not. */
function findJob(c: Ctx, cit: Citizen) {
  const s = c.s;
  const free = s.placed.filter((p) => p.built && buildOf(c.rules, p.build)?.role === "post");
  const open = free.filter((p) => p.worker === null);
  if (!free.length) {
    cit.why = why("no_post");
    return;
  }
  if (!open.length) {
    cit.why = why("post_taken");
    return;
  }
  let reason: Why = why("no_path_home");
  for (const post of open) {
    const ex = buildOf(c.rules, post.build)!.extractor!;
    const toHome = route(s, cit.home, post.id);
    if (!toHome) {
      reason = why("no_path_home", { build: buildOf(c.rules, post.build)!.name });
      continue;
    }
    if (post.supply !== null && post.supply < ex.need) {
      reason = why(ex.fewCode ?? "few_trees", { n: post.supply, need: ex.need });
      continue;
    }
    if (post.empty === "plants_gone") {
      reason = why("plants_gone", { item: nameOf(c.rules, ex.item) });
      continue;
    }
    const depot = bestDepotAny(c, post.id);
    if (!depot) {
      reason = noDepotWhy(c, post.id);
      continue;
    }
    post.worker = cit.id;
    cit.job = post.id;
    cit.depot = depot.id;
    cit.why = null;
    goTo(cit, "toPost", toHome);
    c.events.push({ type: "citizenWorks", id: cit.id, post: post.id });
    return;
  }
  cit.why = reason;
}

/** A linked depot, even a full one (a full depot only makes the citizen wait). */
function bestDepotAny(c: Ctx, postId: number): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const d of c.s.placed) {
    if (!d.built || buildOf(c.rules, d.build)?.role !== "depot") continue;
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
