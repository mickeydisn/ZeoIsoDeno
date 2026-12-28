/**
 * What the growing works of age 5 may grow: the models of voxelBuilding/kits/crafts5.ts, of the same size, each trade made
 * from its single building. Most end a wing of the halls (`head`); the offices of plans and the
 * saw, too wide for a wing, stand apart. The trades of the ages before may stand in it too, with the tiles they
 * already have. Laid out by research.ts. Pure.
 */
import { CRAFT_KINDS, type CraftKind } from "./craftsKinds.ts";
import type { Family } from "./researchKinds.ts";
import { familyWith } from "./researchKinds.ts";

/** The trades of age 5 alone. */
export const CRAFT5_KINDS: Readonly<Record<string, CraftKind>> = {
  hall5: { age: 5, w: 3, d: 3, tall: 2.5, how: "hall", gives: "hall" },
  gate5: { age: 5, w: 3, d: 3, tall: 3, how: "hall", roof: "hall5", between: true, gives: "hall" },
  // they join the halls
  foundry5: { age: 5, w: 3, d: 5, tall: 4, how: "hall", roof: "hall5", head: 5, gives: "work", work: "steamfoundry" },
  rail5: { age: 5, w: 3, d: 5, tall: 3, how: "hall", roof: "hall5", head: 5, gives: "work", work: "railmill" },
  boiler5: { age: 5, w: 3, d: 4, tall: 3, how: "hall", roof: "hall5", head: 4, gives: "work", work: "boilershop" },
  tool5: { age: 5, w: 3, d: 3, tall: 2.5, how: "hall", roof: "hall5", head: 3, gives: "work", work: "toolroom" },
  gear5: { age: 5, w: 3, d: 3, tall: 2.5, how: "hall", roof: "hall5", head: 3, gives: "work", work: "gearworks" },
  pipe5: { age: 5, w: 3, d: 4, tall: 2.5, how: "hall", roof: "hall5", head: 4, gives: "work", work: "pipeworks" },
  engine5: { age: 5, w: 3, d: 4, tall: 4, how: "hall", roof: "hall5", head: 4, gives: "boost", work: "steamengine" },
  compass5: { age: 5, w: 3, d: 3, tall: 3, how: "hall", roof: "hall5", head: 3, gives: "work", work: "compassmaker" },
  pulley5: { age: 5, w: 3, d: 3, tall: 2.5, how: "hall", roof: "hall5", head: 3, gives: "work", work: "pulleyworks" },
  crate5: { age: 5, w: 3, d: 3, tall: 2.5, how: "hall", roof: "hall5", head: 3, gives: "work", work: "crateworks" },
  pot5: { age: 5, w: 3, d: 3, tall: 3, how: "hall", roof: "hall5", head: 3, gives: "work", work: "stoneware" },
  // they stand apart
  draw5: { age: 5, w: 3, d: 3, tall: 3, gives: "work", work: "drawingoffice" },
  map5: { age: 5, w: 3, d: 3, tall: 3, gives: "work", work: "cartographer" },
  saw5: { age: 5, w: 4, d: 3, tall: 2.5, gives: "work", work: "steamsaw" },
  greatforge: { age: 5, w: 4, d: 4, tall: 4, gives: "boost" },
  // the yard
  arm5: { age: 5, w: 2, d: 2, tall: 1.5, gives: "thing", work: "beltarm" },
  canteen5: { age: 5, w: 2, d: 2, tall: 1, gives: "seats" },
  crane5: { age: 5, w: 2, d: 2, tall: 2, gives: "thing" },
  thing5: { age: 5, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** With those of the ages before. */
export const CRAFTS5_KINDS: Readonly<Record<string, CraftKind>> = { ...CRAFT5_KINDS, ...CRAFT_KINDS };
export const CRAFTS5: Family = familyWith(CRAFTS5_KINDS, { 5: "turntable" }, { trees: 0.5, winding: true, everyDoor: true, lean: 17, network: 4 });
