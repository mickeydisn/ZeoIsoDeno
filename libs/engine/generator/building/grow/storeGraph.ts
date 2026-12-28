/** The growing storages of ages 1 to 4 (storeKinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import { trade } from "./crafts1Graph.ts";
import { OLD_TILES } from "./craftsKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";
import { type StoreAge, STORES } from "./storeKinds.ts";

/** The kit of the trading post (voxelBuilding/kits/tradePosts.ts) in the storage of each age. */
export const TRADE_KITS: Readonly<Record<2 | 3 | 4 | 5, string>> = { 2: "tradepost2_trade", 3: "tradepost3_trade", 4: "tradepost4_trade", 5: "tradepost5_trade" };

/** The place in a kit of its pieces `single_0` to `single_2`, one thing each. */
const SINGLES = [15, 16, 17];
/** The yard of a storage: the open ground it has always had, its cells (two by two at age 1, then three by three). */
const YARD: Record<StoreAge, number[]> = { 1: [12, 14, 14, 13], 2: [12, 14, 12, 14, 13, 14, 12, 14, 12], 3: [12, 14, 12, 14, 13, 14, 12, 14, 12], 4: [12, 14, 12, 14, 13, 14, 12, 14, 12] };
/** The kits of the yard, the start and the core. */
const BASE: Record<StoreAge, string> = { 1: "store1", 2: "store2", 3: "warehouse3", 4: "warehouse4" };

const flat = (kit: string, at: number[]) => ({ kit, at, flat: true as const });
const things = (age: StoreAge, names: string[]) => Object.fromEntries(names.map((n) => [n, flat(`${BASE[age]}_${n}`, SINGLES)]));
/** The stores two tiles wide: their albums of eight tiles. */
const houses = (age: number, kinds: string[]) => Object.fromEntries(kinds.map((k) => [k, { kit: `storehouse${age}_${k}` }]));
/** The ground and the plants of the homes: those of this age, for every age before too. */
const ground = (age: StoreAge) => Object.fromEntries(Array.from({ length: age }, (_, i) => i + 1).flatMap((a) => ["ground", "plants"].map((p) => [`${p}${a}`, { kit: `home${age}_${p}` }])));
const borrow = (age: StoreAge): NonNullable<SiteNames["borrow"]> => ({
  ...ground(age),
  [`core${age}`]: flat(`${BASE[age]}_base`, age === 4 ? [3, 3] : [3]),
  [`patio${age}`]: flat(`${BASE[age]}_yard`, YARD[age]),
  [`storeyard${age}`]: flat(`${BASE[age]}_yard`, Array(25).fill(12)),
  sign: flat(`${BASE[age]}_base`, [0]),
  ...(age === 1 ? { ...houses(1, ["reserve"]), ...things(1, ["bench", "well"]) } : {
    ...houses(2, ["reserve", "granary"]), stock: { kit: "storehouse1_reserve" }, ...things(age, ["bench", "lamp", "well"]),
  }),
  ...(age > 2 ? houses(3, ["timber", "strong", "barn"]) : {}),
  ...(age > 1 ? { trade: { kit: TRADE_KITS[age as 2 | 3 | 4] } } : {}),
  ...(age > 1 ? { pit: { kit: "home1_pit" }, shed2: { kit: "home2_shed" } } : {}),
  ...(age > 3 ? { crane4: { kit: "craft4_crane" } } : {}),
  ...(age > 3 ? houses(4, ["market", "salt", "ware"]) : {}),
  // the yard and the things of age 4, in stone and copper (voxelBuilding/kits/kits4New.ts)
  ...(age === 4 ? { patio4: { kit: "store4_yard" }, relay: { kit: "store4_relay" }, bench: { kit: "store4_bench" }, lamp: { kit: "store4_lamp" }, well: { kit: "store4_well" } } : {}),
  // the relay of age 2 is one scene over the two tiles by two (voxelBuilding/kits/age1Court.ts)
  ...(age === 2 ? { relay: { kit: "age1court_relay", faces: trade("relay") } } : {}),
});

const NAMES: Record<StoreAge, { name: string; text: string; does: string }> = {
  1: { name: "Growing Depot", text: "Age 1: a depot the player grows: log floors on stilts, straight, in L or in U, yards, benches, a flowered well and winding paths.", does: "reserve" },
  2: { name: "Growing Granaries", text: "Age 2: plank sheds and tall granaries two tiles wide, covered heaps, a carriers’ relay, yards, benches, lamps and a well.", does: "granary" },
  3: { name: "Growing Warehouses", text: "Age 3: timber halls, stone vaults and great barns two tiles wide, beside the stores of ages 1 and 2, with a carriers’ relay, yards, benches, lamps and a well.", does: "timber" },
  4: { name: "Growing Emporium", text: "Age 4: market halls, salt stores and brick warehouses two tiles wide, beside the stores of ages 1 to 3, with a carriers’ relay, yards, benches, lamps and a well.", does: "market" },
};
const hues = { room: "#c9a06a", porters: "#6f9fc9", trade: "#d9b03a", seats: "#d8b97f", thing: "#8a6a50" };
const site = (age: StoreAge): SiteNames => ({
  family: STORES[age], kit: "store", id: "grow_store", ages: { [age]: NAMES[age] }, hues, borrow: borrow(age),
  // the relay of age 3: a block two by two on the paving, one corner signed
  ...(age === 3 ? { old: (kind: string) => kind === "relay" ? OLD_TILES.map((t) => ({ kit: `${BASE[age]}_relay${t.sign ? "_sign" : ""}`, piece: t.piece, turn: t.turn })) : null } : {}),
});
export const storeGraph = (age: StoreAge): BuildingGraph => siteGraph(site(age), age);
export const storeRecipe = (age: StoreAge, levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(site(age), age, levels);
