/** The growing works of age 4 (craftsKinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import { OPEN_TRADES } from "./crafts1Graph.ts";
import { CRAFT_KINDS, CRAFTS, OLD_TILES } from "./craftsKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";
import { SAILS } from "./sails.ts";

const SITES: SiteNames = {
  family: CRAFTS, kit: "craft", id: "grow_craft", album: 12, ground: 4,
  // all but the tower, its basin, the lindens and the benches
  paved: Array.from({ length: 25 }, (_, i) => i).filter((i) => i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19),
  ages: { 4: { name: "Les ateliers de la cité", text: "Age 4: glazed halls about a court with its clock tower, the paper mill, the bindery, the glass cone, the steelworks and a windmill, beside the workshops of ages 1 to 3.", does: "hall4" } },
  hues: { work: "#b5623c", boost: "#d9d0b8", hall: "#5fb09a", seats: "#8a7fd0", thing: "#8a6a50" },
  old: (kind) => {
    const k = CRAFT_KINDS[kind];
    return k?.kit ? OLD_TILES.map((t) => ({ kit: t.sign && k.sign ? k.sign : k.kit!, piece: t.piece, turn: t.turn })) : null;
  },
  borrow: OPEN_TRADES,
  over: Object.fromEntries([0, 1, 2].map((x) => [`Mill4Lone${x}`, [SAILS.kits[0], x] as const])),
};
export const craftGraph = (): BuildingGraph => siteGraph(SITES, 4);
export const craftRecipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 4, levels);
