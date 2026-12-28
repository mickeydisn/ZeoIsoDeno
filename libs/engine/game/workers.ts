import { groveOf } from "./growing.ts";
/**
 * The citizens: they arrive when there is a fire and a free bed (arrivals.ts, homes.ts), take a post that a path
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
import { roomFor as storeRoom } from "./stacks.ts";
import { limitWhy } from "./limits.ts";
import { wayFrom } from "./inside.ts";
import { stepArrivals } from "./arrivals.ts";
import { stepHomes } from "./homes.ts";
import type { Ctx } from "./ctx.ts";
// life systems
import { freeHelper, helpAtWork, moveNear, stroll } from "./lively.ts";
import { nowOf, paceOf, stepDaily } from "./dailyLife.ts";
import { gearFactor } from "./tools.ts";
import { crewSkill, stepTrades } from "./skills.ts";
import { extractorOf, levelSpeed } from "./levels.ts";
import { findHaul, stepHauler } from "./builders.ts";
import { stepRises } from "./rise.ts";
import { stepFar } from "./far.ts";
import { nightFactor } from "./light.ts";
import { needsFactor } from "./needs.ts";
import { buildOn, waitingStage } from "./building.ts";
import { centerOf, tileKey } from "./graph.ts";
import { regrowOf, seedComing, seedsOf } from "./nourriture.ts";
import { isOff } from "./conf.ts";
import { powerFactor } from "./power.ts";
import { beltDrains } from "./belts.ts";
import { bestDepot, findJob, noDepotWhy } from "./jobs.ts";
import { stepPorter } from "./porters.ts";
import { buildOf, goneCode, goneWhy, nameOf, postRule, unlockOf } from "./rules.ts";
import { made, picked } from "./stats.ts";
import {
  carryOf,
  depotRoom,
  goTo,
  MAX_STEP,
  placedOf,
  fedFactor,
  postsFactor,
  release,
  RETRY,
  speedOf,
  routeBetween,
  fullWhy,
  addTo,
  stockTotal,
  walk,
  why,
  reachable,
} from "./walking.ts";
import { stepWorkshops, workshopWhy } from "./workshops.ts";

/** The shortest cutting gesture, in game seconds (the walk is taken off the time of a piece, never more than that). */
const MIN_CUT = 0.8;
/** Pieces a post keeps on the spot for a belt or an arm. */
const POST_HOLDS = 8;
import type { Citizen, ExtractorDef, GameEvent, GameState, HarvestRule, Placed, Point, Rules } from "./types.ts";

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
  const look = (cit: Citizen) => {
    findJob(c, cit);
    const was = cit.phase;
    if (cit.job === null) findWork(c, cit);
    if (cit.job === null && cit.phase === was) helpAtWork(c, cit);
  };
  // the free places are counted again only when somebody took or left one, or may have finished a building
  c.open = c.spare = null;
  c.hauls = new Map();
  c.nothing = new Set();
  for (const cit of c.s.citizens) {
    const { job, stuck, phase, why } = cit, all = c.s.citizens;
    if (!stepDaily(c, cit, dt, now, look) && !stepFar(c, cit, dt, far)) stepCitizen(c, cit, dt);
    if (cit.job !== job || cit.stuck !== stuck || phase === "build" || phase === "fetch" || phase === "haul" || c.s.citizens !== all) c.open = c.spare = null;
    // a place that is stopped, or that has nothing around it, asks for no help
    else if (job !== null && (phase === "gather" || !cit.why !== !why)) c.spare = null;
    if (phase === "build" || phase === "fetch" || phase === "haul") c.hauls.clear(); // a stable may stand now
    if (cit.phase !== phase || !STILL.has(phase)) c.nothing.clear();
  }
  delete c.open;
  delete c.spare;
  delete c.hauls;
  delete c.nothing;
  stepRises(c, dt);
  stepTrades(c, dt);
  stepWorkshops(c, dt);
}

// ---------- helping on the building sites ----------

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
  // a great work that waits for its materials or its feast: one person is enough
  if (def?.stages && (waitingStage(def, p) || p.progress >= 0.99)) return 1;
  const most = c.rules.settings.lively?.sites ?? 1;
  return p.first ? Math.max(FIRST_ROOM, most) : most;
}

/** What a jobless citizen does for the sites: all for those put first (bring, then build), before anything for another. */
function findWork(c: Ctx, cit: Citizen): boolean {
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
function findSite(c: Ctx, cit: Citizen, only = false): boolean {
  const s = c.s;
  let best: { p: Placed; route: Point[] } | null = null;
  let bestLen = Infinity;
  for (const p of s.placed) {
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
      if (cit.job === null) findWork(c, cit);
      if (set.lively && cit.job === null && cit.phase === "idle" && !helpAtWork(c, cit)) stroll(c, cit, set.lively.walk);
      return;
    }
    case "fetch":
    case "haul":
      return stepHauler(c, cit, dt);
    case "toSite": {
      const site = cit.at == null ? undefined : placedOf(s, cit.at);
      if (!site || site.built) return release(c, cit); // finished or gone meanwhile
      if (walk(c, cit, dt)) cit.phase = "build";
      return;
    }
    case "build": {
      const site = cit.at == null ? undefined : placedOf(s, cit.at);
      const def = site && buildOf(c.rules, site.build);
      if (site && def && !site.built) buildOn(c, site, def, dt * HELP_PACE * buildersOf(c));
      if (!site || !def || site.built) release(c, cit);
      return;
    }
    case "toPost": {
      if (!walk(c, cit, dt)) return;
      cit.timer = 0;
      const role = cit.job === null ? undefined : buildOf(c.rules, placedOf(s, cit.job)?.build ?? "")?.role;
      if (role === "workshop" || role === "school" || (cit.job !== null && buildOf(c.rules, placedOf(s, cit.job)?.build ?? "")?.shop)) cit.phase = "work";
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
      if (!work || !(wdef?.workshop || wdef?.school || wdef?.shop) || isOff(work) || cit.quit) return release(c, cit);
      cit.timer += dt;
      if (cit.timer < RETRY) return;
      cit.timer = 0;
      // a school has no batch to explain: its master is at work, or not there
      cit.why = wdef.workshop ? workshopWhy(s, c.rules, work, (_s, a, b) => reachable(c, a).has(b) ? [] : null) : null;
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
      const ex = post && extractorOf(buildOf(c.rules, post.build), post);
      if (!post || !ex || isOff(post)) return release(c, cit);
      if (cit.quit && !(cit.carry && cit.carry.n > 0)) return release(c, cit); // the crew was cut: leaves with empty hands
      if (post.supply !== null && post.supply < ex.need) {
        cit.why = why(ex.fewCode ?? "few_trees", { n: post.supply, need: ex.need });
        return;
      }
      if (powerFactor(s, c.rules, post) <= 0) { // machines
        cit.why = why("no_power");
        return;
      }
      const cap = carryOf(s, c.rules);
      const carry = cit.carry ?? (cit.carry = { id: ex.item, n: 0 });
      // enough in the reserves: nothing more is taken (what is in the hands is brought)
      if (post.enough) {
        cit.why = limitWhy(c.rules, post);
        if (carry.n === 0) return;
      }
      if (carry.n < cap && !cit.quit && !post.enough) { // (one that must leave only takes what it carries to the reserve)
        cit.why = null;
        if (!c.view?.near) {
          // no world to walk in (a test without plants): the piece comes at once, the worker stays at the post
          cit.timer += dt;
          const unit = pieceSeconds(c, ex, post, cit);
          while (cit.timer >= unit && carry.n < cap) {
            const took = takeFromGround(c, post, ex);
            if (took !== "ok") {
              post.empty = took === "gone" ? goneCode(ex) : "plants_regrow";
              cit.timer = unit - RETRY; // look again in a second
              break;
            }
            delete post.empty;
            cit.timer -= unit;
            carry.n++;
            picked(c, ex.item, post.id);
          }
        } else {
          // the worker walks to the nearest plant alive in reach, cuts it, and brings the piece back (phases toPlant, cut, fromPlant)
          cit.timer += dt;
          if (!post.empty || cit.timer >= RETRY) {
            const pick = pickPlant(c, post, ex, cit);
            if (typeof pick !== "string") {
              delete post.empty;
              cit.target = { x: pick.x, y: pick.y };
              // out of a growing building by its paths
              const out = wayFrom(s, post, centerOf(post), pick, false);
              goTo(c, cit, "toPlant", [{ x: cit.x, y: cit.y }, ...out?.slice(1) ?? [], { x: pick.x, y: pick.y }]);
              return;
            }
            post.empty = pick === "gone" ? goneCode(ex) : "plants_regrow";
            cit.timer = 0;
          }
        }
        if (carry.n < cap && !post.empty) return;
        if (post.empty) {
          const code = post.empty;
          cit.why = code === goneCode(ex) ? goneWhy(c.rules, ex) : why(code, { item: nameOf(c.rules, ex.item) });
          if (carry.n === 0) {
            // nothing in hand: a post whose plants will never come back lets its worker go
            // a slow seam keeps its worker: its pockets come back (`restPerMin`)
            if (code === goneCode(ex) && !ex.restPerMin) release(c, cit);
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
      // a line or an arm takes from the post: the load is left there, no walk to a reserve
      if (beltDrains(s, c.rules, post)) {
        const put = Math.min(carry.n, Math.max(0, POST_HOLDS - stockTotal(post)));
        if (put > 0) addTo(post.store, carry.id, put);
        carry.n -= put;
        cit.why = carry.n > 0 ? why("output_full") : null;
        if (carry.n <= 0) cit.carry = null;
        return;
      }
      const depot = bestDepot(c, post.id, ex.item);
      if (!depot) {
        cit.why = noDepotWhy(c, post.id, ex.item);
        return;
      }
      cit.depot = depot.id;
      cit.why = null;
      goTo(c, cit, "toDepot", routeBetween(c, post.id, depot.id)!);
      return;
    }
    case "toPlant": {
      const post = cit.job === null ? undefined : placedOf(s, cit.job);
      const ex = post && extractorOf(buildOf(c.rules, post.build), post);
      if (!post || !ex || isOff(post)) return release(c, cit);
      cit.timer += dt;
      if (!walk(c, cit, dt)) return;
      // arrived: the cut lasts what is left of the piece's time once the way back is taken off (at least MIN_CUT)
      cit.phase = "cut";
      cit.timer = Math.min(cit.timer, pieceSeconds(c, ex, post, cit) - backSeconds(c, cit, post) - MIN_CUT);
      return;
    }
    case "cut": {
      const post = cit.job === null ? undefined : placedOf(s, cit.job);
      const ex = post && extractorOf(buildOf(c.rules, post.build), post);
      if (!post || !ex || isOff(post)) return release(c, cit);
      cit.timer += dt;
      if (cit.timer < pieceSeconds(c, ex, post, cit) - backSeconds(c, cit, post)) return;
      // the piece is taken from the plant (if another taker or a regrow did not remove it meanwhile), and carried back
      const got = cit.target ? takeAt(c, post, ex, cit.target) : false;
      if (got) {
        const carry = cit.carry ?? (cit.carry = { id: ex.item, n: 0 });
        carry.n++;
        picked(c, ex.item, post.id);
        // the plant still has pieces and the hands are not full: cut again before walking back (the walk is shared by the pieces)
        if (got === "more" && carry.n < carryOf(s, c.rules) && !cit.quit) {
          cit.timer -= pieceSeconds(c, ex, post, cit);
          return;
        }
      }
      delete cit.target;
      const into = wayFrom(s, post, centerOf(post), cit, false)?.reverse();
      goTo(c, cit, "fromPlant", [{ x: cit.x, y: cit.y }, ...into ?? [centerOf(post)]]);
      return;
    }
    case "fromPlant": {
      const post = cit.job === null ? undefined : placedOf(s, cit.job);
      if (!post || isOff(post)) return release(c, cit);
      if (!walk(c, cit, dt)) return;
      cit.phase = "gather";
      cit.timer = (cit.carry?.n ?? 0) >= carryOf(s, c.rules) ? RETRY : 0; // a full load looks for a depot at once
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
      const room = storeRoom(c.rules, depot, carry.id);
      const put = Math.min(room, carry.n);
      if (put <= 0) {
        // the reserve filled up meanwhile: another linked one with room takes the load
        const other = cit.job === null ? null : bestDepot(c, cit.job, carry.id);
        const way = other && other.id !== depot.id ? routeBetween(c, depot.id, other.id) : null;
        if (way) {
          cit.depot = other!.id;
          cit.why = null;
          goTo(c, cit, "toDepot", way);
          return;
        }
        cit.why = fullWhy(c.rules, depot, carry.id);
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
        cit.why = fullWhy(c.rules, depot, carry.id);
        cit.timer = set.dropSeconds - RETRY;
        return;
      }
      cit.carry = null;
      cit.why = null;
      if (cit.quit) return release(c, cit); // it put down what it carried, then leaves
      const back = cit.job === null ? null : routeBetween(c, depot.id, cit.job);
      if (back) goTo(c, cit, "toPost", back);
      else release(c, cit); // the path was cut: go home and look again
      return;
    }
  }
}

/** Game seconds of one piece at a post (the walk out, the cut and the walk back together). */
function pieceSeconds(c: Ctx, ex: ExtractorDef, post: Placed, cit: Citizen): number {
  return 60 / (ex.perMin * postsFactor(c.s, c.rules, post) * gearFactor(c.rules, post) * levelSpeed(buildOf(c.rules, post.build), post) * crewSkill(c.s, c.rules, post) * fedFactor(c.s, c.rules) * nightFactor(c, post) * needsFactor(c.s, c.rules) * paceOf(c.rules, cit));
}

/** Seconds the worker needs to walk from where it stands back to its post. */
function backSeconds(c: Ctx, cit: Citizen, post: Placed): number {
  const mid = centerOf(post);
  return Math.hypot(cit.x - mid.x, cit.y - mid.y) / (speedOf(c.s, c.rules) * paceOf(c.rules, cit));
}

/** The plants in reach of the post that give the post's item and are alive (the nearest first, then by place). */
function plantsOf(c: Ctx, post: Placed, ex: ExtractorDef, mid: Point = centerOf(post)) {
  const s = c.s; // (`mid`: a big post, 3 x 3, takes from the plants around its middle)
  const alive: { x: number; y: number; d: number; n: number; regrow: number | null; rule: HarvestRule }[] = [];
  let coming = false;
  for (const pl of c.view?.near?.(mid.x, mid.y, ex.radius) ?? []) {
    const rule = postRule(c.rules, ex, pl.sheet, pl.label);
    if (!rule?.gives) continue;
    const until = s.harvested[tileKey(pl.x, pl.y)];
    if (until !== undefined) {
      if (until !== null) coming = true;
      continue;
    }
    alive.push({ x: pl.x, y: pl.y, d: Math.hypot(pl.x - mid.x, pl.y - mid.y), n: pl.n ?? rule.gives.n, regrow: regrowOf(s, rule, tileKey(pl.x, pl.y)), rule });
  }
  alive.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
  return { alive, coming };
}

/**
 * The plant a worker walks to: the nearest one alive that no other worker is going to.
 * "regrow": none now but some grow back; "gone": none and none coming back.
 */
function pickPlant(c: Ctx, post: Placed, ex: ExtractorDef, cit: Citizen) {
  const taken = new Set(c.s.citizens.filter((z) => z !== cit && z.target).map((z) => tileKey(z.target!.x, z.target!.y)));
  // a part that reaches far is searched ring by ring (the near plants first, most walks are short), and nobody
  // walks across water to a plant beyond the reach of a single post
  const own = post.part ? buildOf(c.rules, post.build)!.extractor!.radius : ex.radius, mid = centerOf(post);
  const dry = (p: Point) => !post.part || !c.view?.water || Math.hypot(p.x - mid.x, p.y - mid.y) <= own ||
    !c.view.water(Array.from({ length: Math.ceil(Math.hypot(p.x - mid.x, p.y - mid.y)) }, (_, i, ) => {
      const t = (i + 1) / Math.ceil(Math.hypot(p.x - mid.x, p.y - mid.y));
      return { x: Math.round(mid.x + (p.x - mid.x) * t), y: Math.round(mid.y + (p.y - mid.y) * t) };
    })).length;
  let alive: ReturnType<typeof plantsOf>["alive"] = [], coming = false, free: typeof alive[number] | undefined;
  // a part takes first what grows on the plantations of its own building
  const of = post.part && c.s.placed.find((q) => q.id === post.part!.of), plots = of ? new Set(groveOf(of).map((t) => tileKey(t.x, t.y))) : null;
  if (plots?.size) {
    const own = plantsOf(c, post, ex).alive.find((p) => plots.has(tileKey(p.x, p.y)) && !taken.has(tileKey(p.x, p.y)));
    if (own) return own;
  }
  for (let radius = Math.min(own, ex.radius);; radius = Math.min(radius * 2, ex.radius)) {
    ({ alive, coming } = plantsOf(c, post, { ...ex, radius }));
    free = alive.find((p) => !taken.has(tileKey(p.x, p.y)) && dry(p));
    if (free || radius >= ex.radius) break;
  }
  if (free) return free;
  return alive.length || coming || seedComing(c, centerOf(post), ex.radius, ex.item) ? "regrow" as const : "gone" as const; // (all alive ones are being cut by others: wait)
}

/** Takes one piece from the plant at `at` (false: it is gone; "more": it still has pieces). The plant disappears once all its pieces are taken. */
function takeAt(c: Ctx, post: Placed, ex: ExtractorDef, at: Point): false | "more" | "last" {
  // a part that reaches far looks at that one tile, not at all it reaches again
  const mid = post.part ? at : centerOf(post);
  const best = plantsOf(c, post, post.part ? { ...ex, radius: 0 } : ex, mid).alive.find((p) => p.x === at.x && p.y === at.y);
  if (!best) return false;
  const s = c.s;
  const key = tileKey(best.x, best.y);
  const taken = (s.hits[key] ?? 0) + 1;
  const done = taken >= best.n;
  if (done) {
    s.harvested[key] = best.regrow === null ? null : s.time + best.regrow;
    delete s.hits[key];
    seedsOf(c, best.rule);
  } else s.hits[key] = taken;
  c.events.push({ type: "plantTaken", post: post.id, x: best.x, y: best.y, item: ex.item, done, regrow: best.regrow });
  return done ? "last" : "more";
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
  let best: { x: number; y: number; d: number; n: number; regrow: number | null; rule: HarvestRule } | null = null;
  let coming = false;
  const mid = centerOf(post); // a big post (3 x 3) takes from the plants around its middle
  for (const pl of near(mid.x, mid.y, ex.radius)) {
    const rule = postRule(c.rules, ex, pl.sheet, pl.label);
    if (!rule?.gives) continue;
    const until = s.harvested[tileKey(pl.x, pl.y)];
    if (until !== undefined) {
      if (until !== null) coming = true;
      continue;
    }
    const d = Math.hypot(pl.x - mid.x, pl.y - mid.y);
    if (!best || d < best.d || (d === best.d && (pl.x < best.x || (pl.x === best.x && pl.y < best.y)))) {
      best = { x: pl.x, y: pl.y, d, n: pl.n ?? rule.gives.n, regrow: regrowOf(s, rule, tileKey(pl.x, pl.y)), rule };
    }
  }
  if (!best) return coming ? "regrow" : "gone";
  const key = tileKey(best.x, best.y);
  const taken = (s.hits[key] ?? 0) + 1;
  const done = taken >= best.n;
  if (done) {
    s.harvested[key] = best.regrow === null ? null : s.time + best.regrow;
    delete s.hits[key];
    seedsOf(c, best.rule);
  } else s.hits[key] = taken;
  c.events.push({ type: "plantTaken", post: post.id, x: best.x, y: best.y, item: ex.item, done, regrow: best.regrow });
  return "ok";
}
