/** The growing manufacture of age 3 (crafts3Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../../assemble/types.ts";
import { MIDDLE } from "./crafts2Graph.ts";
import { CRAFTS3, CRAFTS3_KINDS } from "./crafts3Kinds.ts";
import { ateliers } from "./craftsKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

const SITES: SiteNames = {
  family: CRAFTS3, kit: "craft", id: "grow_craft",
  ages: { 3: { name: "La manufacture", text: "Age 3: the workshops of the five trades about a gate tower, houses two tiles wide with a trade at each end, paved squares and winding paths.", does: "framer" } },
  hues: { work: "#b5623c", seats: "#6fae5a", thing: "#8a6a50" },
  // pictures already baked: the ground, the plants and the sign of the village of the age, the gate tower of the workshops
  borrow: {
    ...ateliers(CRAFTS3_KINDS),
    ground1: { kit: "home3_ground" }, ground2: { kit: "home3_ground" }, ground3: { kit: "home3_ground" },
    plants1: { kit: "home3_plants" }, plants2: { kit: "home3_plants" }, plants3: { kit: "home3_plants" },
    core3: { kit: "craft3_base", at: [0], flat: true }, sign: { kit: "home3_sign" },
    patio3: { kit: "research3_garth", at: MIDDLE },
    workyard3: { kit: "research3_garth" },
  },
};
export const craft3Graph = (): BuildingGraph => siteGraph(SITES, 3);
export const craft3Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 3, levels);
