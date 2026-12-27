/**
 * What the growing home of age 5 may grow: the models of voxelBuilding/kits/homes5.ts, of the same size, made from the
 * single houses of the town. The blocks join in rows that turn about courtyards, a covered passage through them; the
 * things of the square stand apart. The homes of the ages before may stand in it too. Laid out by research.ts. Pure.
 */
import { HOME_KINDS, type HomeKind } from "./homesKinds.ts";
import type { Family } from "./researchKinds.ts";
import { plazas } from "./researchKinds.ts";

/** The houses of age 5 alone. */
export const HOME5_KINDS: Readonly<Record<string, HomeKind>> = {
  brick5: { age: 5, w: 3, d: 3, tall: 4, how: "hall", join: "town5", beds: 10, gives: "beds" },
  loft5: { age: 5, w: 3, d: 3, tall: 4.5, how: "hall", join: "town5", beds: 12, gives: "beds" },
  block5: { age: 5, w: 3, d: 3, tall: 6, how: "hall", join: "town5", beds: 16, gives: "beds" },
  corner5: { age: 5, w: 3, d: 3, tall: 7, how: "hall", join: "town5", beds: 20, gives: "beds" },
  gate5: { age: 5, w: 3, d: 3, tall: 5, how: "hall", join: "town5", between: true, beds: 8, gives: "beds" },
  winter5: { age: 5, w: 3, d: 3, tall: 2, how: "hall", join: "town5", beds: 2, gives: "seats" },
  lift5: { age: 5, w: 2, d: 2, tall: 5, how: "lean", joint: 0, beds: 1, gives: "beds" },
  cafe5: { age: 5, w: 2, d: 2, tall: 1, gives: "seats" },
  cab5: { age: 5, w: 2, d: 2, tall: 1, gives: "thing" },
  garden5: { age: 5, w: 2, d: 2, tall: 1, gives: "garden" },
  thing5: { age: 5, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** With those of the ages before. */
export const HOMES5_KINDS: Readonly<Record<string, HomeKind>> = { ...HOME5_KINDS, ...HOME_KINDS };
export const HOMES5: Family = { kinds: { ...HOMES5_KINDS, ...plazas({ 5: "plaza" }) }, courts: { 5: "plaza" }, manners: { row: 6, trees: 0.55, varied: true, winding: true, bends: true, everyDoor: true, lean: 26, along: true } };
