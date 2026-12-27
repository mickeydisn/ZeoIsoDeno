/**
 * What the growing storages of ages 1 and 2 may grow (grow_store1, grow_store2): their halls as blocks two tiles by two
 * made of the pictures they already have, their heaps, benches, lamps and wells as things, a yard, laid out by
 * research.ts. The storages of ages 3 and 4 are laid out otherwise (storeKinds.ts, dense.ts). Pure.
 */
import { type Family, familyWith, type SiteKind } from "./researchKinds.ts";

export interface StoreBlock extends SiteKind {
  /** The 3D kit whose corners draw it, and the one of its signed corner. */
  kit?: string;
  sign?: string;
}
const block = (age: number, tall: number, name: string, gives = "room"): StoreBlock => ({ age, w: 2, d: 2, tall, gives, kit: `store${age}_${name}`, sign: `store${age}_${name}_sign` });
const thing = (age: number, tall = 1): StoreBlock => ({ age, w: 1, d: 1, tall, how: "thing", gives: "thing" });
/** A yard, `side` tiles by `side`. */
const patio = (age: number, side: number): StoreBlock => ({ age, w: side, d: side, tall: 1, gives: "seats" });

export const STORES1_KINDS: Readonly<Record<string, StoreBlock>> = {
  reserve: block(1, 2, "reserve"),
  // two by two: within the reach of this depot, three by three, the last ones found no room
  patio1: patio(1, 2),
  bench: thing(1),
  well: thing(1),
};
export const STORES2_KINDS: Readonly<Record<string, StoreBlock>> = {
  reserve: block(2, 2, "reserve"),
  granary: block(2, 3, "granary"),
  loft: block(2, 4, "loft"),
  relay: block(2, 2, "relay", "porters"),
  patio2: patio(2, 3),
  // the covered heaps of age 1
  stock: thing(2),
  bench: thing(2),
  lamp: thing(2),
  well: thing(2),
};
/** No order asks for them: they name the families (siteFamilies.ts). */
export const STORE1_COURT: Readonly<Record<number, string>> = { 1: "storeyard1" };
export const STORE2_COURT: Readonly<Record<number, string>> = { 2: "storeyard2" };
// around: many units for their reach, behind the gate alone the last ones found no room
const manners: Family["manners"] = { trees: 0.4, winding: true, everyDoor: true, apart: 1.2, around: true };
export const STORES1: Family = familyWith(STORES1_KINDS, STORE1_COURT, manners);
export const STORES2: Family = familyWith(STORES2_KINDS, STORE2_COURT, manners);
