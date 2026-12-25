/** The ground a building works: the one answer for the rules and for what the player is shown. Pure. */
import { centerOf } from "./graph.ts";
import { groveOf } from "./growing.ts";
import { extractorOf, planterOf } from "./levels.ts";
import type { GameState, Placed, Point, Rules } from "./types.ts";

export interface WorkZone {
  mid: Point;
  radius: number;
  /** The tiles themselves, when it is not the disc round `mid`: the plantations of a growing building. */
  tiles?: Point[];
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
  const def = rules.builds.find((b) => b.id === p.build), mid = centerOf(p);
  const planter = planterOf(def, p);
  if (planter) {
    // a growing building's nursery plants on its plantations only, however far
    const of = p.part && s.placed.find((q) => q.id === p.part!.of), grove = of ? groveOf(of) : [];
    return grove.length ? { mid, radius: Math.max(...grove.map((t) => Math.hypot(t.x - mid.x, t.y - mid.y))), tiles: grove } : { mid, radius: planter.radius };
  }
  const extractor = extractorOf(def, p);
  if (extractor) return { mid, radius: extractor.radius };
  return def?.haul ? { mid, radius: def.haul.radius + (p.part?.radius ?? 0) } : null;
}
