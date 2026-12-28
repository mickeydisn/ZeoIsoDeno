/**
 * Links between cities: the link of an age (the best one open) and the number of links a flow needs.
 * The rate of a link is the engine's formula (towns.ts linkRate): load x 60 / (tripSeconds x max(1, distance / 10)).
 * The age of each link is where iso-config defines it (age3 porters and horse, age4 boat, age6 trains, age7 plane).
 * Pure.
 */
import type { Rules } from "../../../../libs/engine/game/types.ts";

/** The age where each link is first available (from the rules files of iso-config/game-rules). */
export const LINK_AGE: Record<string, number> = { porters: 3, horse: 3, boat: 4, train: 6, etrain: 6, plane: 7 };

export interface LinkChoice {
  id: string;
  name: string;
  /** Pieces a minute one link carries over the distance. */
  perMin: number;
}

/** Pieces a minute of one link over `distance` tiles. */
export const linkPerMin = (load: number, tripSeconds: number, distance: number): number => (load * 60) / (tripSeconds * Math.max(1, distance / 10));

/** The link with the most pieces a minute among those open at the age; null when none. */
export function bestLink(rules: Rules, age: number, distance: number): LinkChoice | null {
  let best: LinkChoice | null = null;
  for (const d of rules.links ?? []) {
    const at = LINK_AGE[d.id];
    if (at === undefined || at > age) continue;
    const perMin = linkPerMin(d.load, d.tripSeconds, distance);
    if (!best || perMin > best.perMin) best = { id: d.id, name: d.name, perMin };
  }
  return best;
}

/** Links a flow needs (one link per parallel line): 0 when nothing moves, Infinity when no link is open. */
export function linksFor(perMin: number, link: LinkChoice | null): number {
  if (perMin <= 1e-9) return 0;
  if (!link) return Infinity;
  return Math.ceil(perMin / link.perMin - 1e-9);
}

export interface Flow {
  item: string;
  from: number;
  to: number;
  perMin: number;
  /** Links needed (one carrier each, in the sending city). */
  links: number;
}
