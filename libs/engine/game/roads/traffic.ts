/**
 * Traffic on the paths: a kind with a `cap` (pieces per minute on a tile) slows the carriers when
 * more goes over it; a kind with a `load` lets them carry that many times more over a whole trip;
 * and, with `settings.trailSteps`, a tile walked that often without a path becomes a dirt path.
 * All three are off unless the rules file gives the number.
 */
import { trafficAt } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { tileKey } from "./graph.ts";
import { kindOf } from "./roads.ts";
import type { GameState, Point, Rules } from "../types.ts";
import { monoTaken } from "../mono/look.ts";

/** A jam never slows the carriers below this share of their pace. */
export const JAM_MIN = 0.4;
const LOADS = new WeakMap<Rules, boolean>();

/** 1, or less when the tile carries more than its kind holds. */
export function jamFactor(s: GameState, rules: Rules, key: string): number {
  const v = s.paths[key];
  const cap = v ? rules.settings.pathKinds[kindOf(v)].cap : undefined;
  if (!cap) return 1;
  const t = trafficAt(s, rules, key);
  return t > cap ? Math.max(JAM_MIN, cap / t) : 1;
}

/** How many times the normal load a trip over this route carries: the weakest tile decides. */
export function loadFactor(s: GameState, rules: Rules, route: readonly Point[] | null): number {
  let loads = LOADS.get(rules);
  if (loads === undefined) LOADS.set(rules, loads = Object.values(rules.settings.pathKinds).some((k) => (k.load ?? 1) > 1));
  if (!loads) return 1;
  let best = 0;
  // the ends, inside the two buildings (their middles, their courts), do not count: only what is between the paths
  const on = (p: Point) => !!s.paths[tileKey(p.x, p.y)], all = route ?? [];
  for (const p of all.slice(Math.max(0, all.findIndex(on)), all.findLastIndex(on) + 1)) {
    const v = s.paths[tileKey(p.x, p.y)];
    const load = v ? rules.settings.pathKinds[kindOf(v)].load ?? 1 : 1;
    best = best ? Math.min(best, load) : load;
  }
  return best || 1;
}

/** A citizen came on the tile it stands on: the grass wears. */
export function wearStep(c: Ctx, at: Point) {
  const { s, rules } = c;
  const steps = rules.settings.trailSteps;
  if (!steps) return;
  const x = Math.round(at.x), y = Math.round(at.y), key = tileKey(x, y);
  if (s.paths[key] || monoTaken(s).has(key) || s.placed.some((p) => p.cells.some((k) => k.x === x && k.y === y))) return;
  const wear = s.wear ??= {};
  wear[key] = (wear[key] ?? 0) + 1;
  if (wear[key] < steps) return;
  delete wear[key];
  s.paths = { ...s.paths, [key]: "earth" }; // a tick shares the paths: replace, never change
  c.routes = undefined;
  c.events.push({ type: "trail", x, y });
}
