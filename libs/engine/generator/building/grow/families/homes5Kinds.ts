/**
 * What the growing home of age 5 may grow: the models of voxelBuilding/kits/homes5.ts, of the same size, made from the
 * single houses of the town. The blocks join in rows that turn about courtyards, a covered passage through them; the
 * things of the square stand apart. The homes of the ages before may stand in it too. Laid out by research.ts. Pure.
 */
import { HOME_KINDS, type HomeKind } from "./homesKinds.ts";
import type { Family } from "./researchKinds.ts";
import { familyWith } from "./researchKinds.ts";

/** The houses of age 5 alone. */
export const HOME5_KINDS: Readonly<Record<string, HomeKind>> = {
  brick5: { age: 5, w: 3, d: 3, tall: 4, how: "hall", beds: 10, gives: "beds" },
  loft5: { age: 5, w: 3, d: 3, tall: 4.5, how: "hall", beds: 12, gives: "beds" },
  block5: { age: 5, w: 3, d: 3, tall: 6, how: "hall", beds: 16, gives: "beds" },
  corner5: { age: 5, w: 3, d: 3, tall: 7, how: "hall", beds: 20, gives: "beds" },
  gate5: { age: 5, w: 3, d: 3, tall: 5, how: "hall", roof: "block5", between: true, beds: 8, gives: "beds" },
  winter5: { age: 5, w: 3, d: 3, tall: 2, how: "hall", beds: 2, gives: "seats" },
  lift5: { age: 5, w: 3, d: 3, tall: 5, how: "hall", roof: "block5", tower: { town4: { at: 3 }, step4: { at: 4 }, tall4: { at: 5 }, brick5: { at: 4 }, block5: { at: 6 } }, only: "Fork", beds: 1, gives: "beds" },
  cafe5: { age: 5, w: 2, d: 2, tall: 1, gives: "seats" },
  cab5: { age: 5, w: 2, d: 2, tall: 1, gives: "thing" },
  garden5: { age: 5, w: 2, d: 2, tall: 1, gives: "garden" },
  kiosk: { age: 5, w: 1, d: 1, tall: 2, gives: "seats" },
  postercolumn: { age: 5, w: 1, d: 1, tall: 2, gives: "thing" },
  cafetables: { age: 5, w: 1, d: 1, tall: 1, gives: "seats" },
  thing5: { age: 5, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** With those of the ages before. */
export const HOMES5_KINDS: Readonly<Record<string, HomeKind>> = { ...HOME5_KINDS, ...HOME_KINDS };
export const HOMES5: Family = familyWith(HOMES5_KINDS, { 5: "plaza" }, { trees: 0.55, winding: true, everyDoor: true, lean: 26, network: 4 });
