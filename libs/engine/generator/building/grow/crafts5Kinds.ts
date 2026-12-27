/**
 * What the growing works of age 5 may grow: the models of voxelBuilding/kits/crafts5.ts, of the same size, each trade made
 * from its single building. What shares power, ore and steel leans on the halls (`joint`: its passage into them); what is
 * quiet, or throws sparks and dust, stands apart. The trades of the ages before may stand in it too, with the tiles they
 * already have. Laid out by research.ts. Pure.
 */
import { CRAFT_KINDS, type CraftKind } from "./craftsKinds.ts";
import type { Family } from "./researchKinds.ts";
import { plazas } from "./researchKinds.ts";

/** The trades of age 5 alone. */
export const CRAFT5_KINDS: Readonly<Record<string, CraftKind>> = {
  hall5: { age: 5, w: 3, d: 3, tall: 2.5, how: "hall", join: "works5", gives: "hall" },
  gate5: { age: 5, w: 3, d: 3, tall: 3, how: "hall", join: "works5", between: true, gives: "hall" },
  // they join the halls
  foundry5: { age: 5, w: 4, d: 4, tall: 4, how: "lean", joint: 0.5, gives: "work", work: "steamfoundry" },
  rail5: { age: 5, w: 5, d: 3, tall: 3, how: "lean", joint: 0, gives: "work", work: "railmill" },
  boiler5: { age: 5, w: 4, d: 3, tall: 3, how: "lean", joint: 0.5, gives: "work", work: "boilershop" },
  tool5: { age: 5, w: 3, d: 3, tall: 2.5, how: "lean", joint: 0, gives: "work", work: "toolroom" },
  gear5: { age: 5, w: 3, d: 3, tall: 2.5, how: "lean", joint: 0, gives: "work", work: "gearworks" },
  pipe5: { age: 5, w: 4, d: 3, tall: 2.5, how: "lean", joint: -0.5, gives: "work", work: "pipeworks" },
  engine5: { age: 5, w: 4, d: 3, tall: 4, how: "lean", joint: 0.5, gives: "boost", work: "steamengine" },
  // they stand apart
  draw5: { age: 5, w: 3, d: 3, tall: 3, gives: "work", work: "drawingoffice" },
  compass5: { age: 5, w: 3, d: 3, tall: 2.5, gives: "work", work: "compassmaker" },
  map5: { age: 5, w: 3, d: 3, tall: 3, gives: "work", work: "cartographer" },
  saw5: { age: 5, w: 4, d: 3, tall: 2.5, gives: "work", work: "steamsaw" },
  pulley5: { age: 5, w: 3, d: 3, tall: 2.5, gives: "work", work: "pulleyworks" },
  crate5: { age: 5, w: 3, d: 3, tall: 2, gives: "work", work: "crateworks" },
  pot5: { age: 5, w: 3, d: 3, tall: 2.5, gives: "work", work: "stoneware" },
  // the yard
  arm5: { age: 5, w: 2, d: 2, tall: 1.5, gives: "thing", work: "beltarm" },
  canteen5: { age: 5, w: 2, d: 2, tall: 1, gives: "seats" },
  crane5: { age: 5, w: 2, d: 2, tall: 2, gives: "thing" },
  thing5: { age: 5, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** With those of the ages before. */
export const CRAFTS5_KINDS: Readonly<Record<string, CraftKind>> = { ...CRAFT5_KINDS, ...CRAFT_KINDS };
export const CRAFTS5: Family = { kinds: { ...CRAFTS5_KINDS, ...plazas({ 5: "turntable" }) }, courts: { 5: "turntable" }, manners: { row: 6, trees: 0.5, varied: true, winding: true, bends: true, everyDoor: true, lean: 17, along: true } };
