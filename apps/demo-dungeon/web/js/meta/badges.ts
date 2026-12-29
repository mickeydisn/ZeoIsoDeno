/**
 * The badges of a place: one for each way it was won. Three difficulties, three grounds, three sizes: nine a place, and a
 * run that is won gives the three of its choice at once. Kept as bits. Pure.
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
/** The three a run gives. */
export const badgesOf = (way: Way): number => AXES.reduce((all, { id, all: list }, a) => all | bitOf(a, list.findIndex((o) => o.id === way[id])), 0);
export const countOf = (bits: number): number => { let n = 0; for (let i = 0; i < EACH; i++) n += bits >> i & 1; return n; };
/** The names of those, axis by axis. */
export const namesOf = (bits: number): { axis: Axis; i: number; name: string }[] => AXES.flatMap((axis, a) => axis.all.flatMap((o, i) => bits & bitOf(a, i) ? [{ axis, i, name: o.name }] : []));
