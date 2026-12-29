/**
 * What the growing storages of ages 1 to 4 may grow (grow_store1, grow_store2, grow_stone, grow_store4): their stores as
 * houses two tiles wide (slim.ts, voxelBuilding/kits/storeHouses.ts), their benches, lamps and wells as things, a relay,
 * a yard, laid out by research.ts. The storage of each age holds the kinds of the ages before. Pure.
 */
import { type Family, familyWith, type SiteKind } from "./researchKinds.ts";

type Kinds = Readonly<Record<string, SiteKind>>;
/** A store: an end of a house, two by two when new; `roof`, who may share it. */
const store = (age: number, roof: string, tall: number): SiteKind => ({ age, w: 2, d: 2, tall, how: "slim", roof, gives: "room" });
const thing = (age: number): SiteKind => ({ age, w: 1, d: 1, tall: age, how: "thing", gives: "thing" });
/** A yard, `side` tiles by `side`. */
const patio = (age: number, side: number): SiteKind => ({ age, w: side, d: side, tall: 1, gives: "seats" });

/** The trading post, its gate and its stall on a way: a block apart, one a quarter, that grows with the age of the storage (age 5: quarters6Kinds.ts). */
const tradePost = (age: number, w: number, d: number, tall: number): SiteKind => ({ age, w, d, tall, gives: "trade" });

const AGE1: Kinds = { reserve: store(1, "cache1", 2), bench: thing(1), well: thing(1) };
const AGE2: Kinds = {
  reserve: store(2, "shed2", 2),
  granary: store(2, "grain2", 3),
  // the covered heaps of the goods of age 1, drawn as the reserve of age 1
  stock: store(1, "cache1", 2),
  // one scene over two tiles by two
  // the provision pit and the wood shed, drawn as in the homes (storeGraph.ts)
  pit: { age: 2, w: 2, d: 2, tall: 1, gives: "room" },
  shed2: { age: 2, w: 2, d: 2, tall: 1, gives: "room" },
  // the porters' relay of age 2: a house two wide (voxelBuilding/kits/carriers.ts)
  relay: { age: 2, w: 2, d: 2, tall: 2, how: "slim", roof: "porch2", gives: "porters" },
  trade: tradePost(2, 3, 2, 3),
  bench: thing(2),
  lamp: thing(2),
  well: thing(2),
};
/** The relay of the later ages: a block of its own, as it was. */
const RELAY_BLOCK: SiteKind = { age: 2, w: 2, d: 2, tall: 2, gives: "porters" };
const AGE3: Kinds = { ...AGE2, relay: RELAY_BLOCK, trade: tradePost(3, 3, 3, 4), timber: store(3, "hall3", 3), strong: store(3, "vault3", 2), barn: store(3, "hall3", 4) };
const AGE4: Kinds = { ...AGE3, trade: tradePost(4, 4, 3, 4), crane4: { age: 4, w: 2, d: 2, tall: 2, gives: "porters" }, market: store(4, "trade4", 4), salt: store(4, "salt4", 3), ware: store(4, "trade4", 5) };

export type StoreAge = 1 | 2 | 3 | 4;
/** The kinds of the storage of each age, its yard with them (two by two at age 1, then three by three). */
export const STORE_KINDS: Readonly<Record<StoreAge, Kinds>> = {
  // two by two: within the reach of the first depot, three by three, the last ones found no room
  1: { ...AGE1, patio1: patio(1, 2) },
  2: { ...AGE2, patio2: patio(2, 3) },
  3: { ...AGE3, patio3: patio(3, 3) },
  4: { ...AGE4, patio4: patio(4, 3) },
};
/** No order asks for them: they name the families (siteFamilies.ts). */
export const STORE_COURT: Readonly<Record<StoreAge, string>> = { 1: "storeyard1", 2: "storeyard2", 3: "storeyard3", 4: "storeyard4" };
// around: many units for their reach, behind the gate alone the last ones found no room
const manners: Family["manners"] = { trees: 0.4, winding: true, everyDoor: true, apart: 1.2, around: true };
const family = (age: StoreAge): Family => ({
  ...familyWith(STORE_KINDS[age], { [age]: STORE_COURT[age] }, manners),
  // the rules of ages 3 and 4 call their yard `FP`
  ...(age > 2 ? { alias: { FP: `patio${age}` } } : {}),
});
export const STORES: Readonly<Record<StoreAge, Family>> = { 1: family(1), 2: family(2), 3: family(3), 4: family(4) };
