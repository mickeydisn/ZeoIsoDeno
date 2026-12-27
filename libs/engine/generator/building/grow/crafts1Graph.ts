/** The growing craft camp of age 1 (crafts1Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import type { Face } from "../types.ts";
import { CRAFTS1, CRAFTS1_KINDS } from "./crafts1Kinds.ts";
import { OLD_TILES } from "./craftsKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

/** A trade of two by two keeps the sides its tiles had: the door (outD) keeps the way to it free (layout.ts). */
export const trade = (l: string): Face[] => [["out", "l", "l", "out"], ["outD", "out", "l", "l"], ["l", "l", "out", "out"], ["l", "out", "out", "l"]].map((f) => f.map((s) => `${l}_${s}`) as Face);
/** The hearth and the flat stones, one picture over two tiles by two (voxelBuilding/kits/age1Court.ts), in every age. */
export const OPEN_TRADES: NonNullable<SiteNames["borrow"]> = {
  hearth1: { kit: "age1court_hearth", faces: trade("hearth1") }, slab1: { kit: "age1court_slab", faces: trade("slab1") },
};
const SITES: SiteNames = {
  family: CRAFTS1, kit: "craft", id: "grow_craft",
  ages: { 1: { name: "Growing Craft Camp", text: "Age 1: the flat stones, the fire and the school, each a small open shop, yards of logs and winding paths.", does: "slab1" } },
  hues: { work: "#b5623c", seats: "#6fae5a", thing: "#8a6a50" },
  old: (kind) => {
    const k = CRAFTS1_KINDS[kind];
    return k?.kit ? OLD_TILES.map((t) => ({ kit: k.kit!, piece: t.piece, turn: t.turn })) : null;
  },
  // pictures already baked: the ground, the plants, the sign and the court of the homes of the age
  borrow: {
    ground1: { kit: "home1_ground" }, plants1: { kit: "home1_plants" },
    core1: { kit: "craft1_base", at: [3], flat: true }, sign: { kit: "craft1_base", at: [0], flat: true },
    // the open-air pieces of the age (voxelBuilding/kits/age1Court.ts)
    patio1: { kit: "age1court_patio" },
    ...OPEN_TRADES,
    workyard1: { kit: "home1_hearth", more: "home1_hearth_b" },
  },
};
export const craft1Graph = (): BuildingGraph => siteGraph(SITES, 1);
export const craft1Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 1, levels);
