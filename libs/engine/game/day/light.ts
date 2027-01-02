/**
 * Night work: from the age `settings.nightFrom`, a post or a workshop out of every light works at
 * `settings.nightWork` of its pace during the night. Fires and lamps give light (`BuildDef.light`).
 */
import { phaseOf } from "./clock.ts";
import type { Ctx } from "../ctx.ts";
import { hasCurrent, PYLON_LIGHT, quarterLit } from "../current/current.ts";
import { ofKind } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { centerOf } from "../roads/graph.ts";
import type { GameState, Placed, Rules } from "../types.ts";

/** Is this building inside the light of a built fire or lamp? */
export function isLit(s: GameState, rules: Rules, p: Placed): boolean {
  const here = centerOf(p);
  // the lit pylons of the quarters (current/current.ts)
  if (hasCurrent(rules) && s.placed.some((q) => !!q.grow?.pylon && Math.hypot(here.x - q.grow.pylon.x, here.y - q.grow.pylon.y) <= PYLON_LIGHT && quarterLit(s, rules, q))) return true;
  return ofKind(s, rules, "light").some((q) => {
    if (!q.built) return false;
    const light = buildOf(rules, q.build)?.light;
    if (!light) return false;
    const there = centerOf(q);
    // the lamps a growing building keeps as one part shine each where it stands, as they are drawn
    const lamps = q.part ? q.cells : [there];
    return lamps.some((at) => Math.hypot(here.x - at.x, here.y - at.y) <= light.radius);
  });
}

// the lights of a building are looked for once per action
const LIT = new WeakMap<Ctx, Map<number, boolean>>();

export function nightFactor(c: Ctx, p: Placed): number {
  const { s, rules } = c;
  if (s.age < (rules.settings.nightFrom ?? Infinity) || phaseOf(s.time, rules.settings, s.clockStart) !== "night") return 1;
  let map = LIT.get(c);
  if (!map) LIT.set(c, map = new Map());
  let lit = map.get(p.id);
  if (lit === undefined) map.set(p.id, lit = isLit(s, rules, p));
  return lit ? 1 : rules.settings.nightWork ?? 0.5;
}
