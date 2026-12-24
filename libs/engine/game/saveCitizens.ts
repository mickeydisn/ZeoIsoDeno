/** Reading back one citizen of a save (or one robot carrier: the same shape), repaired or dropped. */
import { isObject, isNum } from "../core/json.ts";
import type { Citizen, CitizenPhase, Point } from "./types.ts";

const PHASES: readonly CitizenPhase[] = [
  "arriving", "idle", "home", "toPost", "gather", "toPlant", "cut", "fromPlant", "toDepot", "drop",
  "work", "wait", "toSource", "toWork", "toStore", "handle", "toSite", "build", "fetch", "haul",
];
/** The phases that are a walk: they cannot go on without a route. */
const WALKING: readonly CitizenPhase[] = ["arriving", "home", "toPost", "toPlant", "fromPlant", "toDepot", "toSource", "toWork", "toStore", "toSite", "fetch", "haul"];


/** null: nothing can be saved of it (its home is gone). */
export function savedCitizen(e: unknown, placedIds: Set<number>): Citizen | null {
  if (!isObject(e) || !isNum(e.id) || !isNum(e.x) || !isNum(e.y) || !isNum(e.home) || !placedIds.has(e.home)) return null;
  const route = (Array.isArray(e.route) ? e.route : []).filter((p): p is Point => isObject(p) && isNum(p.x) && isNum(p.y)).map((p) => ({ x: p.x, y: p.y }));
  const phase = PHASES.includes(e.phase as CitizenPhase) ? e.phase as CitizenPhase : "home";
  // (hands still empty that already chose an item stay so)
  const carry = isObject(e.carry) && typeof e.carry.id === "string" && isNum(e.carry.n) && e.carry.n >= 0
    ? { id: e.carry.id, n: Math.floor(e.carry.n) }
    : null;
  return {
    id: e.id,
    name: typeof e.name === "string" ? e.name : "",
    home: e.home,
    job: isNum(e.job) && placedIds.has(e.job) ? e.job : null,
    depot: isNum(e.depot) && placedIds.has(e.depot) ? e.depot : null,
    // a citizen in the middle of a trip with a broken route just goes home
    phase: !route.length && WALKING.includes(phase) ? "home" : phase,
    x: e.x,
    y: e.y,
    carry,
    route,
    leg: isNum(e.leg) ? Math.max(0, Math.floor(e.leg)) : 0,
    timer: isNum(e.timer) ? e.timer : 0,
    ...(isNum(e.at) ? { at: e.at } : {}),
    ...(isObject(e.xp) ? { xp: Object.fromEntries(Object.entries(e.xp).filter(([, n]) => isNum(n) && n > 0)) as Record<string, number> } : {}),
    ...(e.pinned === true ? { pinned: true as const } : {}),
    ...(e.helps === true ? { helps: true as const } : {}),
    ...(e.quit === true ? { quit: true as const } : {}),
    ...(isObject(e.target) && isNum(e.target.x) && isNum(e.target.y) ? { target: { x: e.target.x, y: e.target.y } } : {}),
    ...(isNum(e.since) ? { since: e.since } : {}),
    ...(e.stuck === true ? { stuck: true as const } : {}),
    ...(e.far === true ? { far: true as const } : {}),
    ...(e.robot === true ? { robot: true as const } : {}),
    ...(isNum(e.from) ? { from: e.from } : {}),
    ...(isObject(e.trip) && isNum(e.trip.work) && (e.trip.source === null || isNum(e.trip.source)) &&
        (e.trip.item === null || typeof e.trip.item === "string")
      ? { trip: { work: e.trip.work, source: e.trip.source, item: e.trip.item } }
      : {}),
    why: isObject(e.why) && typeof e.why.code === "string" ? { code: e.why.code, ...(isObject(e.why.vars) ? { vars: e.why.vars as Record<string, string | number> } : {}) } : null,
  };
}
