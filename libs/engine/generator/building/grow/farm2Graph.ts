/** The growing farm of age 2 (farm2Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import { FARM2, FARM2_TRADES } from "./farm2Kinds.ts";
import { block } from "./harvest1Graph.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

const SITES: SiteNames = {
  family: FARM2, kit: "farm", id: "grow_farm",
  ages: { 2: { name: "Growing Farm", text: "Age 2: a farm the player grows: small houses of the trades, wheat fields with the sower's house, flower gardens along the ways.", does: "reaper" } },
  hues: { work: "#b5623c", seats: "#6fae5a", thing: "#8a6a50" },
  borrow: {
    ...Object.fromEntries(FARM2_TRADES.map((t) => [t, { kit: `farm2_${t}`, faces: block(t) }])),
    sower: { kit: "farm2_sower", faces: block("sower") },
    field: { kit: "farm2_field", at: [0, 0, 0, 0] },
    // the two cells of the long garden, three looks; the small one is the first of the kit
    garden: { kit: "farm2_garden", at: [1, 2, 1, 2, 1, 2] },
    posy: { kit: "farm2_garden", at: [0, 0, 0] },
    ground1: { kit: "home2_ground" }, ground2: { kit: "home2_ground" }, plants1: { kit: "home2_plants" }, plants2: { kit: "home2_plants" },
    // a small well, and a small board at the way in
    core2: { kit: "home2_core", at: [0] }, sign: { kit: "home2_sign", at: [0] },
    patio2: { kit: "age1court_court" },
    worker: { kit: "farm2_worker", at: [15, 16, 17], flat: true },
    // the green of the homes of the age, its sweep well and its flowers
    farmyard2: { kit: "home2_well", more: "home2_well_b" },
  },
};
export const farm2Graph = (): BuildingGraph => siteGraph(SITES, 2);
export const farm2Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 2, levels);
