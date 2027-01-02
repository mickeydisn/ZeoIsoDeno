/**
 * The twist of a place: one rule of its own, besides its beasts. The arena reads it as a value, so that any map may be
 * given any of them, or none. What can hurt or push is marked on the ground before. Nothing here knows the layout. Pure.
 */
import type { Arena } from "./arena.ts";
import { type Beast, gap, type Spot, there } from "./arenaTypes.ts";
import { circle, daze, passes } from "./tools.ts";
import { open, walk } from "../walk.ts";

export type TwistId = "risen" | "horn" | "masks" | "bells" | "embers" | "current" | "jets";
export interface Twist {
  id: TwistId;
  short: string;
  says: string;
}

/** The fallen: seconds until the sign, until they stand again, and the share of their life they then have. */
export const RISE = { sign: 3, stands: 4.2, life: 0.35 };
/** The horn: seconds it takes to blow, and tiles of way the group it calls may be at. */
export const HORN = { blows: 2.5, reach: 20 };
/** Seconds of fight between two strokes, of warning, that all are quicker, and by how much (a monster, a boss). */
export const BELL = { every: 13, warns: 1, lasts: 5, quick: 1.3, boss: 1.15 };
/** Embers: seconds they are marked, then stay, and what they do. */
export const EMBERS = { warns: 0.8, stays: 5, hurts: [3, 5] as const };
/** The current: seconds of fight between two, of warning; tiles from a band to the next, how far they go; what it does, the stun of a monster. */
export const CURRENT = { every: 8, warns: 1.2, apart: 4, reach: 7, hurts: [3, 7] as const, stuns: 1.2 };
/** Steam: seconds of fight between two, of warning, it blows; how many, tiles about each, tiles a second it pushes. */
export const JETS = { every: 6.5, warns: 1, lasts: 1.2, many: 3, reach: 1.5, push: 7 };
/** How fast a masked one turns about: one goes round it. */
export const MASKED_TURN = 2.4;

/** What a twist remembers. */
export interface Twisting {
  /** Seconds of fight since the last one; seconds it still goes on; which one of them. */
  clock: number;
  left: number;
  count: number;
  /** The groups that blew the horn or were called by it, and the one that blows now. */
  heard: Set<number>;
  caller: Beast | null;
  /** The vents of the steam. */
  vents: Spot[];
}
/** (the first stroke, current or jet comes soon after the fight begins) */
export const twisting = (): Twisting => ({ clock: 4, left: 0, count: 0, heard: new Set(), caller: null, vents: [] });

const fights = (b: Beast) => there(b) && !["rest", "home", "away", "dead"].includes(b.state);
const ring = (r: number) => (x: number, y: number) => circle(r)(x, y) && !circle(r - 0.45)(x, y);

/** How much quicker than usual that one goes just now. */
export const quick = (w: Arena, b: Beast): number => w.twist === "bells" && w.twisting.left > 0 && b.life > 0 ? b.role === "boss" ? BELL.boss : BELL.quick : 1;

/** A monster fell. */
export function fell(w: Arena, b: Beast, heavy: boolean): void {
  // a charged blow lays it down for good
  if (w.twist === "risen" && heavy) b.risen = true;
  if (w.twist === "embers") w.raise(b, b, 1, circle(0.95), EMBERS.warns, EMBERS.hurts, 0, 0.16, EMBERS.stays);
}

const RULES: Partial<Record<TwistId, (w: Arena, dt: number) => void>> = {
  risen(w, dt) {
    for (const b of w.beasts) {
      // (not the boss, nor the elite of a seal)
      if (b.state !== "dead" || b.risen || b.role === "boss" || b.size > 1) continue;
      if (passes(b, RISE.sign, dt)) b.emoji = "💀", b.said = RISE.stands - RISE.sign, w.raise(b, b, 1, ring(0.9), RISE.stands - RISE.sign, null, 0, 0.5);
      if (b.clock >= RISE.stands) w.wake(b), b.life = b.whole * RISE.life;
    }
  },
  horn(w, dt) {
    const t = w.twisting, c = t.caller;
    // the camps that sleep near enough to hear it, the nearest first
    const asleep = () => w.beasts.filter((b) => b.group > 0 && !b.wave && !t.heard.has(b.group) && there(b) && b.state === "rest" && b.way <= HORN.reach).sort((a, b) => a.way - b.way);
    if (c) {
      t.clock += dt;
      // struck, stunned or fallen: the horn is silent
      if (c.life <= 0 || c.state === "stunned" || c.struck < t.clock) return void (t.caller = null, c.said = 0);
      c.emoji = "📯", c.said = 0.3;
      if (t.clock < HORN.blows) return;
      t.caller = null;
      const near = asleep()[0];
      if (!near) return;
      t.heard.add(near.group);
      for (const b of w.beasts) if (b.group === near.group && there(b)) Object.assign(b, { state: "alert", clock: 0 }), w.say(b, 0);
      return;
    }
    // (the waves of an altar have their own groups, far above)
    const first = w.beasts.find((b) => b.group > 0 && !b.wave && !t.heard.has(b.group) && fights(b));
    if (!first) return;
    t.heard.add(first.group);
    // nobody to call: no horn
    if (!asleep().length) return;
    t.caller = first, t.clock = 0;
    w.raise(first, first, 1.4, ring(1.3), HORN.blows, null, 0, 0.6);
  },
  bells(w, dt) {
    const t = w.twisting, was = t.clock;
    t.left -= dt;
    if (!w.beasts.some(fights)) return;
    t.clock += dt;
    if (was < BELL.every - BELL.warns && t.clock >= BELL.every - BELL.warns) {
      for (const b of w.beasts) if (fights(b)) b.emoji = "🔔", b.said = BELL.warns;
      w.raise(null, w.prey!, 2, ring(1.9), BELL.warns, null, 0, 0.3);
    }
    if (t.clock >= BELL.every) {
      t.clock = 0, t.left = BELL.lasts;
      for (const b of w.beasts) if (fights(b)) w.puff(b, b.z + 1, 14, 3, true, "#ffe14d");
    }
  },
  current(w, dt) {
    const t = w.twisting, prey = w.prey!;
    if (t.left > 0 && (t.left -= dt) <= 0) {
      // it runs: what stands in a band is stunned
      for (const b of w.beasts) {
        if (b.role === "boss" || !fights(b) || b.lift !== 0 || !inBand(t.vents[0], t.count, b)) continue;
        daze(b, CURRENT.stuns), w.say(b, 0), w.puff(b, b.z + 0.6, 14, 3, true, "#eaf6ff");
      }
    }
    if (!w.beasts.some(fights) || (t.clock += dt) < CURRENT.every) return;
    // bands across the ground, one of them under the feet of the player, one way then the other
    const from = { x: Math.floor(prey.x), y: Math.floor(prey.y) }, n = ++t.count;
    t.clock = 0, t.left = CURRENT.warns, t.vents = [from];
    w.raise(null, prey, CURRENT.reach, (x, y) => inBand(from, n, { x: prey.x + x, y: prey.y + y }), CURRENT.warns, CURRENT.hurts, 0, 0.35);
  },
  jets(w, dt) {
    const t = w.twisting, prey = w.prey!;
    if (t.left > 0) {
      t.left -= dt;
      if (t.left > JETS.lasts) return;
      for (const v of t.vents) {
        if (w.rng() < dt * 40) w.puff(v, w.ground(v.x, v.y) + 0.3 + w.rng() * 1.5, 2, 1.6, true, "#eaf6ff");
        const away = (at: Spot) => {
          const d = Math.hypot(at.x - v.x, at.y - v.y), a = d > 0.05 ? Math.atan2(at.y - v.y, at.x - v.x) : t.count * 2.4;
          return d < JETS.reach ? { x: Math.cos(a) * JETS.push, y: Math.sin(a) * JETS.push } : null;
        };
        const me = away(prey);
        if (me) w.pull.x += me.x, w.pull.y += me.y;
        for (const b of w.beasts) {
          const push = b.role !== "boss" && there(b) && b.lift === 0 && away(b);
          if (push) Object.assign(b, walk(w.grid, b, push.x * dt, push.y * dt, b.half));
        }
      }
      return;
    }
    if (!w.beasts.some(fights) || (t.clock += dt) < JETS.every) return;
    t.clock = 0, t.count++, t.vents = [];
    for (let i = 0; i < 40 && t.vents.length < JETS.many; i++) {
      const a = w.rng() * 6.283, d = 0.6 + w.rng() * 3, at = { x: prey.x + Math.cos(a) * d, y: prey.y + Math.sin(a) * d };
      if (open(w.grid, at.x, at.y) && t.vents.every((v) => Math.hypot(v.x - at.x, v.y - at.y) > 2)) t.vents.push(at);
    }
    t.left = JETS.warns + JETS.lasts;
    for (const v of t.vents) w.raise(null, v, JETS.reach, circle(JETS.reach), JETS.warns, null, 0, 0.5, JETS.lasts);
  },
};
/** Whether a place lies in a band of the current: across x, then across y. */
export function inBand(from: Spot, count: number, at: Spot): boolean {
  const d = count % 2 ? at.x - from.x : at.y - from.y;
  return ((d % CURRENT.apart) + CURRENT.apart) % CURRENT.apart < 1;
}

/** One step of the twist, while somebody is there. */
export function twist(w: Arena, dt: number): void {
  if (w.twist) RULES[w.twist]?.(w, dt);
}

/** Whether a blow from the player meets the mask of that one. */
export const masked = (b: Beast, from: Spot): boolean => !!b.masked && gap(Math.atan2(from.y - b.y, from.x - b.x), b.heading) < 1.15;
