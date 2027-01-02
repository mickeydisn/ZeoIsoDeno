/**
 * The fog: the map is cut in areas of `areaSize` tiles. An area is revealed by the age (a radius
 * around the camp, `ages[].reveal`), by the player (radius 1) or by a scout building.
 * A rules file with no `reveal` has no fog at all.
 */
import { bodies } from "../cityMayor/bodies.ts";
import { buildOf } from "../rules/lookup.ts";
import type { GameState, Point, Rules } from "../types.ts";

export const areaSize = (rules: Rules): number => rules.settings.areaSize ?? 32;

export const fogOn = (rules: Rules): boolean => rules.ages.some((a) => a.reveal !== undefined);

/** The camp: kept at the start of a game; an older save takes its first building. */
export function homeOf(s: GameState): Point {
  if (s.home) return s.home;
  const first = s.placed[0];
  return first ? { x: first.x, y: first.y } : s.player ?? { x: 0, y: 0 };
}

/** Radius in areas that the current age shows around the camp. */
export function ageRadius(s: GameState, rules: Rules): number {
  return Math.max(0, ...rules.ages.filter((a) => a.id <= s.age).map((a) => a.reveal ?? 0));
}

const cell = (v: number, size: number) => Math.floor(v / size);

/** Chebyshev distance, in areas, between the areas of two points. */
function apart(a: Point, b: Point, size: number): number {
  return Math.max(Math.abs(cell(a.x, size) - cell(b.x, size)), Math.abs(cell(a.y, size) - cell(b.y, size)));
}

/** The circles of sight that move or appear with the game (not the one of the age). */
function watchers(s: GameState, rules: Rules): { at: Point; areas: number }[] {
  const out = bodies(s).map((at) => ({ at, areas: 1 }));
  for (const p of s.placed) {
    const scout = p.built ? buildOf(rules, p.build)?.scout : undefined;
    if (scout) out.push({ at: p, areas: scout.areas });
  }
  return out;
}

/** The same question for many points at once: what the state says is read a single time. */
export function sight(s: GameState, rules: Rules): (x: number, y: number) => boolean {
  if (!fogOn(rules)) return () => true;
  const size = areaSize(rules), home = homeOf(s), radius = ageRadius(s, rules);
  let seers: ReturnType<typeof watchers> | null = null;
  return (x, y) => {
    const at = { x, y };
    return apart(home, at, size) <= radius || !!s.seen_areas?.[`${cell(x, size)},${cell(y, size)}`] || (seers ??= watchers(s, rules)).some((w) => apart(w.at, at, size) <= w.areas);
  };
}

export const revealed = (s: GameState, rules: Rules, x: number, y: number): boolean => sight(s, rules)(x, y);

/** Keeps the areas the player and the scouts see outside the circle of the age. */
export function stepFog(s: GameState, rules: Rules): void {
  if (!fogOn(rules)) return;
  const size = areaSize(rules), home = homeOf(s), radius = ageRadius(s, rules);
  let fresh: Record<string, true> | null = null;
  for (const w of watchers(s, rules)) {
    for (let dx = -w.areas; dx <= w.areas; dx++) {
      for (let dy = -w.areas; dy <= w.areas; dy++) {
        const cx = cell(w.at.x, size) + dx, cy = cell(w.at.y, size) + dy;
        if (apart(home, { x: cx * size, y: cy * size }, size) <= radius) continue;
        const key = `${cx},${cy}`;
        if (s.seen_areas?.[key]) continue;
        (fresh ??= { ...s.seen_areas })[key] = true;
      }
    }
  }
  if (fresh) s.seen_areas = fresh;
}
