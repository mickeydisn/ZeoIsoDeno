/** The ground a building works: the one answer for the rules and for what the player is shown. Pure. */
import { centerOf } from "../roads/graph.ts";
import { buildOf } from "../rules/lookup.ts";
import { extractorOf, planterOf } from "../sites/levels.ts";
import type { GameState, Placed, Point, Rules } from "../types.ts";

export interface WorkZone {
  mid: Point;
  radius: number;
}

/** The tiles within `r` of `mid`. */
export function tilesWithin(mid: Point, r: number): Point[] {
  const out: Point[] = [];
  for (let y = Math.floor(mid.y - r); y <= Math.ceil(mid.y + r); y++) {
    for (let x = Math.floor(mid.x - r); x <= Math.ceil(mid.x + r); x++) if (Math.hypot(x - mid.x, y - mid.y) <= r) out.push({ x, y });
  }
  return out;
}

/** Where `p` plants, cuts or serves its relays; null: it has no such ground. */
export function zoneAt(s: GameState, rules: Rules, p: Placed): WorkZone | null {
  const def = buildOf(rules, p.build), mid = centerOf(p);
  const planter = planterOf(def, p);
  if (planter) {
    const more = planter.more && s.unlocks.includes(planter.more.needs) ? planter.more.radius : 0;
    return { mid, radius: planter.radius + more };
  }
  const extractor = extractorOf(def, p);
  if (extractor) return { mid, radius: extractor.radius };
  return def?.haul ? { mid, radius: def.haul.radius + (p.part?.radius ?? 0) } : null;
}
