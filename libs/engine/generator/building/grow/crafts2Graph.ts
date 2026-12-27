/** The growing craft yard of age 2 (crafts2Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import { CRAFTS2, CRAFTS2_KINDS } from "./crafts2Kinds.ts";
import { OLD_TILES } from "./craftsKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";

/** The nine tiles in the middle of a court of five by five. */
export const MIDDLE = [6, 7, 8, 11, 12, 13, 16, 17, 18];
const SITES: SiteNames = {
  family: CRAFTS2, kit: "craft", id: "grow_craft",
  ages: { 2: { name: "Cour des artisans", text: "Age 2: the small workshops of the nine trades about a well, each under its roof with its sign, paved squares and winding paths.", does: "carpenter" } },
  hues: { work: "#b5623c", seats: "#6fae5a", thing: "#8a6a50" },
  old: (kind) => {
    const k = CRAFTS2_KINDS[kind];
    return k?.kit ? OLD_TILES.map((t) => ({ kit: t.sign && k.sign ? k.sign : k.kit!, piece: t.piece, turn: t.turn })) : null;
  },
  // what the craft kits have no sheet of: pictures already baked, the ground and the plants of the village of the age
  borrow: {
    ground1: { kit: "home2_ground" }, ground2: { kit: "home2_ground" }, plants1: { kit: "home2_plants" }, plants2: { kit: "home2_plants" },
    core2: { kit: "craft2_base", at: [3], flat: true }, sign: { kit: "craft2_base", at: [0], flat: true },
    // the yard is a real square: the middle of the research court of the age; the whole court names the family
    patio2: { kit: "research2_garden", at: MIDDLE },
    workyard: { kit: "research2_garden" },
  },
};
export const craft2Graph = (): BuildingGraph => siteGraph(SITES, 2);
export const craft2Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 2, levels);
