/**
 * The four quarters of quarters6Kinds.ts, written as the research buildings are (researchGraph.ts): the works and the
 * homes of age 6, the research and the storage that open at age 5. Pure.
 */
import type { BuildingGraph, BuildingRecipe } from "../assemble/types.ts";
import { OPEN_TRADES } from "./crafts1Graph.ts";
import { CRAFTS5_KINDS } from "./crafts5Kinds.ts";
import { OLD_TILES } from "./craftsKinds.ts";
import { CRAFTS6, HOMES6, LORE5, STORES5 } from "./quarters6Kinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";
import { SAILS } from "./sails.ts";

/** The border of the court is walked: what stands there is within its nine middle tiles. */
const paved = Array.from({ length: 25 }, (_, i) => i).filter((i) => i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19);
const HUES = { work: "#cf7a42", hall: "#6cc3cc", boost: "#d9b05a", beds: "#ea7253", place: "#4b559e", archive: "#e0b24e", room: "#e2aa3a", porters: "#4b9570", study: "#8a7fd0", garden: "#6fae5a", link: "#a59478", seats: "#8a7fd0", thing: "#8a6a50" };

export const QUARTERS: Readonly<Record<string, { age: number; site: SiteNames }>> = {
  grow_craft6: { age: 6, site: {
    family: CRAFTS6, kit: "craft", id: "grow_craft", borrow: OPEN_TRADES, album: (age) => age > 5 ? 6 : 12, ground: 6, paved, hues: HUES,
    ages: { 6: { name: "La cité électrique", text: "Age 6: halls under shells of ivory enamel ribbed with copper about a railcar on its loop, the makers of locomotives, wagons, dynamos, wire, magnets, bulbs and batteries against them, the mill, the cannery, the crystals and the ink apart.", does: "hall6" } },
    old: (kind) => { const k = CRAFTS5_KINDS[kind]; return k?.kit ? OLD_TILES.map((t) => ({ kit: t.sign && k.sign ? k.sign : k.kit!, piece: t.piece, turn: t.turn })) : null; },
    over: Object.fromEntries([0, 1, 2].map((x) => [`Mill4Lone${x}`, [SAILS.kits[0], x] as const])),
  } },
  grow_home6: { age: 6, site: {
    family: HOMES6, kit: "home", id: "grow_home", album: (age) => age > 5 ? 6 : age > 4 ? 12 : 24, paved, hues: HUES,
    ages: { 6: { name: "Les jardins suspendus", text: "Age 6: round houses whose floors are gardens about a lagoon of light, a tower of capsules, a spire of glass, the aerial tram, a winter garden and an open-air screen.", does: "ring6" } },
  } },
  grow_research5: { age: 5, site: {
    family: LORE5, kit: "research", id: "grow_research", album: (age) => age > 4 ? 6 : 24, paved, hues: HUES,
    ages: { 5: { name: "Le quartier des sciences", text: "Ages 5 and 6: study halls under indigo vaults about a great orrery, the calculating engine, the archive of plans and the lighthouse, then the laboratories of ivory and glass, the telegraph, the radio and the planetarium.", does: "study5" } },
  } },
  grow_store5: { age: 5, site: {
    family: STORES5, kit: "store", id: "grow_store", album: 6, ground: 5, paved, hues: HUES,
    ages: { 5: { name: "Les grands entrepôts", text: "Ages 5 and 6: goods halls with their quays about a revolving crane, the sorting hall, the cellar and the iron store, then the racks that serve themselves, the cold store, the vault, the silos and the freight platform.", does: "dock5" } },
  } },
};
export const quarterGraph = (id: string): BuildingGraph => siteGraph(QUARTERS[id].site, QUARTERS[id].age);
export function quarterRecipe(id: string, levels?: (kit: string, tile: string) => number[]): BuildingRecipe {
  const { site, age } = QUARTERS[id], recipe = siteRecipe(site, age, levels), tiles = recipe.tiles ?? {};
  // one ground for every age: the earlier ages take the tiles of this one, whose kits hold fewer tiles than theirs
  if (site.ground === age) for (const name of Object.keys(tiles)) if (/^Ground\d/.test(name)) tiles[name] = structuredClone(tiles[name.replace(/\d/, String(age))]);
  return recipe;
}
