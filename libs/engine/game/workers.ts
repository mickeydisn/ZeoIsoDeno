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
import { centerOf, route, tileKey } from "./graph.ts";
import { bestDepot, findJob, noDepotWhy } from "./jobs.ts";
import { stepPorter } from "./porters.ts";
import { buildOf, harvestRuleFor, nameOf } from "./rules.ts";
import { made, picked } from "./stats.ts";
import {
  carryOf,
  depotRoom,
  goTo,
  MAX_STEP,
  placedOf,
  fedFactor,
  housesBonus,
  postsFactor,
  release,
  RETRY,
  routeBetween,
  stockTotal,
  walk,
  why,
} from "./walking.ts";
import { stepWorkshops, workshopWhy } from "./workshops.ts";
import { finishBuild } from "./building.ts";
import type { Citizen, ExtractorDef, GameEvent, GameState, Placed, Rules } from "./types.ts";

// what other files import from here
export { carryOf, depotRoom, MAX_STEP, stockTotal };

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
  stepWorkshops(c, dt);
}

// ---------- arrivals ----------

function beds(c: Ctx): number {
  let n = 0;
  for (const p of c.s.placed) {
    if (!p.built) continue;
    const def = buildOf(c.rules, p.build);
    if (def && (def.role === "home" || def.role === "house")) n += (def.houses ?? 0) + housesBonus(c.s, c.rules);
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
    if (used < (def.houses ?? 0) + housesBonus(c.s, c.rules)) return p;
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

// ---------- the builders ----------

/** How many citizens may help on building sites: the best research. */
function buildersAllowed(c: Ctx): number {
  let n = 0;
  for (const id of c.s.unlocks) n = Math.max(n, c.rules.unlocks.find((u) => u.id === id)?.effects.builders ?? 0);
  return n;
}

/** A citizen with no job goes to the nearest building site that a path links to its hut (the research of the builders). */
function findSite(c: Ctx, cit: Citizen) {
  const s = c.s;
  const allowed = buildersAllowed(c);
  if (allowed <= 0) return;
  if (s.citizens.filter((z) => z.phase === "toSite" || z.phase === "build").length >= allowed) return;
  let best: { p: Placed; r: ReturnType<typeof route> } | null = null;
  let bestLen = Infinity;
  for (const p of s.placed) {
    if (p.built) continue;
    const r = routeBetween(c, cit.home, p.id);
    if (!r) continue;
    let len = 0;
    for (let i = 1; i < r.length; i++) len += Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y);
    if (len < bestLen) {
      best = { p, r };
      bestLen = len;
    }
  }
  if (!best || !best.r) return;
  cit.at = best.p.id;
  cit.why = null;
  goTo(cit, "toSite", best.r);
}

// ---------- one citizen ----------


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
      if (cit.job === null) findSite(c, cit);
      return;
    }
    case "toSite": {
      if (!walk(c, cit, dt)) return;
      cit.phase = "build";
      cit.timer = 0;
      return;
    }
    case "build": {
      // finishes the building site it stands at, at the pace of the player's hands
      const site = cit.at === undefined || cit.at === null ? undefined : placedOf(s, cit.at);
      const sdef = site && buildOf(c.rules, site.build);
      if (!site || !sdef || site.built) return release(c, cit);
      site.progress = Math.min(1, site.progress + dt / sdef.seconds);
      if (site.progress >= 1) {
        finishBuild(c, site, sdef);
        release(c, cit);
      }
      return;
    }
    case "toPost": {
      if (!walk(c, cit, dt)) return;
      cit.timer = 0;
      const role = cit.job === null ? undefined : buildOf(c.rules, placedOf(s, cit.job)?.build ?? "")?.role;
      if (role === "workshop" || role === "school") cit.phase = "work";
      else if (role === "relay") {
        cit.phase = "wait";
        cit.at = cit.job;
        cit.timer = RETRY; // look for a trip at once
      } else cit.phase = "gather";
      return;
    }
    case "work": {
      // a workshop's worker stays at it; the workshop itself makes the pieces (see workshops.ts)
      const work = cit.job === null ? undefined : placedOf(s, cit.job);
      const wdef = work && buildOf(c.rules, work.build);
      if (!work || !(wdef?.workshop || wdef?.school)) return release(c, cit);
      cit.timer += dt;
      if (cit.timer < RETRY) return;
      cit.timer = 0;
      // a school has no batch to explain: its master is at work, or not there
      cit.why = wdef.workshop ? workshopWhy(s, c.rules, work, (_s, a, b) => routeBetween(c, a, b)) : null;
      return;
    }
    case "wait":
    case "toSource":
    case "toWork":
    case "toStore":
    case "handle":
      return stepPorter(c, cit, dt);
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
        const unit = 60 / (ex.perMin * postsFactor(s, c.rules) * fedFactor(s, c.rules));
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
  const mid = centerOf(post); // a big post (3 x 3) takes from the plants around its middle
  for (const pl of near(mid.x, mid.y, ex.radius)) {
    const rule = harvestRuleFor(c.rules, pl.sheet, pl.label);
    if (!rule?.gives || rule.gives.id !== ex.item) continue;
    const until = s.harvested[tileKey(pl.x, pl.y)];
    if (until !== undefined) {
      if (until !== null) coming = true;
      continue;
    }
    const d = Math.hypot(pl.x - mid.x, pl.y - mid.y);
    if (!best || d < best.d || (d === best.d && (pl.x < best.x || (pl.x === best.x && pl.y < best.y)))) {
      best = { x: pl.x, y: pl.y, d, n: pl.n ?? rule.gives.n, regrow: rule.regrow };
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
