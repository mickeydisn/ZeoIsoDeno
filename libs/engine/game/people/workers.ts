/**
 * The citizens: they arrive when there is a fire and a free bed (arrivals.ts, homes.ts), take a post that a path
 * links to their hut and to a depot, then go, pick, carry and drop, again and again.
 *
 *   arriving -> idle -> toPost -> gather -> toDepot -> drop -> toPost -> ...
 *
 * Nothing is random about work: the same state gives the same minute. A citizen that
 * cannot work says why (`why`), in a code of the rules' texts.
 *
 * Here: the step of them all and the dispatch by phase. The phases themselves are in harvest.ts and delivery.ts
 * (harvesters), siteHelp.ts (building sites), porters.ts and builders.ts.
 *
 *   tickCitizens(state, dt, rules)   pure: { state, events }
 *   stepCitizens(ctx, dt)            the same on the private copy of the reducer
 */
import { stepArrivals } from "./arrivals.ts";
import { stepHomes } from "./homes.ts";
import type { Ctx } from "../ctx.ts";
// life systems
import { freeHelper, helpAtWork, moveNear, stroll } from "./lively.ts";
import { nowOf } from "../day/rules.ts";
import { stepDaily } from "../day/dailyLife.ts";
import { stepTrades } from "../research/skills.ts";
import { remember } from "./memory.ts";
import { onTrip } from "../trade/routes.ts";
import { stepHauler } from "../sites/builders.ts";
import { stepRises } from "../sites/rise.ts";
import { stepFar } from "./far.ts";
import { isOff } from "../conf.ts";
import { speedOf } from "../research/effects.ts";
import { findJob, stepAgeWork } from "./jobs.ts";
import { stepPorter } from "../carriers/porters.ts";
import { buildOf } from "../rules/lookup.ts";
import { MAX_STEP, RETRY, walk } from "./walking.ts";
import { placedOf } from "../kinds.ts";
import { release } from "./leaving.ts";
import { reachable } from "../roads/links.ts";
import { stepWorkshops, workshopWhy } from "../work/workshops.ts";
import { cut, fromPlant, gather, pieceSeconds, takeFromGround, toPlant } from "../work/harvest.ts";
import { sowsAt, stepPlanter } from "../work/planting.ts";
import { drop, toDepot } from "../goods/delivery.ts";
import { build, callFirst, findSite, findWork, toSite } from "../sites/siteHelp.ts";
import type { Citizen, GameEvent, GameState, Rules } from "../types.ts";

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

/** Who is in one of these phases and stays in it moved no goods and promised none. */
const STILL: ReadonlySet<string> = new Set(["wait", "toSource", "toWork", "toStore", "toPost", "home", "toSite", "work", "idle", "toSeat", "seat", "toFood", "toBed", "sleep"]);

/** One step of at most MAX_STEP seconds, on the private copy. */
export function stepCitizens(c: Ctx, dt: number) {
  stepHomes(c, dt);
  stepArrivals(c);
  // life: the post workers far from a crowd are computed by rate
  const far = { piece: pieceSeconds, take: takeFromGround };
  const before = c.s.time - dt, lively = c.rules.settings.lively;
  if (lively && Math.floor(c.s.time) !== Math.floor(before)) freeHelper(c, findSite), moveNear(c);
  // (what a site put first lacked may be there now)
  if (Math.floor(c.s.time) !== Math.floor(before)) callFirst(c);
  // the day of each one: its meal, its evening, its night
  const now = lively?.day ? nowOf(c.s, c.rules) : null;
  const look = (cit: Citizen) => lookForWork(c, cit);
  // the free places are counted again only when somebody took or left one, or may have finished a building
  c.open = c.spare = null;
  c.hauls = new Map();
  c.nothing = new Set();
  c.promised = null;
  c.speed = speedOf(c.s, c.rules);
  c.sites = c.s.placed.filter((p) => !p.built || p.due || p.rise);
  if (Math.floor(c.s.time) !== Math.floor(before)) stepAgeWork(c);
  const away = c.rules.settings.trade ? onTrip(c.s) : null; // the merchants on the road
  for (const cit of c.s.citizens) {
    const was = { job: cit.job, stuck: cit.stuck, phase: cit.phase, why: cit.why }, all = c.s.citizens;
    const held = cit.carry?.n ?? 0, from = c.events.length;
    if (away?.has(cit.id) || (!stepDaily(c, cit, dt, now, look) && !stepFar(c, cit, dt, far))) stepCitizen(c, cit, dt);
    forgetCounts(c, cit, was, all);
    remember(c, cit, was.phase, held, from);
  }
  delete c.open;
  delete c.spare;
  delete c.hauls;
  delete c.nothing;
  delete c.promised;
  delete c.helps;
  delete c.speed;
  delete c.sites;
  stepRises(c, dt);
  stepTrades(c, dt);
  stepWorkshops(c, dt);
}

/** Drops what was counted for them all, when this citizen's step may have changed it (`was`: before the step). */
function forgetCounts(c: Ctx, cit: Citizen, was: Pick<Citizen, "job" | "stuck" | "phase" | "why">, all: Citizen[]) {
  const { job, stuck, phase, why } = was;
  if (cit.job !== job || cit.stuck !== stuck || phase === "build" || phase === "fetch" || phase === "haul" || c.s.citizens !== all) c.open = c.spare = null;
  // a place that is stopped, or that has nothing around it, asks for no help
  else if (job !== null && (phase === "gather" || !cit.why !== !why)) c.spare = null;
  if (phase === "build" || phase === "fetch" || phase === "haul") c.hauls!.clear(); // a stable may stand now
  if (c.s.citizens !== all) c.promised = null;
  if (cit.phase !== phase || !STILL.has(phase)) c.nothing!.clear();
}

/** One without a job looks for a post, else for a site, else for somebody to help. */
function lookForWork(c: Ctx, cit: Citizen) {
  findJob(c, cit);
  const was = cit.phase;
  if (cit.job === null) findWork(c, cit);
  if (cit.job === null && cit.phase === was) helpAtWork(c, cit);
}

// ---------- one citizen ----------

/** Sends a citizen to the step of its phase. */
function stepCitizen(c: Ctx, cit: Citizen, dt: number) {
  switch (cit.phase) {
    case "arriving":
    case "home":
      return comeIn(c, cit, dt);
    case "idle":
      return idle(c, cit, dt);
    case "fetch":
    case "haul":
      return stepHauler(c, cit, dt);
    case "toSite":
      return toSite(c, cit, dt);
    case "build":
      return build(c, cit, dt);
    case "toPost":
      return toPost(c, cit, dt);
    case "work":
      return work(c, cit, dt);
    case "wait":
    case "toSource":
    case "toWork":
    case "toStore":
    case "handle":
      return stepPorter(c, cit, dt);
    case "gather":
    case "toPlant":
    case "cut": {
      const at = sowsAt(c, cit);
      if (at) return stepPlanter(c, cit, at.post, at.pl, dt);
      return (cit.phase === "gather" ? gather : cit.phase === "cut" ? cut : toPlant)(c, cit, dt);
    }
    case "fromPlant":
      return fromPlant(c, cit, dt);
    case "toDepot":
      return toDepot(c, cit, dt);
    case "drop":
      return drop(c, cit, dt);
  }
}

function comeIn(c: Ctx, cit: Citizen, dt: number) {
  if (walk(c, cit, dt)) {
    cit.phase = "idle";
    cit.timer = RETRY; // look for a job at once
  }
}

function idle(c: Ctx, cit: Citizen, dt: number) {
  const lively = c.rules.settings.lively;
  cit.timer += dt;
  if (cit.timer < RETRY) return;
  cit.timer = 0;
  findJob(c, cit);
  if (cit.job === null) findWork(c, cit);
  if (lively && cit.job === null && cit.phase === "idle" && !helpAtWork(c, cit)) stroll(c, cit, lively.walk);
}

/** Arrived at the post: what its worker does there depends on the building. */
function toPost(c: Ctx, cit: Citizen, dt: number) {
  if (!walk(c, cit, dt)) return;
  cit.timer = 0;
  const role = cit.job === null ? undefined : buildOf(c.rules, placedOf(c.s, cit.job)?.build ?? "")?.role;
  if (role === "workshop" || role === "school" || role === "trade" || (cit.job !== null && buildOf(c.rules, placedOf(c.s, cit.job)?.build ?? "")?.shop)) cit.phase = "work";
  else if (role === "relay") {
    cit.phase = "wait";
    cit.at = cit.job;
    cit.timer = RETRY; // look for a trip at once
  } else cit.phase = "gather";
}

/** A workshop's worker stays at it; the workshop itself makes the pieces (see workshops.ts). */
function work(c: Ctx, cit: Citizen, dt: number) {
  const place = cit.job === null ? undefined : placedOf(c.s, cit.job);
  const def = place && buildOf(c.rules, place.build);
  if (!place || !(def?.workshop || def?.school || def?.shop || def?.role === "trade") || isOff(place) || cit.quit) return release(c, cit);
  cit.timer += dt;
  if (cit.timer < RETRY) return;
  cit.timer = 0;
  // a school has no batch to explain: its master is at work, or not there
  cit.why = def.workshop ? workshopWhy(c.s, c.rules, place, (_s, a, b) => reachable(c, a).has(b) ? [] : null, cit) : null;
}
