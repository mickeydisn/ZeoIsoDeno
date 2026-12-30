/**
 * The day of the inhabitants, in a game that has it (`settings.lively.day`): the 3D game and the shared numbers do
 * without. Each keeps its work and its place meanwhile; a robot has no day.
 *
 *   noon      one meal a day: each in its turn walks to the nearest building that holds food it may take, takes one
 *             piece out of it, and goes to eat at a decoration near (seats.ts); with no free seat, beside the food
 *   evening   a while at a decoration, by the fire when there is one; those without work go there by day too
 *   night     to bed after midnight, up at dawn. Too far from its work, one sleeps at the post, badly. One person in
 *             five whose work is lit stays up, in turn
 *
 * One stops only between two tasks (never with a load it could put down), and every phase has an end: a walk, or a
 * number of seconds. What is asked for in return is small: `paceOf` makes a rested person work faster, by about what
 * its night costs, so a village makes in a day what it made without sleep.
 */
import type { Ctx } from "../ctx.ts";
import { goEat, takeFood } from "./food.ts";
import { back, change, hereOf, leave, onWay, own, straight } from "./moves.ts";
import { type DayRules, type Now, onBreak } from "./rules.ts";
import { goSit } from "./seats.ts";
import { centerOf } from "../roads/graph.ts";
import { placedOf } from "../kinds.ts";
import { isLit } from "./light.ts";
import { routeBetween } from "../roads/links.ts";
import type { Citizen, GameState } from "../types.ts";
import { goTo, walk } from "../people/walking.ts";


// ---------- a break starts ----------

/** Between two tasks: nothing in the hands that could be put down, and nobody waits for it. */
function ready(z: Citizen): boolean {
  const empty = !z.carry?.n;
  if (z.robot || z.quit || z.stuck) return false;
  switch (z.phase) {
    case "gather":
      // one far away is computed by rate: just after a load
      return empty ? !z.far || z.timer < 1.5 || !!z.why : !!z.why;
    case "drop":
      return !!z.why;
    case "wait":
      return empty && !z.trip;
    case "work":
    case "build":
      return true;
    case "idle":
      return empty;
    default:
      return false;
  }
}

/** How many of its crew may be away at the same time at noon and in the evening. */
const away = (s: GameState, z: Citizen): boolean => {
  if (z.job === null) return false;
  let crew = 0, out = 0;
  for (const q of s.citizens) if (q.job === z.job) crew++, out += Number(q !== z && onBreak(q) && q.phase !== "sleep");
  return out >= Math.max(1, Math.floor(crew / 3));
};

/** Seconds from now to its bedtime (0: it is time), or Infinity by day. */
function bedtime(now: Now, z: Citizen, d: DayRules): boolean {
  const left = now.dawnIn / now.hourLength;
  return left <= d.sleep + 0.5 - own(z.id, 1) && left > 1.5;
}

function goToBed(c: Ctx, z: Citizen, d: DayRules, now: Now) {
  const { s, rules } = c, home = placedOf(s, z.home), post = z.job === null ? undefined : placedOf(s, z.job);
  // in turn, some stay up where there is light
  if (post && (z.id + now.night) % d.watch === 0 && isLit(s, rules, post)) return change(z, { night: now.night });
  const from = hereOf(c, z), wake = s.time + now.dawnIn + own(z.id, 2) * 0.7 * now.hourLength;
  const m = home && centerOf(home), far = m ? Math.hypot(m.x - z.x, m.y - z.y) : Infinity;
  const way = !home || z.homeless !== undefined || far > 2 * (rules.settings.sleepReach ?? 40) ? null : from === home.id ? [m!] : routeBetween(c, from, home.id) ?? straight(c, z, m!, far + 1);
  leave(z);
  change(z, { night: now.night, wake, at: way ? home!.id : from }, "seat", "food");
  if (way) return goTo(c, z, "toBed", onWay(z, way));
  // too far, or no home: it sleeps where it is, badly
  change(z, { bed: s.time });
  z.phase = "sleep";
  z.timer = 0;
}

/** Looks whether it is time to eat, to sleep or to go out. True: it went. */
function start(c: Ctx, z: Citizen, d: DayRules, now: Now): boolean {
  const s = c.s, t = z.day;
  if (bedtime(now, z, d)) {
    // (one that got up for a task and has none any more goes back to bed)
    if (t?.night === now.night && !(z.job === null && z.phase === "idle" && z.why && (t.wake ?? 0) > s.time + 20)) return false;
    goToBed(c, z, d, now);
    return onBreak(z);
  }
  if (t?.next !== undefined && s.time < t.next) return false;
  if (t?.ate !== now.day && now.hour >= d.noon + d.spread * own(z.id, 3) && now.hour < d.late) {
    if (!away(s, z)) return goEat(c, z, d);
    change(z, { next: s.time + 4 });
    return false;
  }
  // the evening: once for those who work, spread between sunset and bedtime
  if (z.job !== null) {
    const h = now.hour < 12 ? now.hour + 24 : now.hour, first = now.dusk + own(z.id, 4) * 3.5;
    if (t?.eve === now.night || h < first || h > first + 2) return false;
    if (away(s, z)) return change(z, { next: s.time + 4 }), false;
    change(z, { eve: now.night });
    return goSit(c, z, d, "evening");
  }
  // without work: a decoration, then another
  if (z.phase !== "idle" || !z.why) return false;
  if (goSit(c, z, d, now.hour > now.dusk || now.hour < 6 ? "evening" : "free")) return true;
  change(z, { next: s.time + 10 });
  return false;
}

// ---------- one person, one step ----------

/** A walk of a break ends: the next phase starts, its time at zero. */
function arrive(z: Citizen, phase: "take" | "seat" | "sleep") {
  z.phase = phase;
  z.timer = 0;
}

/** Takes its piece after a moment, then looks for a seat to eat it; with none, it eats beside the food. */
function stepTake(c: Ctx, z: Citizen, dt: number, d: DayRules, now: Now) {
  z.timer += dt;
  if (z.timer < c.rules.settings.dropSeconds) return;
  const at = z.day?.at;
  if (!takeFood(c, z, now)) {
    // somebody took the last piece: it looks again in a moment
    change(z, { hungry: true, next: c.s.time + 15 });
    back(c, z);
    return;
  }
  if (goSit(c, z, d, "eat")) return;
  change(z, { stood: at }, "seat");
  arrive(z, "seat");
}

/** Eats or rests where it is, until its time is over or its seat is gone. */
function stepSeat(c: Ctx, z: Citizen, dt: number, d: DayRules, look: (z: Citizen) => void) {
  const t = z.day ?? {};
  z.timer += dt;
  // a task that turns up is taken at once
  if (z.job === null && !t.food && Math.floor(z.timer) !== Math.floor(z.timer - dt)) {
    look(z);
    if (z.phase !== "seat") return;
  }
  if (z.timer >= (t.food ? d.eat : d.sit * (1 + own(z.id, 5))) || (t.seat && !placedOf(c.s, t.seat.id))) back(c, z);
}

/** Sleeps until its hour to get up; how long and where says how rested it is. */
function stepSleep(c: Ctx, z: Citizen, dt: number, d: DayRules, now: Now, look: (z: Citizen) => void) {
  const s = c.s, t = z.day ?? {};
  z.timer += dt;
  if (z.job === null && Math.floor(z.timer / 3) !== Math.floor((z.timer - dt) / 3)) {
    look(z);
    if (z.phase !== "sleep") return;
  }
  if (s.time < (t.wake ?? 0)) return;
  const slept = (s.time - (t.bed ?? s.time)) / (now.hourLength * (d.sleep - 0.8)), home = t.at === z.home && z.homeless === undefined;
  change(z, { rest: Math.max(0, Math.min(1, slept)) * (home ? 1 : 0.5) }, "bed", "wake", "seat");
  back(c, z);
}

/** `look`: gives a person without work something to do, if there is any (it changes its phase). True: this step is done. */
export function stepDaily(c: Ctx, z: Citizen, dt: number, now: Now | null, look: (z: Citizen) => void): boolean {
  const d = c.rules.settings.lively?.day;
  if (!onBreak(z)) return !!d && !!now && ready(z) && start(c, z, d, now);
  // a game without days that reads a save made with them
  if (!d || !now) return back(c, z), true;
  switch (z.phase) {
    case "toFood":
      if (walk(c, z, dt)) arrive(z, "take");
      break;
    case "take":
      stepTake(c, z, dt, d, now);
      break;
    case "toSeat":
      if (!walk(c, z, dt)) break;
      arrive(z, "seat");
      if (z.day?.food && z.day.seat) change(z, { cosy: true });
      break;
    case "seat":
      stepSeat(c, z, dt, d, look);
      break;
    case "toBed":
      if (!walk(c, z, dt)) break;
      arrive(z, "sleep");
      change(z, { bed: c.s.time });
      break;
    case "sleep":
      stepSleep(c, z, dt, d, now, look);
      break;
  }
  return true;
}
