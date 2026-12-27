/** The growing works of age 5 (crafts5Kinds.ts), written as the research buildings are (researchGraph.ts). Pure. */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import { OPEN_TRADES } from "./crafts1Graph.ts";
import { CRAFTS5, CRAFTS5_KINDS } from "./crafts5Kinds.ts";
import { OLD_TILES } from "./craftsKinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";
import { SAILS } from "./sails.ts";

const SITES: SiteNames = {
  family: CRAFTS5, kit: "craft", id: "grow_craft", album: 12, ground: 5,
  // the border of the court is walked: what stands there is within its nine middle tiles
  paved: Array.from({ length: 25 }, (_, i) => i).filter((i) => i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19),
  ages: { 5: { name: "Les ateliers de la vapeur", text: "Age 5: brick halls under saw-tooth glass about a turntable, the foundry, the rail mill, the boiler shop and the steam engine against them, the quiet trades and the saw apart, beside the workshops of ages 1 to 4.", does: "hall5" } },
  hues: { work: "#a8422e", boost: "#d9b05a", hall: "#7c93a6", seats: "#8a7fd0", thing: "#8a6a50" },
  old: (kind) => {
    const k = CRAFTS5_KINDS[kind];
    return k?.kit ? OLD_TILES.map((t) => ({ kit: t.sign && k.sign ? k.sign : k.kit!, piece: t.piece, turn: t.turn })) : null;
  },
  borrow: OPEN_TRADES,
  over: Object.fromEntries([0, 1, 2].map((x) => [`Mill4Lone${x}`, [SAILS.kits[0], x] as const])),
};
export const craft5Graph = (): BuildingGraph => siteGraph(SITES, 5);
export const craft5Recipe = (levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, 5, levels);
