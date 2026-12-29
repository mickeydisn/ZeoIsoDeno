/**
 * The four quarters of quarters6Kinds.ts, written as the research buildings are (researchGraph.ts): the works and the
 * homes of age 6, the research and the storage that open at age 5; and those of quarters7Kinds.ts, all those of age 7. Pure.
 */
import type { BuildingGraph, BuildingRecipe } from "../../assemble/types.ts";
import { EARLIER_TRADES } from "./craftsGraph.ts";
import { HOME_HUT_KITS } from "./homesKinds.ts";
import { CRAFTS6, HOMES6, LORE5, STORES5 } from "./quarters6Kinds.ts";
import { CRAFTS7, HOMES7, LORE7, STORES7 } from "./quarters7Kinds.ts";
import { siteGraph, type SiteNames, siteRecipe } from "./researchGraph.ts";
import { SAILS } from "../sails.ts";
import { TRADE_KITS } from "./storeGraph.ts";

/** The border of the court is walked: what stands there is within its nine middle tiles. */
const paved = Array.from({ length: 25 }, (_, i) => i).filter((i) => i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19);
const HUES = { work: "#cf7a42", hall: "#6cc3cc", boost: "#d9b05a", beds: "#ea7253", place: "#4b559e", archive: "#e0b24e", room: "#e2aa3a", porters: "#4b9570", trade: "#d9b03a", study: "#8a7fd0", garden: "#6fae5a", link: "#a59478", seats: "#8a7fd0", thing: "#8a6a50" };

export const QUARTERS: Readonly<Record<string, { age: number; site: SiteNames }>> = {
  grow_craft6: { age: 6, site: {
    family: CRAFTS6, kit: "craft", id: "grow_craft", borrow: EARLIER_TRADES, album: (age) => age > 5 ? 6 : 12, ground: 6, paved, hues: HUES,
    ages: { 6: { name: "La cité électrique", text: "Age 6: halls under shells of ivory enamel ribbed with copper about a railcar on its loop, the makers of locomotives, wagons, dynamos, wire, magnets, bulbs and batteries against them, the mill, the cannery, the crystals and the ink apart.", does: "hall6" } },
    over: Object.fromEntries([0, 1, 2].map((x) => [`Mill4Head${x}`, [SAILS.kits[0], x] as const])),
  } },
  grow_home6: { age: 6, site: {
    family: HOMES6, kit: "home", id: "grow_home", borrow: HOME_HUT_KITS, album: (age) => age > 5 ? 6 : age > 4 ? 12 : 24, paved, hues: HUES,
    ages: { 6: { name: "Les jardins suspendus", text: "Age 6: round houses whose floors are gardens about a lagoon of light, a tower of capsules, a spire of glass, the aerial tram, a winter garden and an open-air screen.", does: "ring6" } },
  } },
  grow_research5: { age: 5, site: {
    family: LORE5, kit: "research", id: "grow_research", album: (age) => age > 4 ? 6 : 24, paved, hues: HUES,
    ages: { 5: { name: "Le quartier des sciences", text: "Ages 5 and 6: study halls under indigo vaults about a great orrery, the calculating engine, the archive of plans and the lighthouse, then the laboratories of ivory and glass, the telegraph, the radio and the planetarium.", does: "study5" } },
  } },
  grow_store5: { age: 5, site: {
    family: STORES5, kit: "store", id: "grow_store", album: 6, ground: 5, paved, hues: HUES, art: { bay6: "rack" },
    borrow: {
      ...Object.fromEntries(["rack6", "cold6", "silo6"].map((kind) => [kind, { kit: `storehouse6_${kind}` }])),
      trade: { kit: TRADE_KITS[5] },
      // the machines of the works
      crane5: { kit: "craft5_crane" }, silos6: { kit: "craft6_silos", album: 6 }, cool6: { kit: "craft6_cool", album: 6 }, signal6: { kit: "craft6_signal" },
    },
    ages: { 5: { name: "Les grands entrepôts", text: "Ages 5 and 6: goods halls with their quays about a revolving crane, the sorting hall, the cellar and the iron store, then the racks that serve themselves, the cold store, the vault, the silos and the freight platform.", does: "dock5" } },
  } },
  grow_craft7: { age: 7, site: {
    family: CRAFTS7, kit: "craft", id: "grow_craft", album: 6, ground: 7, paved, hues: HUES,
    ages: { 7: { name: "Les usines du ciel", text: "Age 7: bright steel halls under sheds of sun cells, the clean room of the circuits, the alloy furnace and the robot arms on their roofs, engines, hulls, plastics and rations at the ends of the wings, the refinery, the fuel plant and the solar field apart.", does: "hall7" } },
  } },
  grow_home7: { age: 7, site: {
    family: HOMES7, kit: "home", id: "grow_home", album: 6, ground: 7, paved, hues: HUES,
    ages: { 7: { name: "Les jardins du ciel", text: "Age 7: the highest towers of the game, sails of blue glass between blades of steel, nacelles of steel and copper, canopies with their trees, about a great garden and its tree of steel; the hanging garden, the upright garden, the shuttle and the baths join them.", does: "tower" } },
  } },
  grow_store7: { age: 7, site: {
    family: STORES7, kit: "store", id: "grow_store", album: 6, ground: 7, paved, hues: HUES,
    // no order asks for its court
    borrow: { quay7: { kit: "craft7_loop", album: 6 } },
    ages: { 7: { name: "Le port du ciel", text: "Age 7: the hall of the parts and its gate, the tanks under pressure, the hive served by its robots, the base of the robots and the lounge of the pilots on each of them, the airport and its tarmac.", does: "hangar7" } },
  } },
  grow_research7: { age: 7, site: {
    family: LORE7, kit: "research", id: "grow_research", album: 6, ground: 7, paved, hues: HUES,
    ages: { 7: { name: "Le quartier de la fusée", text: "Age 7: the halls of the engineers under indigo vaults, the thinking machine, the library of crystals, the radar, the room of control and the training, about the clock that counts down; the launch pad, and the rocket set on it piece by piece.", does: "study7" } },
  } },
};
export const quarterGraph = (id: string): BuildingGraph => siteGraph(QUARTERS[id].site, QUARTERS[id].age);
export function quarterRecipe(id: string, levels?: (kit: string, tile: string) => number[]): BuildingRecipe {
  const { site, age } = QUARTERS[id], recipe = siteRecipe(site, age, levels), tiles = recipe.tiles ?? {};
  // one ground for every age: the earlier ages take the tiles of this one, whose kits hold fewer tiles than theirs
  if (site.ground === age) for (const name of Object.keys(tiles)) if (/^Ground\d/.test(name)) tiles[name] = structuredClone(tiles[name.replace(/\d/, String(age))]);
  return recipe;
}
