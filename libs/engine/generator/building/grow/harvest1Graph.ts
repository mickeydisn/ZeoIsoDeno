/** The growing harvest camp of age 1 (harvest1Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import type { Face } from "../types.ts";
import { HARVEST1, HARVEST1_TRADES } from "./harvest1Kinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

/** The cells of a block (voxelBuilding/kits/blockCells.ts): the door (outD) keeps the way to it free. */
export const block = (l: string): Face[] => [["out", "l", "l", "out"], ["outD", "out", "l", "l"], ["l", "l", "out", "out"], ["l", "out", "out", "l"]].map((f) => f.map((s) => `${l}_${s}`) as Face);
/** The kit of a trade: `gatherer` is drawn as the lumberjack. */
const kitName = (trade: string) => `harvest1_${trade === "gatherer" ? "lumber" : trade}`;
const SITES: SiteNames = {
  family: HARVEST1, kit: "harvest", id: "grow_harvest",
  ages: { 1: { name: "Harvest Camp", text: "Age 1: a camp the player grows: small houses of the trades, each with its open corner, a tree nursery and its groves.", does: "gatherer" } },
  hues: { work: "#b5623c", seats: "#6fae5a", thing: "#8a6a50" },
  borrow: {
    ...Object.fromEntries(HARVEST1_TRADES.map((t) => [t, { kit: kitName(t), faces: block(t) }])),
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
export const harvest1Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 1, levels);
