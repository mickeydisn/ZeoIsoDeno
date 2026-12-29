/** The homes about a court (homesKinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../../assemble/types.ts";
import { HOME_HUT_KITS, HOMES } from "./homesKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

export const HOME_AGES = [1, 2, 3, 4] as const;
const SITES: SiteNames = {
  family: HOMES, kit: "home", id: "grow_home", borrow: HOME_HUT_KITS,
  ages: {
    1: { name: "Le hameau de huttes", text: "Age 1: huts two tiles wide, thatch, mammoth hide, earth and bark, about a shared hearth, a drying rack, a store pit, a small patch.", does: "hut" },
    2: { name: "Le village de rondins", text: "Age 2: log cabins and two-storey lodges joined in L and T, a great hall under cedar shingles, a green with its sweep well, gardens and an orchard.", does: "cabin2" },
    3: { name: "Le quartier à colombages", text: "Age 3: half-timbered wings joined about a court with its well, a passage under a house, a turret, orchards.", does: "house3" },
    4: { name: "La cité de pierre", text: "Age 4: townhouses of stone and brick about a square with its fountain, stepped gables, a passage, roof terraces.", does: "town4" },
  },
  hues: { beds: "#d98a4a", garden: "#6fae5a", seats: "#8a7fd0", thing: "#8a6a50" },
};
export const homeGraph = (age: number): BuildingGraph => siteGraph(SITES, age);
export const homeRecipe = (age: number, levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, age, levels);
