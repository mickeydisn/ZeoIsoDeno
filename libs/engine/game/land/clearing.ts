/**
 * What grows wild where a building is set: rocks, trees and bushes never refuse it, they are destroyed. Nothing is
 * given, and they do not come back when the building goes. A seam of ore stays under the floor. Pure.
 */
import { tileKey } from "../roads/field.ts";
import { mine } from "./cutPlants.ts";
import type { GameState, Point, WorldView } from "../types.ts";

/** Is it destroyed by what is built on it? Not a seam, nor a beast. */
export const isCleared = (it: { sheet: string; label: string }): boolean => it.sheet !== "Faune" && !it.label.startsWith("vox_ore_");

/** Why the ground refuses a building on these cells, or null. A path still goes round a rock: it asks `view.blocked`. */
export function siteRefused(view: WorldView | undefined, cells: Point[]): string | null {
  const why = view?.blocked?.(cells) ?? null;
  // the last thing the land looks at: nothing else is in the way
  return why === "plant_in_way" ? null : why;
}

/** The loose rocks a building on these cells would destroy: for the place in hand. */
export function rocksUnder(s: GameState, view: WorldView | undefined, cells: readonly Point[]): number {
  return cells.reduce((n, c) => n + (view?.near?.(c.x, c.y, 0).some((it) => it.sheet === "VoxRock" && isCleared(it) && !(tileKey(it.x, it.y) in s.harvested)) ? 1 : 0), 0);
}

/** Destroys what grows on these cells, planted or wild. `keep`: tiles whose planted trees stay (plantations). */
export function clearGround(s: GameState, view: WorldView | undefined, cells: readonly Point[], keep: ReadonlySet<string> = new Set()): void {
  if (!cells.length) return;
  const own = new Set(cells.map((t) => tileKey(t.x, t.y)));
  // the list is replaced, never changed (clone.ts)
  if (s.planted && [...own].some((k) => k in s.planted! && !keep.has(k))) s.planted = Object.fromEntries(Object.entries(s.planted).filter(([k]) => !own.has(k) || keep.has(k)));
  if (!view?.near) return;
  const [{ x, y }] = cells, far = Math.max(...cells.map((t) => Math.hypot(t.x - x, t.y - y)));
  for (const it of view.near(x, y, Math.ceil(far))) {
    const k = tileKey(it.x, it.y);
    if (!own.has(k) || s.planted?.[k] || !isCleared(it)) continue;
    mine(s, "harvested")[k] = null;
    delete mine(s, "hits")[k];
  }
}
