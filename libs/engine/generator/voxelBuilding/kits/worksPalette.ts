/**
 * The colours of the buildings of ages 6 to 9 and what they are made of: red brick,
 * cast iron and copper for the machine ages, then the white panels, orange accents
 * and teal glass of the modern house kits.
 */
import type { Material } from "../materials.ts";

export const WORKS_PALETTE: Record<string, string> = {
  earth: "#a68a5f", earthDark: "#7d6444", paving: "#a39a89", pavingB: "#8d8576", ballast: "#8f816c", gravel: "#a0917a",
  concrete: "#b3afa4", concreteB: "#a29f96", asphalt: "#55555a",
  brick: "#b05a40", brickB: "#984a35", brickPale: "#c98a6c", stone: "#a5a297", stoneDark: "#726d63", cut: "#bcb29c", cutB: "#a59c88",
  slate: "#59636f", slateB: "#46505c", frame: "#ebe0c4", dark: "#221c17", door: "#6b4528",
  iron: "#41454a", ironB: "#303337", steel: "#858d92", steelB: "#6c7478", rivet: "#b4b9ba", copper: "#ab5722", copperB: "#8a441c", brass: "#d9a844",
  coal: "#2a2826", coalHi: "#46433f", wood: "#95683d", plank: "#a9804e", plankPale: "#c9a36c", log: "#7a5636", logCut: "#e6c48a", tar: "#34281e",
  red: "#a93422", green: "#547c4a", blue: "#3d6c96", blueDark: "#2c4c6c", yellow: "#dfae38", cream: "#efe4c8", paper: "#f1ebd8",
  ember: "#ff7a1c", fire: "#ff8a2a", flame: "#ffd76a", molten: "#ffa62b", smoke: "#9a948c", smokeB: "#b0aaa0", water: "#3d6778", ice: "#cde4e8",
  wall: "#d3ccbb", wallB: "#b7b2a5", base: "#6a6660", band: "#dd8c2c", trim: "#aaa79e", roof: "#878c8a", roofGreen: "#6e8a66", roofRed: "#a35a45", panel: "#22365c", panelB: "#2f4a74",
  glass: "#2f6f6c", glassB: "#478c84", bulb: "#fff0a8", lamp: "#ffc766", blink: "#ff4636", ink: "#232a52", crystal: "#a68ae6", crystalB: "#7fd0e6",
  board: "#3a7a50", dust: "#9a9094", dustB: "#7f737a", dustRed: "#9a6658", coral: "#d9705a", coralPale: "#eaa58c", shell: "#ddd3bd", shore: "#cfbd96", rope: "#c9ad7c", gold: "#e8b948", oil: "#1f1a15", grass: "#6f8f45", leaf: "#557a34",
};

/** What each role is made of, for the 3D shaders (the rest keeps the bricks of "none"). */
const of = (material: Material, roles: string): Record<string, Material> => Object.fromEntries(roles.split(" ").map((r) => [r, material]));

export const WORKS_MATERIALS: Record<string, Material> = {
  ...of("brickwork", "brick brickB brickPale"), ...of("masonry", "cut cutB"), ...of("rock", "stone stoneDark coal coalHi"),
  ...of("slate", "slate slateB"), ...of("zinc", "roof roofGreen roofRed wall wallB"), ...of("metal", "iron ironB steel steelB rivet copper copperB red green blue blueDark yellow band base"),
  ...of("concrete", "concrete concreteB"), ...of("asphalt", "asphalt"), ...of("paving", "paving pavingB"), ...of("ballast", "ballast gravel"),
  ...of("soil", "earth earthDark dust dustB shore"), ...of("rock", "dustRed shell"), ...of("plain", "coral coralPale rope"), ...of("wood", "wood plank plankPale logCut door"), ...of("bark", "log"), ...of("fire", "fire flame"),
  ...of("lit", "bulb lamp blink"), ...of("leaf", "leaf grass"),
  ...of("plain", "glass glassB panel panelB frame dark brass cream paper tar trim ember molten smoke smokeB water ice ink crystal crystalB board gold oil"),
};
