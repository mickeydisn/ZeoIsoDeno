/**
 * The growing home of age 5 (homes5Kinds.ts), written as the research buildings are (researchGraph.ts). Its own kits hold
 * twelve tiles, its houses are tall; those of the ages before hold twenty-four. Pure.
 */
import type { BuildingGraph, BuildingRecipe } from "../../assemble/types.ts";
import { HOMES5 } from "./homes5Kinds.ts";
import { HOME_HUT_KITS } from "./homesKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

const SITES: SiteNames = {
  family: HOMES5, kit: "home", id: "grow_home", borrow: HOME_HUT_KITS, album: (age) => age === 5 ? 12 : 24,
  // the border of the court is walked: what stands there is within its nine middle tiles
  paved: Array.from({ length: 25 }, (_, i) => i).filter((i) => i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19),
  ages: { 5: { name: "Le quartier de fer et de brique", text: "Age 5: brick and stone blocks about courtyards, glazed passages, corner domes, lofts under saw-tooth glass, a square with its great fountain, a café, a kiosk and a carriage.", does: "block5" } },
  hues: { beds: "#d98a4a", garden: "#6fae5a", seats: "#8a7fd0", thing: "#8a6a50" },
};
export const home5Graph = (): BuildingGraph => siteGraph(SITES, 5);
export const home5Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 5, levels);
