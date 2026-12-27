/**
 * What a growing home may grow, age by age: the models of voxelBuilding/kits/homes.ts, of the same size. As in the
 * storages and the research, the kinds have an age: the home of age N knows the kinds of every age before.
 * The layout is that of research.ts, with this family. Pure.
 */
import type { Family, SiteKind } from "./researchKinds.ts";
import { plazas } from "./researchKinds.ts";

export interface HomeKind extends SiteKind {
  /** Beds (the rules say the same, game-rules/). */
  beds?: number;
  gives: "beds" | "garden" | "seats" | "thing";
}

export const HOME_KINDS: Readonly<Record<string, HomeKind>> = {
  hut: { age: 1, w: 3, d: 3, tall: 1.5, beds: 2, gives: "beds" },
  oval: { age: 1, w: 4, d: 3, tall: 1.5, beds: 3, gives: "beds" },
  twin: { age: 1, w: 5, d: 3, tall: 1.6, beds: 4, gives: "beds" },
  longhut: { age: 1, w: 5, d: 3, tall: 2, beds: 5, gives: "beds" },
  pit: { age: 1, w: 2, d: 2, tall: 1, gives: "thing" },
  racks: { age: 1, w: 2, d: 2, tall: 1, gives: "thing" },
  patch: { age: 1, w: 2, d: 2, tall: 1, gives: "garden" },
  shade: { age: 1, w: 2, d: 2, tall: 1, gives: "seats" },
  thing1: { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  cabin2: { age: 2, w: 3, d: 3, tall: 2, how: "hall", join: "timber", beds: 3, gives: "beds" },
  lodge2: { age: 2, w: 3, d: 3, tall: 3, how: "hall", join: "timber", beds: 5, gives: "beds" },
  hall2: { age: 2, w: 5, d: 3, tall: 3, beds: 6, gives: "beds" },
  porch2: { age: 2, w: 2, d: 2, tall: 1, gives: "seats" },
  shed2: { age: 2, w: 2, d: 2, tall: 1, gives: "thing" },
  garden2: { age: 2, w: 2, d: 2, tall: 1, gives: "garden" },
  orchard2: { age: 2, w: 2, d: 2, tall: 1, gives: "garden" },
  thing2: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  wing3: { age: 3, w: 3, d: 3, tall: 2, how: "hall", join: "oak", beds: 4, gives: "beds" },
  house3: { age: 3, w: 3, d: 3, tall: 3, how: "hall", join: "oak", beds: 7, gives: "beds" },
  work3: { age: 3, w: 3, d: 3, tall: 3, how: "hall", join: "oak", beds: 4, gives: "beds" },
  gate3: { age: 3, w: 3, d: 3, tall: 3, how: "hall", join: "oak", between: true, beds: 3, gives: "beds" },
  turret3: { age: 3, w: 2, d: 2, tall: 4, how: "lean", beds: 1, gives: "beds" },
  orchard3: { age: 3, w: 2, d: 2, tall: 1, gives: "garden" },
  thing3: { age: 3, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  town4: { age: 4, w: 3, d: 3, tall: 3, how: "hall", join: "stone", beds: 6, gives: "beds" },
  step4: { age: 4, w: 3, d: 3, tall: 4, how: "hall", join: "stone", beds: 9, gives: "beds" },
  tall4: { age: 4, w: 3, d: 3, tall: 5, how: "hall", join: "stone", beds: 12, gives: "beds" },
  gate4: { age: 4, w: 3, d: 3, tall: 4, how: "hall", join: "stone", between: true, beds: 5, gives: "beds" },
  terrace4: { age: 4, w: 3, d: 3, tall: 1, how: "hall", join: "stone", beds: 2, gives: "seats" },
  turret4: { age: 4, w: 2, d: 2, tall: 4, how: "lean", beds: 1, gives: "beds" },
  cafe4: { age: 4, w: 2, d: 2, tall: 1, gives: "seats" },
  garden4: { age: 4, w: 2, d: 2, tall: 1, gives: "garden" },
  thing4: { age: 4, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** The shared ground each one starts with, five tiles by five. */
export const HOME_COURT: Readonly<Record<number, string>> = { 1: "hearth", 2: "well", 3: "plot", 4: "square" };
/** Houses of all heights in one row, huts apart from each other, ways that wander. */
export const HOMES: Family = { kinds: { ...HOME_KINDS, ...plazas(HOME_COURT) }, courts: HOME_COURT, manners: { row: 4, trees: 0.62, varied: true, loose: true, winding: true } };
export const homesUpTo = (age: number): string[] => Object.keys(HOME_KINDS).filter((k) => HOME_KINDS[k].age <= age);
