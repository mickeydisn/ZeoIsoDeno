/**
 * What the keepers of a mission do (watch.ts): their rounds, their looks about, the chase. Also the figures of theirs that
 * the watch shares.
 */
import { follow, straight } from "../beasts/field.ts";
import type { Spot } from "../beasts/arena.ts";
import { DEEDS, type Lookout, RUN, SCENT, SLOW, TURNS, WARY } from "./guards.ts";
import { walk } from "../walk.ts";
import type { Keeper, Watch } from "./watch.ts";

/** From how sure on it goes and looks. */
export const DOUBT = 0.4;
/** Half the width of an animal; tiles from which it catches the player. */
export const HALF = 0.24, GRAB = 0.7;
/** Seconds without a sign of the player before it only searches, and it searches. */
export const LOSES = 0.9, SEARCHES = 3.5;
/** Tiles from which the others hear one that calls. */
export const CALL = 7;
/** How high one flies, and looks from. */
export const WING = 1.7, EYE = 0.5;
/** How far a look-out turns its head to each side, radians. */
export const SWEEP = 1.15;
export const between = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

function turn(k: Keeper, to: number, dt: number, fast: number): void {
  const off = between(to, k.look);
  k.look += Math.sign(off) * Math.min(Math.abs(off), fast * dt);
}
/** One step toward a place; true: it is there, or comes no nearer. */
function go(w: Watch, k: Keeper, to: Spot, pace: number, dt: number): boolean {
  const speed = pace * w.scale * SLOW * (k.mood === "calm" ? 1 + WARY.pace * w.taken : 1);
  const d = far(k, to);
  if (!k.guard || d < 0.12) return true;
  const flies = k.guard.gait === "fly";
  const next = flies || k.rail || k.stuck < 0.15 && straight(w.grid, k, to, HALF * w.scale).whole ? to : follow(w.grid, w.fieldAt(to), k.x, k.y);
  if (!next) return true;
  const a = Math.atan2(next.y - k.y, next.x - k.x), off = Math.abs(between(a, k.look));
  turn(k, a, dt, k.mood === "calm" ? 3.5 : 9);
  // it turns about before it goes
  const long = Math.min(far(k, next), speed * dt * (off > 1.2 ? 0.15 : 1)), free = flies || k.rail, dx = Math.cos(a) * long, dy = Math.sin(a) * long;
  const there = free ? { x: k.x + dx, y: k.y + dy } : walk(w.grid, k, dx, dy, HALF * w.scale), done = far(k, there);
  k.x = there.x, k.y = there.y, k.goes = done / dt;
  k.stuck = done < speed * dt * 0.1 ? k.stuck + dt : 0;
  return k.stuck > 1.2;
}
function glance(k: Keeper, dt: number, wide: number): void {
  turn(k, k.ahead + Math.sin(k.clock * 1.9) * wide, dt, 2.6);
}

export function act(w: Watch, k: Keeper, dt: number): void {
  const { hero } = w, run = RUN * w.level.run * (k.guard?.gait === "fly" ? 0.85 : 1);
  k.clock += dt, k.said -= dt, k.cool -= dt, k.lost += dt, k.goes = 0, k.eats -= dt;
  // held in a net it does nothing; a look-out that sees nothing is off
  if (k.held > 0) return void (k.held -= dt);
  if (k.blind > 0 && (k.blind -= dt) > 0 && !k.guard) return void (k.heat = 0);
  const sure = w.notices(k) * w.level.sharp * (1 + WARY.sharp * w.taken), prey = hero && hero.lives > 0 && !w.won && w.back <= 0 ? hero : null;
  if (sure > 0 && prey) k.lost = 0, k.heat = Math.min(1, k.heat + sure * dt);
  else k.heat = Math.max(k.mood === "chase" ? 1 : 0, k.heat - 0.22 * dt);
  if (k.heat >= 1 && prey && !["chase", "rest"].includes(k.mood)) {
    w.alarms += w.keepers.some((o) => o.mood === "chase") ? 0 : 1;
    w.set(k, "chase"), k.asleep = false, k.spot = { x: prey.x, y: prey.y }, w.say(k, "❗");
    for (const o of w.keepers) if (o !== k && o.guard && far(o, k) < CALL * w.scale && o.mood === "calm") w.wonder(o, prey);
  } else if (k.lost === 0 && k.heat > DOUBT && prey && !["chase", "rest"].includes(k.mood)) w.wonder(k, prey);

  if (k.mood === "calm" || k.mood === "curious") {
    const smell = prey && w.scent(k);
    if (smell) w.set(k, "sniff"), k.spot = smell, w.say(k, "👃");
  }
  switch (k.mood) {
    case "calm":
      return keep(w, k, dt);
    case "curious":
      // what it eats keeps it there
      if (k.eats > 0 && k.guard) {
        if (far(k, k.spot) > 0.9) go(w, k, k.spot, 1.9, dt);
        else turn(k, Math.atan2(k.spot.y - k.y, k.spot.x - k.x), dt, 4), k.emoji = "😋", k.said = 0.3;
        k.clock = 0.6, k.ahead = k.look;
        return;
      }
      // it looks there first, then goes
      if (k.clock < 0.5 || !k.guard) turn(k, Math.atan2(k.spot.y - k.y, k.spot.x - k.x), dt, 4), k.ahead = k.guard ? k.look : k.ahead;
      else if (!go(w, k, k.spot, 1.9, dt)) k.clock = 0.6, k.ahead = k.look;
      else glance(k, dt, 1.1);
      if (k.clock > 3.4) w.set(k, "calm"), k.pause = 0;
      return;
    case "sniff": {
      // from one place the player was at to the next
      if (far(k, k.spot) < 0.5) {
        const next = w.trail.find((p) => p.when > (k.spot as { when?: number }).when!);
        if (!next) return w.wonder(k, k.spot);
        k.spot = next;
      }
      if (w.time - ((k.spot as { when?: number }).when ?? 0) > SCENT.stays || go(w, k, k.spot, 2.5, dt)) w.wonder(k, k.spot);
      return;
    }
    case "chase":
      if (!prey) return;
      if (k.lost < LOSES) k.spot = { x: prey.x, y: prey.y };
      if (!k.guard) {
        turn(k, Math.atan2(k.spot.y - k.y, k.spot.x - k.x), dt, 2.2);
        if (k.lost < 0.2 && k.cool <= 0 && k.clock > 0.5) deed(w, k);
        if (k.lost > LOSES + 1) w.set(k, "calm"), k.heat = 0.3;
        return;
      }
      if (k.guard.gait === "fly") k.lift += ((far(k, prey) < 2.2 ? 0.25 : WING) - k.lift) * Math.min(1, dt * 4);
      if (go(w, k, k.spot, run, dt) && k.lost >= LOSES || k.lost > 6) w.set(k, "search"), k.ahead = k.look, w.say(k, "❓");
      if (far(k, prey) < GRAB * w.scale && k.lift < 0.8 && Math.abs(k.z - w.ground(prey.x, prey.y)) < 0.7) w.catches(k, prey);
      return;
    case "search":
      glance(k, dt, 1.6);
      if (k.clock > SEARCHES) w.set(k, "calm"), k.heat = 0.3, k.pause = 0;
      return;
    case "rest":
      if (k.clock > 2) w.set(k, k.lost < LOSES ? "chase" : "search"), k.ahead = k.look;
  }
}
/** What a look-out does once sure: always seen coming, or taking no life. */
function deed(w: Watch, k: Keeper): void {
  const { deed } = k.sense as Lookout, hero = w.hero!;
  k.cool = DEEDS.rest[deed];
  if (deed === "bell") {
    w.say(k, "🔔");
    const free = w.keepers.filter((o) => o.guard && o.mood !== "chase" && o.mood !== "rest");
    for (const o of free.sort((a, b) => far(a, k) - far(b, k)).slice(0, DEEDS.called)) w.wonder(o, hero);
  } else if (deed === "light") hero.marked = DEEDS.marked, w.say(k, "💡");
  else {
    const c = Math.cos(k.look), s = Math.sin(k.look), speed = (deed === "net" ? 6.5 : 7.5) * w.scale;
    w.darts.push({ x: k.x + c * 0.8, y: k.y + s * 0.8, h: k.z + 0.9, vx: c * speed, vy: s * speed, age: 0, net: deed === "net" });
  }
}
/** A look-out turns its head, while nothing is the matter. */
function watchOut(w: Watch, k: Keeper, dt: number): void {
  const { turning } = k.sense as Lookout;
  if (turning === "spin") return turn(k, k.look + 1, dt, TURNS.spin);
  if (turning === "still") return turn(k, k.ahead, dt, 1.4);
  if (turning === "jump") return turn(k, k.ahead + (Math.floor(w.time / TURNS.jump) % 2 ? -SWEEP : SWEEP), dt, 6);
  // off, then on again
  if (turning === "blink") k.asleep = w.time % (TURNS.on + TURNS.off) > TURNS.on;
  turn(k, k.ahead + Math.sin(k.clock * 0.55) * SWEEP, dt, 1.4);
}
/** Its round, while nothing is the matter. */
function keep(w: Watch, k: Keeper, dt: number): void {
  const { guard } = k;
  if (guard?.gait === "fly") k.lift += (WING - k.lift) * Math.min(1, dt * 2);
  if (!guard) return watchOut(w, k, dt);
  const to = k.round[k.at], still = k.round.length === 1;
  if (still && far(k, to) > 0.3 && !go(w, k, to, guard.speed, dt)) return;
  if (still) k.ahead = k.turns[k.turned];
  if (guard.gait === "doze") {
    // asleep, then awake, looking another way each time
    const sleeps = w.time % 9 < 5;
    if (sleeps !== k.asleep) k.asleep = sleeps, k.clock = 0, sleeps || next(k);
    if (sleeps) k.emoji = "💤", k.said = 0.3;
    else glance(k, dt, 0.7);
    return;
  }
  if (k.pause > 0) {
    k.pause -= dt, glance(k, dt, still ? 0.25 : 0.8);
    if (k.pause <= 0 && still) next(k), k.pause = 2.6;
    return;
  }
  if (still) k.pause = 2.6;
  else if (go(w, k, to, guard.speed, dt)) {
    // from its corner exactly along its line
    if (far(k, to) < 0.2) k.x = to.x, k.y = to.y, k.rail = true;
    if (to.stop) k.pause = 1.7 / (1 + WARY.pace * w.taken), k.clock = 0, k.ahead = k.look;
    k.stuck = 0, k.at = (k.at + 1) % k.round.length;
  }
}
function next(k: Keeper): void {
  k.turned = (k.turned + 1) % k.turns.length, k.ahead = k.turns[k.turned];
}
