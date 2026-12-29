/**
 * What the mining camp of age 2 may grow (grow_mine2): the mines of the game as they are drawn (voxelBuilding/kits/placed.ts),
 * the pit head, the miners' shelter and the small decorations (kits/mine2.ts), laid out by
 * research.ts. The copper mine is of age 3 in the rules: it is known from the start, the rules unlock it. Pure.
 */
import { type Family, familyWith, type SiteKind } from "./researchKinds.ts";

const lone = (side: number, tall: number, gives: string): SiteKind => ({ age: 2, w: side, d: side, tall, gives });
/** A house two wide of a later age in the rules (slim.ts), built as the workshops of that age: its roof group its own. */
const works = (roof: string): SiteKind => ({ ...lone(2, 2, "work"), how: "slim", roof });
export const MINE2_KINDS: Readonly<Record<string, SiteKind>> = {
  pithead: lone(2, 1, "seats"),
  // the mines: all of one size, each stands on a deposit of its ore
  quarry: lone(3, 3, "work"),
  ironmine: lone(3, 3, "work"),
  coalmine: lone(3, 3, "work"),
  claypit: lone(3, 1, "work"),
  coppermine: lone(3, 3, "work"),
  miners: lone(2, 2, "seats"),
  pump5: lone(3, 3, "work"),
  // bonus blocks (voxelBuilding/kits/bonus.ts)
  winch3: lone(2, 2, "work"),
  // the loading quay of the transporter, of age 3 in the rules: a house two wide (voxelBuilding/kits/carriers.ts)
  carter3: works("quay3"),
  smith4: works("works4"),
  track5: lone(2, 1, "work"),
  crusher6: works("vault6"),
  // of age 7 in the rules (voxelBuilding/kits/outdoor7.ts)
  oilwell: lone(3, 3, "work"),
  drill7: lone(3, 3, "work"),
  belt6: { age: 2, w: 1, d: 1, tall: 1, gives: "thing" },
  wagons: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const MINE2_COURT: Readonly<Record<number, string>> = { 2: "pitcourt2" };
export const MINE2: Family = {
  ...familyWith(MINE2_KINDS, MINE2_COURT, { trees: 0.4, winding: true, everyDoor: true, around: true }),
  alias: { yard: "pithead" },
};
