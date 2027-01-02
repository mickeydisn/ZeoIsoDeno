/**
 * The worlds of a place, numbered from 1: each number always gives the same one, so that one can leave it, come back to it,
 * and see which are still to be tried. A world is its seed (streets, buildings, how many of each), its size and its ground.
 * Pure.
 */
import type { ArenaSave } from "../decks/types.ts";
import { GROUND_SETS } from "@iso-engine/game/land/groundSets.ts";

export interface World { n: number; seed: number; size: "medium" | "large"; relief: "rough" | "steep" }
/** Grounds and sizes come in turn: four worlds in a row give all of them. */
const TURN = [["medium", "rough"], ["large", "rough"], ["medium", "steep"], ["large", "steep"]] as const;
export function worldOf(place: string, n: number): World {
  let h = 2166136261;
  for (const c of `${place} ${n}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822507);
  const [size, relief] = TURN[(n - 1) % TURN.length];
  return { n, seed: 1 + (h >>> 0) % 1000000, size, relief };
}

/** How many worlds not won may be counted ahead: the list never goes further than that past the first gap. */
export const AHEAD = 10;
/** The last reachable world: the AHEAD-th one not won (never played, or only lost), counting from 1. */
export function lastWorld(runs: Record<number, { won: number }>): number {
  let n = 0, open = 0;
  while (open < AHEAD) if (!runs[++n]?.won) open++;
  return n;
}
/** The worlds to list: those not won up to the last reachable one; with `all`, every number up to it, and any won world past it. */
export function shownWorlds(runs: Record<number, { won: number }>, all: boolean): number[] {
  const last = lastWorld(runs);
  if (!all) return Array.from({ length: last }, (_, i) => i + 1).filter((n) => !runs[n]?.won);
  const past = Object.keys(runs).map(Number).filter((n) => n > last && runs[n]?.won).sort((a, b) => a - b);
  return [...Array.from({ length: last }, (_, i) => i + 1), ...past];
}

/** The worlds of an arena: one by site. */
export const ARENA_WORLDS = GROUND_SETS.length;
/** The site of its world `n`: four sets further each time, so that two in a row do not look alike (all come before one comes again). */
export const siteOf = (n: number): { id: string; name: string } => GROUND_SETS[(n - 1) * 4 % GROUND_SETS.length];
/** An arena in that world, with the world's own streets and relief. */
export function arenaInWorld(save: ArenaSave, n: number): ArenaSave {
  const { seed, relief } = worldOf(`arena ${save.id}`, n);
  return { ...save, site: siteOf(n).id, seed, relief };
}
