/**
 * The badges of a place: three difficulties, two grounds, two sizes, and three for the number of its worlds won: ten a
 * place. A world that is won gives the difficulty one chose, and the ground and the size of that world. Kept as bits. The
 * harder holds the easier: what is won on the hard way, the steep ground or the large size is won on those under it too.
 * Flat grounds and small sizes are offered no more: their places in the bits stay, so that what was kept still reads. Pure.
 */
import type { DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonConfig.ts";
import { type Level, LEVELS } from "../beasts/hero.ts";

export interface Way { level: Level; relief: DungeonRelief; size: DungeonSize }
export type AxisId = keyof Way;
export interface Axis<K extends AxisId = AxisId> { id: K; name: string; glyph: string; all: { id: Way[K]; name: string }[] }
export const LEVEL_IDS = Object.keys(LEVELS) as Level[];
export const RELIEFS: Axis<"relief">["all"] = [{ id: "flat", name: "Plat" }, { id: "rough", name: "Accidenté" }, { id: "steep", name: "Très accidenté" }];
export const SIZES: Axis<"size">["all"] = [{ id: "small", name: "Petit" }, { id: "medium", name: "Moyen" }, { id: "large", name: "Grand" }];
/** Every step of each axis, those offered no more too: a way is counted from them. */
const ALL: Record<AxisId, readonly string[]> = { level: LEVEL_IDS, relief: RELIEFS.map((o) => o.id), size: SIZES.map((o) => o.id) };
/** The first step offered of each axis. */
const FROM: Record<AxisId, number> = { level: 0, relief: 1, size: 1 };
export const AXES: readonly Axis[] = [
  { id: "level", name: "Difficulté", glyph: "skull", all: LEVEL_IDS.map((id) => ({ id, name: LEVELS[id].name })) },
  { id: "relief", name: "Terrain", glyph: "hill", all: RELIEFS.slice(1) },
  { id: "size", name: "Taille", glyph: "size", all: SIZES.slice(1) },
];
/** So many worlds of a place won give one more badge each. */
export const MANY = [1, 5, 10] as const;
/** The bits of those, after the three axes. */
export const manyBits = (won: number): number => MANY.reduce((all, n, i) => won >= n ? all | 1 << (9 + i) : all, 0);
/** Of a place. */
export const EACH = 10;
/** The badge of a win in « 3D » (progress.ts `Track`): its own track, apart from the three difficulties; only games of IN_3D have it. */
export const THIRD = 1 << 12;
/** The bits of the three difficulties. */
export const LEVEL_BITS = 0b111;
/** The bits that are shown and counted. */
const SHOWN = 0b1111110110111;

/** The bit of the i-th choice of an axis. */
export const bitOf = (axis: number, i: number): number => i < 0 ? 0 : 1 << (axis * 3 + i);
/** How far a way is on each axis, 0 to 2. (An arena of before was on a gentle ground: as a flat one.) */
const stepsOf = (way: Way): number[] => AXES.map(({ id }) => Math.max(0, ALL[id].indexOf(way[id])));
/** Those a run gives: its three, and those under them. */
export const badgesOf = (way: Way): number => stepsOf(way).reduce((all, n, a) => all | ((2 << n) - 1) << (a * 3), 0);
/** With those under them, for what was kept before they came along. */
export const withEasier = (bits: number): number => [0, 3, 6].reduce((all, at) => all | (bits >> at & 4 ? 7 : bits >> at & 2 ? 3 : bits >> at & 1) << at, 0);
/** The hardest way these badges tell of. */
export const wayOfBadges = (bits: number): Way => Object.fromEntries(AXES.map(({ id }, a) => [id, ALL[id][Math.max(0, ALL[id].findLastIndex((_, i) => bits & bitOf(a, i)))]])) as unknown as Way;
/** The bit of an offered choice of an axis. */
export const bitAt = (axis: number, id: string): number => bitOf(axis, ALL[AXES[axis].id].indexOf(id));

/** The easiest: whatever was won counts there. */
export const EASIEST: Way = { level: "easy", relief: "rough", size: "medium" };
/** The stars of a place, as bits, for each of the 27 ways. */
export type StarsAt = readonly number[];
export const cellOf = (way: Way): number => stepsOf(way).reduce((at, n) => at * 3 + n, 0);
/** Those stars won that way too, and so on all that are not harder on any axis. */
export function wonAt(had: StarsAt, stars: number, way: Way): number[] {
  const top = stepsOf(way);
  return Array.from({ length: 27 }, (_, i) => (had[i] ?? 0) | ([Math.floor(i / 9), Math.floor(i / 3) % 3, i % 3].every((n, a) => n <= top[a]) ? stars : 0));
}
/** "Normal · Accidenté · Petit". */
export const saysOfWay = (way: Way): string => AXES.map(({ id, all }) => all.find((o) => o.id === way[id])?.name ?? all[0].name).join(" · ");
export const countOf = (bits: number): number => { let n = 0; for (let i = 0; i < 13; i++) n +=(bits & SHOWN) >> i & 1; return n; };
/** The names of those, axis by axis; `i`: its rank among all the steps of the axis. */
export const namesOf = (bits: number): { axis: Axis; i: number; name: string }[] => AXES.flatMap((axis, a) => axis.all.flatMap((o, k) => bits & bitAt(a, o.id) ? [{ axis, i: k + FROM[axis.id], name: o.name }] : []));
