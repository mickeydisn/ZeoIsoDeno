/** The growing mining camp of age 2 (mine2Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../../assemble/types.ts";
import { MINE2 } from "./mine2Kinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

const SITES: SiteNames = {
  family: MINE2, kit: "mine", id: "grow_mine",
  ages: { 2: { name: "Le camp de mineurs", text: "Age 2: a mining camp the player grows: the mines, the pit head and the miners' shelter.", does: "ironmine" } },
  art: { pump5: "pump5", belt6: "belt6", winch3: "winch", carter3: "orecart", track5: "minetrack" },
  hues: { work: "#b5623c", seats: "#6fae5a", thing: "#8a6a50" },
  borrow: {
    oilwell: { kit: "outdoor7_oilwell" }, drill7: { kit: "outdoor7_drill" }, smith4: { kit: "atelier4_smith4" }, crusher6: { kit: "atelier6_crusher6" },
    ground1: { kit: "home2_ground" }, ground2: { kit: "home2_ground" }, plants1: { kit: "home2_plants" }, plants2: { kit: "home2_plants" },
    core2: { kit: "home2_core", at: [0] }, sign: { kit: "home2_sign", at: [0] },
    pitcourt2: { kit: "home2_well", more: "home2_well_b" },
  },
};
export const mine2Graph = (): BuildingGraph => siteGraph(SITES, 2);
export const mine2Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 2, levels);
