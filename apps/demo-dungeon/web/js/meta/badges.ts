/**
 * The badges of a place: one for each way it was won. Three difficulties, three grounds, three sizes: nine a place, and a
 * run that is won gives the three of its choice at once. Kept as bits. The harder
 * holds the easier: what is won on the hard way, the steep ground or the large size is won on those under it too. Pure.
 */
import type { DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonConfig.ts";
import { type Level, LEVELS } from "../beasts/hero.ts";

export interface Way { level: Level; relief: DungeonRelief; size: DungeonSize }
export type AxisId = keyof Way;
export interface Axis<K extends AxisId = AxisId> { id: K; name: string; glyph: string; all: { id: Way[K]; name: string }[] }
export const LEVEL_IDS = Object.keys(LEVELS) as Level[];
export const RELIEFS: Axis<"relief">["all"] = [{ id: "flat", name: "Plat" }, { id: "rough", name: "Accidenté" }, { id: "steep", name: "Très accidenté" }];
export const SIZES: Axis<"size">["all"] = [{ id: "small", name: "Petit" }, { id: "medium", name: "Moyen" }, { id: "large", name: "Grand" }];
export const AXES: readonly Axis[] = [
  { id: "level", name: "Difficulté", glyph: "skull", all: LEVEL_IDS.map((id) => ({ id, name: LEVELS[id].name })) },
  { id: "relief", name: "Terrain", glyph: "hill", all: RELIEFS },
  { id: "size", name: "Taille", glyph: "size", all: SIZES },
];
/** Of a place. */
export const EACH = 9;

/** The bit of the i-th choice of an axis. */
export const bitOf = (axis: number, i: number): number => i < 0 ? 0 : 1 << (axis * 3 + i);
/** How far a way is on each axis, 0 to 2. (An arena of before was on a gentle ground: as a flat one.) */
const stepsOf = (way: Way): number[] => AXES.map(({ id, all }) => Math.max(0, all.findIndex((o) => o.id === way[id])));
/** Those a run gives: its three, and those under them. */
export const badgesOf = (way: Way): number => stepsOf(way).reduce((all, n, a) => all | ((2 << n) - 1) << (a * 3), 0);
/** With those under them, for what was kept before they came along. */
export const withEasier = (bits: number): number => [0, 3, 6].reduce((all, at) => all | (bits >> at & 4 ? 7 : bits >> at & 2 ? 3 : bits >> at & 1) << at, 0);
/** The hardest way these badges tell of. */
export const wayOfBadges = (bits: number): Way => Object.fromEntries(AXES.map(({ id, all }, a) => [id, all[Math.max(0, all.findLastIndex((_, i) => bits & bitOf(a, i)))].id])) as unknown as Way;

/** The easiest: whatever was won counts there. */
export const EASIEST: Way = { level: "easy", relief: "flat", size: "small" };
/** The stars of a place, as bits, for each of the 27 ways. */
export type StarsAt = readonly number[];
export const cellOf = (way: Way): number => stepsOf(way).reduce((at, n) => at * 3 + n, 0);
/** Those stars won that way too, and so on all that are not harder on any axis. */
export function wonAt(had: StarsAt, stars: number, way: Way): number[] {
  const top = stepsOf(way);
  return Array.from({ length: 27 }, (_, i) => (had[i] ?? 0) | ([Math.floor(i / 9), Math.floor(i / 3) % 3, i % 3].every((n, a) => n <= top[a]) ? stars : 0));
}
/** "Normal · Accidenté · Petit". */
export const saysOfWay = (way: Way): string => stepsOf(way).map((n, a) => AXES[a].all[n].name).join(" · ");
export const countOf = (bits: number): number => { let n = 0; for (let i = 0; i < EACH; i++) n += bits >> i & 1; return n; };
/** The names of those, axis by axis. */
export const namesOf = (bits: number): { axis: Axis; i: number; name: string }[] => AXES.flatMap((axis, a) => axis.all.flatMap((o, i) => bits & bitOf(a, i) ? [{ axis, i, name: o.name }] : []));
