/** The growing storages of ages 1 and 2 (stores12Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import { trade } from "./crafts1Graph.ts";
import { OLD_TILES } from "./craftsKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";
import { type StoreBlock, STORES1, STORES1_KINDS, STORES2, STORES2_KINDS } from "./stores12Kinds.ts";

/** The place in a kit of its pieces `single_0` to `single_2`, one thing each. */
const SINGLES = [15, 16, 17];
/** The yard of a storage: the open ground it has always had, its cells by age (two by two, then three by three). */
const YARD: Record<number, number[]> = { 1: [12, 14, 14, 13], 2: [12, 14, 12, 14, 13, 14, 12, 14, 12] };

const old = (kinds: Readonly<Record<string, StoreBlock>>) => (kind: string) => {
  const k = kinds[kind];
  return k?.kit ? OLD_TILES.map((t) => ({ kit: t.sign ? k.sign! : k.kit!, piece: t.piece, turn: t.turn })) : null;
};
const hues = { room: "#c9a06a", porters: "#6f9fc9", seats: "#d8b97f", thing: "#8a6a50" };
/** The yard, the start and the core of a storage, from its own kits. */
const own = (age: number): NonNullable<SiteNames["borrow"]> => ({
  [`ground${age}`]: { kit: `home${age}_ground` }, [`plants${age}`]: { kit: `home${age}_plants` },
  [`core${age}`]: { kit: `store${age}_base`, at: [3], flat: true },
  [`patio${age}`]: { kit: `store${age}_yard`, at: YARD[age], flat: true },
  [`storeyard${age}`]: { kit: `store${age}_yard`, at: Array(25).fill(12), flat: true },
  sign: { kit: `store${age}_base`, at: [0], flat: true },
});
const thing = (kit: string, at = SINGLES) => ({ kit, at, flat: true as const });

const SITES: Record<1 | 2, SiteNames> = {
  1: {
    family: STORES1, kit: "store", id: "grow_store",
    ages: { 1: { name: "Growing Depot", text: "Age 1: a depot the player grows: stilt huts and heaps, each under its sign, yards, benches, a flowered well and winding paths.", does: "reserve" } },
    hues, old: old(STORES1_KINDS),
    borrow: { ...own(1), patio1: { kit: "age1court_court" }, bench: thing("store1_bench"), well: thing("store1_well") },
  },
  2: {
    family: STORES2, kit: "store", id: "grow_store",
    ages: { 2: { name: "Growing Granaries", text: "Age 2: reserves and granaries, some of them tall, covered heaps, a carriers’ relay, yards, benches, lamps and a well.", does: "granary" } },
    hues, old: old(STORES2_KINDS),
    borrow: {
      // the ground and the plants of age 1 too: every age before is in the graph
      ground1: { kit: "home2_ground" }, plants1: { kit: "home2_plants" }, ...own(2),
      // one scene over the two tiles by two (voxelBuilding/kits/age1Court.ts)
      relay: { kit: "age1court_relay", faces: trade("relay") },
      // the roof on posts, whatever the look
      stock: thing("store1_reserve", [15, 15, 15]), bench: thing("store2_bench"), lamp: thing("store2_lamp"), well: thing("store2_well"),
    },
  },
};
export const store12Graph = (age: 1 | 2): BuildingGraph => siteGraph(SITES[age], age);
export const store12Recipe = (age: 1 | 2, levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES[age], age, levels);
