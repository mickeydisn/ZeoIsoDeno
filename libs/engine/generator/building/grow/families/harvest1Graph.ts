/** The growing harvest camp of age 1 (harvest1Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../../assemble/types.ts";
import { trade } from "./crafts1Graph.ts";
import { HARVEST1, HARVEST1_TRADES } from "./harvest1Kinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

/** The kit of a trade: `gatherer` is drawn as the lumberjack. */
const kitName = (trade: string) => `harvest1_${trade === "gatherer" ? "lumber" : trade}`;
const SITES: SiteNames = {
  family: HARVEST1, kit: "harvest", id: "grow_harvest",
  ages: { 1: { name: "Harvest Camp", text: "Age 1: a camp the player grows: houses two tiles wide, each trade an end with its open corner, a tree nursery and its groves.", does: "gatherer" } },
  art: { cart4: "cart4", carter3: "haycart", pine_nursery: "pines", saw5: "steamsaw" },
  hues: { work: "#b5623c", seats: "#6fae5a", thing: "#8a6a50" },
  borrow: {
    ...Object.fromEntries(HARVEST1_TRADES.map((t) => [t, { kit: kitName(t) }])),
    // a house two wide like the trades above, of a later age in the rules: drawn as the workshops of its age
    sharp3: { kit: "atelier3_sharp3" }, seed4: { kit: "atelier4_seed4" }, power6: { kit: "atelier6_power6" },
    // drawn as in the homes and the craft camp of the age
    racks: { kit: "home1_racks" }, school1: { kit: "age1court_school", faces: trade("school1") },
    drone7: { kit: "outdoor7_drone" },
    woodlot: { kit: "harvest1_grove", at: [0, 0, 0, 0] },
    ground1: { kit: "home1_ground" }, plants1: { kit: "home1_plants" },
    // the fire of the age (voxelBuilding/kits/age1Court.ts) and its small court
    core1: { kit: "home1_core", at: [0] }, patio1: { kit: "age1court_court" },
    worker: { kit: "harvest_worker", at: [15, 16, 17], flat: true },
    sign: { kit: "harvest_camp", at: [18], flat: true },
    // the round place of the homes of the age, its logs about the fire
    campyard1: { kit: "home1_hearth", more: "home1_hearth_b" },
  },
};
export const harvest1Graph = (): BuildingGraph => siteGraph(SITES, 1);
/** Its graph is the file `grow_harvest` (apps/generator-building-graph/tools/quarters.ts), without the age. */
export const harvest1Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => ({ ...siteRecipe(SITES, 1, levels), graph: "grow_harvest" });
