/**
 * Wolves: from the age of the pens, some evenings they are heard near one. At nightfall they take one beast, unless a
 * fence or a light stands close to the pen, or the player is there. Never early, never a person, never the last pair,
 * and a new game can be started without them (`GameState.calm`).
 */
import { clockOf } from "./clock.ts";
import { type Ctx, random } from "../ctx.ts";
import { centerOf } from "../roads/graph.ts";
import { headsOf, PAIR } from "../work/herds.ts";
import { bodies } from "../cityMayor/bodies.ts";
import { buildOf } from "../rules/lookup.ts";
import type { GameState, Placed, Rules } from "../types.ts";

/** No wolf before this many seconds of play. */
export const PEACE = 20 * 60;
/** Chance of a pack on an evening, the hours of warning before nightfall, and how close a guard must stand (tiles). */
const CHANCE = 0.35, WARNING = 2, FENCE = 4, PLAYER = 8;

/** Does something keep the wolves away from this pen? */
export function guarded(s: GameState, rules: Rules, pen: Placed): boolean {
  const mid = centerOf(pen);
  const near = (x: number, y: number, r: number) => Math.hypot(x - mid.x, y - mid.y) <= r;
  if (bodies(s).some((at) => near(at.x, at.y, PLAYER))) return true;
  return s.placed.some((p) => {
    if (!p.built || p === pen) return false;
    const def = buildOf(rules, p.build), at = centerOf(p);
    // a fence that helps this pen, or a light that reaches it
    if (def?.boost?.only?.includes(pen.build)) return near(at.x, at.y, FENCE);
    return !!def?.light && near(at.x, at.y, def.light.radius);
  });
}

export function stepWolves(c: Ctx): void {
  const { s, rules } = c;
  if (s.calm || s.time < PEACE) return;
  const k = clockOf(s.time, rules.settings, s.clockStart);
  const pack = s.wolves;
  if (pack && !pack.done && (pack.day !== k.day || k.hour >= k.set)) {
    pack.done = true;
    const pen = s.placed.find((p) => p.id === pack.pen), def = pen && buildOf(rules, pen.build);
    if (!pen || !def?.herd) return;
    const lost = !guarded(s, rules, pen) && headsOf(pen, def.herd) > PAIR;
    if (lost) pen.heads = headsOf(pen, def.herd) - 1;
    c.events.push({ type: "wolvesCame", id: pen.id, lost });
    return;
  }
  if (pack?.day === k.day || k.hour < k.set - WARNING || k.hour >= k.set) return;
  // one draw an evening, only when there is a flock to come for
  const pens = s.placed.filter((p) => {
    const herd = p.built ? buildOf(rules, p.build)?.herd : undefined;
    return !!herd?.every && headsOf(p, herd) > PAIR;
  });
  if (!pens.length) return;
  const come = random(s) < CHANCE;
  const pen = pens[Math.floor(random(s) * pens.length)];
  s.wolves = { day: k.day, pen: pen.id, ...(come ? {} : { done: true }) };
  if (come) c.events.push({ type: "wolvesNear", id: pen.id });
}
