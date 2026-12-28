/**
 * What a growing home may grow, age by age: the models of voxelBuilding/kits/homes.ts, of the same size. As in the
 * storages and the research, the kinds have an age: the home of age N knows the kinds of every age before.
 * The layout is that of research.ts, with this family. Pure.
 */
import type { Family, SiteKind, TowerHost } from "./researchKinds.ts";
import { familyWith } from "./researchKinds.ts";

export interface HomeKind extends SiteKind {
  /** Beds (the rules say the same, game-rules/). */
  beds?: number;
  gives: "beds" | "garden" | "seats" | "thing";
}

/** A hut of age 1: a house two tiles wide (slim.ts), two by two when new; `roof`, who may share it. */
const hut = (roof: string, beds: number): HomeKind => ({ age: 1, w: 2, d: 2, tall: 2, how: "slim", roof, beds, gives: "beds" });
/** The houses the towers are drawn with, those of age 5 too. */
const HOUSES = { wing3: { at: 3 }, house3: { at: 4 }, work3: { at: 4 }, town4: { at: 3 }, step4: { at: 4, top: 1 }, tall4: { at: 5, top: 1 }, brick5: { at: 4, top: 1 }, block5: { at: 6, top: 1 } } satisfies Readonly<Record<string, TowerHost>>;
export const HOME_KINDS: Readonly<Record<string, HomeKind>> = {
  hut: hut("thatch", 2),
  oval: hut("mound", 3),
  twin: hut("mound", 4),
  longhut: hut("ring", 5),
  pit: { age: 1, w: 2, d: 2, tall: 1, gives: "thing" },
  racks: { age: 1, w: 2, d: 2, tall: 1, gives: "thing" },
  patch: { age: 1, w: 2, d: 2, tall: 1, gives: "garden" },
  shade: { age: 1, w: 2, d: 2, tall: 1, gives: "seats" },
  thing1: { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  cabin2: { age: 2, w: 3, d: 3, tall: 2, how: "hall", beds: 3, gives: "beds" },
  lodge2: { age: 2, w: 3, d: 3, tall: 3, how: "hall", beds: 5, gives: "beds" },
  hall2: { age: 2, w: 5, d: 3, tall: 3, beds: 6, gives: "beds" },
  porch2: { age: 2, w: 2, d: 2, tall: 1, gives: "seats" },
  shed2: { age: 2, w: 2, d: 2, tall: 1, gives: "thing" },
  garden2: { age: 2, w: 2, d: 2, tall: 1, gives: "garden" },
  orchard2: { age: 2, w: 2, d: 2, tall: 1, gives: "garden" },
  thing2: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  wing3: { age: 3, w: 3, d: 3, tall: 2, how: "hall", beds: 4, gives: "beds" },
  house3: { age: 3, w: 3, d: 3, tall: 3, how: "hall", plain: 2, beds: 7, gives: "beds" },
  work3: { age: 3, w: 3, d: 3, tall: 3, how: "hall", beds: 4, gives: "beds" },
  gate3: { age: 3, w: 3, d: 3, tall: 3, how: "hall", roof: "house3", between: true, beds: 3, gives: "beds" },
  turret3: { age: 3, w: 3, d: 3, tall: 4, how: "hall", roof: "wing3", tower: HOUSES, tops: 2, beds: 1, gives: "beds" },
  orchard3: { age: 3, w: 2, d: 2, tall: 1, gives: "garden" },
  thing3: { age: 3, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  town4: { age: 4, w: 3, d: 3, tall: 3, how: "hall", beds: 6, gives: "beds" },
  step4: { age: 4, w: 3, d: 3, tall: 4, how: "hall", plain: 2, beds: 9, gives: "beds" },
  tall4: { age: 4, w: 3, d: 3, tall: 5, how: "hall", beds: 12, gives: "beds" },
  gate4: { age: 4, w: 3, d: 3, tall: 4, how: "hall", roof: "step4", between: true, beds: 5, gives: "beds" },
  terrace4: { age: 4, w: 3, d: 3, tall: 1, how: "hall", beds: 2, gives: "seats" },
  turret4: { age: 4, w: 3, d: 3, tall: 5, how: "hall", roof: "town4", tower: HOUSES, only: "Turn", beds: 1, gives: "beds" },
  cafe4: { age: 4, w: 2, d: 2, tall: 1, gives: "seats" },
  garden4: { age: 4, w: 2, d: 2, tall: 1, gives: "garden" },
  thing4: { age: 4, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** The shared ground each one starts with, five tiles by five. */
export const HOME_COURT: Readonly<Record<number, string>> = { 1: "hearth", 2: "well", 3: "plot", 4: "square" };
/** Huts apart from each other, ways that wander. */
export const HOMES: Family = familyWith(HOME_KINDS, HOME_COURT, { trees: 0.62, loose: true, winding: true, network: 4 });
export const homesUpTo = (age: number): string[] => Object.keys(HOME_KINDS).filter((k) => HOME_KINDS[k].age <= age);
/** The kits of the huts of age 1 (voxelBuilding/kits/homes1Slim.ts), in the homes of every age. */
export const HOME_HUT_KITS: Readonly<Record<string, { kit: string }>> = { hut: { kit: "home1_thatch" }, oval: { kit: "home1_mammoth" }, twin: { kit: "home1_earth" }, longhut: { kit: "home1_ring" } };
