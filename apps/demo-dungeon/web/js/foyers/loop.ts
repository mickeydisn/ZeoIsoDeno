/**
 * The one ride of « Les Foyers »: a track of « La Fonderie » from one gate to the other. Its test ride, the buildings it passes
 * and whether it may be ridden; what the village takes and gives. Pure.
 */
import { AGE_OF, AGES, fluxOf, type Good, goodOf, type Key, type Sector } from "../linked/core.ts";
import { rated, type Ride, STRONG } from "../foundry/ride.ts";
import type { Track } from "../foundry/types.ts";
import { type Kind, near, type Stop, type Town } from "./town.ts";

/** Above, one is sick. */
export const SICK = 5;
export const trainOf = (t: Town): Track | undefined => t.plant.tracks.find((k) => "port" in k.from && k.from.port === t.out);
/** Whether the track passes beside a building. */
export const passes = (t: Town, k: Track, s: Stop): boolean => k.path.some((q) => s.cells.some((d) => near(t.plant.grid, q.cell, d) <= 1));
export const servedOf = (t: Town): boolean[] => {
  const k = trainOf(t);
  return t.stops.map((s) => !!k && passes(t, k, s));
};

export type Word = "ouvert" | "arret" | "fort" | "bon";
export interface Verdict { word: Word; ride?: Ride; served: boolean[]; says: string }
export function judge(t: Town): Verdict {
  const served = servedOf(t), track = trainOf(t);
  if (!track?.to) return { word: "ouvert", served, says: "La voie n’est pas finie : va jusqu’à l’arrivée" };
  const ride = rated(t.plant, track), said = (word: Word, says: string): Verdict => ({ word, ride, served, says });
  if (ride.stops) return said("arret", "Le wagon s’arrête avant la fin : un lanceur ou une chaîne");
  if (ride.sick > SICK || ride.strength > STRONG || ride.hot.size) return said("fort", "Trop fort, on a mal au cœur : long virage, frein, ou moins de figures");
  return said("bon", "Le wagon va jusqu’au bout");
}

/** What the village takes and gives, by the cards of its sector. */
export interface Wants { takes: [Good, number][]; gives: [Good, number][]; science: number }
export function wantsOf(s: Sector): Wants {
  const { flux, science } = fluxOf(s), all = Object.entries(flux) as [Good, number][];
  return { takes: all.filter(([, n]) => n < 0).map(([g, n]) => [g, -n]), gives: all.filter(([, n]) => n > 0), science };
}
/** The age of a sector: that of its latest card. */
export const ageOfSector = (s: Sector): number => Math.max(1, ...s.cards.map((c) => AGE_OF[c] ?? 1));
/** Whether a good holds this place of the frame (the meal, the vial of science…) at one of the ages. */
export const isKey = (good: Good, key: Key): boolean => Array.from({ length: AGES }, (_, i) => goodOf(i + 1, key)).includes(good);
/** Where the last wagon sets down a good: the meals at the canteen, the vials at the study, the rest at the homes. */
export const dropsAt = (good: Good): Kind => isKey(good, "m") ? "cantine" : isKey(good, "v") ? "etude" : "maison";
