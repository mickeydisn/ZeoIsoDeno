/** Reading back one citizen of a save (or one robot carrier: the same shape), repaired or dropped. */
import { isObject, isNum } from "../../core/json.ts";
import { savedMemory } from "../people/memory.ts";
import { type CitizenDay, SEAT_USES, type SeatUse } from "../types/life.ts";
import { type Citizen, type CitizenPhase, type Dweller, DWELLERS, type Point } from "../types.ts";

const PHASES: readonly CitizenPhase[] = [
  "arriving", "idle", "home", "toPost", "gather", "toPlant", "cut", "fromPlant", "toDepot", "drop",
  "work", "wait", "toSource", "toWork", "toStore", "handle", "toSite", "build", "fetch", "haul",
  "toFood", "take", "toSeat", "seat", "toBed", "sleep",
];
/** The phases that are a walk: they cannot go on without a route. */
const WALKING: readonly CitizenPhase[] = ["arriving", "home", "toPost", "toPlant", "fromPlant", "toDepot", "toSource", "toWork", "toStore", "toSite", "fetch", "haul", "toFood", "toSeat", "toBed"];


/** Its day: what is odd is dropped, a seat that is gone too. */
function savedDay(d: Record<string, unknown>, placedIds: Set<number>): CitizenDay {
  const out: CitizenDay = {};
  for (const k of ["ate", "stood", "next", "eve", "night", "bed", "wake", "rest", "at"] as const) if (isNum(d[k])) out[k] = d[k] as number;
  if (out.at !== undefined && !placedIds.has(out.at)) delete out.at;
  if (typeof d.food === "string") out.food = d.food;
  if (Array.isArray(d.last)) out.last = d.last.filter((x): x is string => typeof x === "string").slice(0, 3);
  if (d.hungry === true) out.hungry = true;
  if (d.cosy === true) out.cosy = true;
  const t = d.seat;
  if (isObject(t) && isNum(t.id) && placedIds.has(t.id) && typeof t.spot === "string" && isNum(t.i) && isNum(t.x) && isNum(t.y) && SEAT_USES.includes(t.use as SeatUse)) {
    out.seat = { id: t.id, spot: t.spot, i: t.i, use: t.use as SeatUse, x: t.x, y: t.y };
  }
  return out;
}

/** null: nothing can be saved of it (its home is gone). */
export function savedCitizen(e: unknown, placedIds: Set<number>): Citizen | null {
  if (!isObject(e) || !isNum(e.id) || !isNum(e.x) || !isNum(e.y) || !isNum(e.home) || (!placedIds.has(e.home) && !isNum(e.homeless))) return null;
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
    ...(isObject(e.lives) && isNum(e.lives.home) && isNum(e.lives.age) && typeof e.lives.piece === "string" && (DWELLERS as readonly unknown[]).includes(e.lives.kind)
      ? { lives: { home: e.lives.home, piece: e.lives.piece, kind: e.lives.kind as Dweller, age: e.lives.age } }
      : {}),
    ...(isNum(e.homeless) ? { homeless: e.homeless } : {}),
    ...(isObject(e.day) ? { day: savedDay(e.day, placedIds) } : {}),
    ...(e.far === true ? { far: true as const } : {}),
    ...(isObject(e.past) && e.robot !== true ? { past: savedMemory(e.past, placedIds) } : {}),
    ...(e.robot === true ? { robot: true as const } : {}),
    ...(isNum(e.from) ? { from: e.from } : {}),
    ...(isObject(e.trip) && isNum(e.trip.work) && (e.trip.source === null || isNum(e.trip.source)) &&
        (e.trip.item === null || typeof e.trip.item === "string")
      ? { trip: { work: e.trip.work, source: e.trip.source, item: e.trip.item, ...(e.trip.store === true ? { store: true as const } : {}) } }
      : {}),
    why: isObject(e.why) && typeof e.why.code === "string" ? { code: e.why.code, ...(isObject(e.why.vars) ? { vars: e.why.vars as Record<string, string | number> } : {}) } : null,
  };
}
