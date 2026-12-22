/**
 * The colours of the buildings of ages 6 to 9 and what they are made of: red brick,
 * cast iron and copper for the machine ages, then the white panels, orange accents
 * and teal glass of the modern house kits.
 */
import type { Material } from "../materials.ts";

/**
 * The worked matter of the buildings (the look of a heavy industrial game): dull iron,
 * rust, soot, tarred timber, smoky brick, dusty stone, and faded paint as the one accent.
 * Spread into every building palette; the test keeps them dull and mid-dark.
 */
export const FORGED_PALETTE: Record<string, string> = {
  wPlate: "#6d6862", wPlateB: "#57534f", wPlateHi: "#968f84", wIron: "#474543", wIronHi: "#77736d", wSoot: "#2b2825", wPit: "#1d1a18",
  wRust: "#7e5238", wRustB: "#623e2c", wBrass: "#8a7447", wBrassHi: "#a89263", wCopper: "#7f5a45",
  wTimber: "#6e5238", wTimberB: "#57402c", wTimberHi: "#94775a", wTar: "#3d3128", wEnd: "#a98d66", wSawn: "#9c815c", wRope: "#8f7d5c", wHide: "#8d7760",
  wShingle: "#685a4c", wShingleB: "#54483d", wShingleHi: "#85745f", wSlate: "#595d60", wSlateB: "#484c50", wSlateHi: "#767a7b",
  wStone: "#8b857a", wStoneB: "#736e65", wStoneHi: "#a59e90", wBrick: "#7d5446", wBrickB: "#66443a", wBrickHi: "#96705f",
  wSlab: "#827d73", wSlabB: "#6c675f", wSlabHi: "#9d978b", wOil: "#35302a", wDust: "#7c6f5c",
  wOchre: "#9a7a3f", wRed: "#83463a", wSage: "#66735a", wGlass: "#4a5452", wWater: "#3f4c4e",
  wGlow: "#ff9a3c", wGlowHi: "#ffd58a", wLamp: "#ffc773",
};

const made = (material: Material, roles: string): Record<string, Material> => Object.fromEntries(roles.split(" ").map((r) => [r, material]));

export const FORGED_MATERIALS: Record<string, Material> = {
  ...made("metal", "wPlate wPlateB wPlateHi wIron wIronHi wBrass wBrassHi wCopper wOchre wRed wSage"),
  ...made("plain", "wSoot wPit wRust wRustB wOil wHide wGlass wWater"), ...made("wood", "wTimber wTimberB wTimberHi wTar wEnd wSawn"), ...made("twine", "wRope"),
  ...made("wood", "wShingle wShingleB wShingleHi"), ...made("slate", "wSlate wSlateB wSlateHi"), ...made("rock", "wStone wStoneB wStoneHi"),
  ...made("brickwork", "wBrick wBrickB wBrickHi"), ...made("concrete", "wSlab wSlabB wSlabHi"), ...made("soil", "wDust"), ...made("lit", "wGlow wGlowHi wLamp"),
};

export const WORKS_PALETTE: Record<string, string> = {
  ...FORGED_PALETTE,
  earth: "#a68a5f", earthDark: "#7d6444", paving: "#a39a89", pavingB: "#8d8576", ballast: "#8f816c", gravel: "#a0917a",
  concrete: "#b3afa4", concreteB: "#a29f96", asphalt: "#55555a",
  brick: "#8a5a4a", brickB: "#75493d", brickPale: "#9d7a68", stone: "#a5a297", stoneDark: "#726d63", cut: "#a69e8c", cutB: "#948c7a",
  slate: "#59636f", slateB: "#46505c", frame: "#b9b09c", dark: "#221c17", door: "#6b4528",
  iron: "#41454a", ironB: "#303337", steel: "#858d92", steelB: "#6c7478", rivet: "#b4b9ba", copper: "#8c5a3c", copperB: "#72482f", brass: "#a08650",
  coal: "#2a2826", coalHi: "#46433f", wood: "#95683d", plank: "#a9804e", plankPale: "#a98d64", log: "#7a5636", logCut: "#b7976a", tar: "#34281e",
  red: "#8a4236", green: "#5e6e50", blue: "#546b7c", blueDark: "#3f5060", yellow: "#a98c4a", cream: "#c4bba4", paper: "#c9c3b2",
  ember: "#ff7a1c", fire: "#ff8a2a", flame: "#ffd76a", molten: "#ffa62b", smoke: "#9a948c", smokeB: "#b0aaa0", water: "#3d6778", ice: "#cde4e8",
  wall: "#b4ae9f", wallB: "#9c978b", base: "#6a6660", band: "#9d7440", trim: "#aaa79e", roof: "#878c8a", roofGreen: "#6b7662", roofRed: "#8a5d4e", panel: "#22365c", panelB: "#2f4a74",
  glass: "#46585a", glassB: "#607274", bulb: "#fff0a8", lamp: "#ffc766", blink: "#ff4636", ink: "#232a52", crystal: "#a68ae6", crystalB: "#7fd0e6",
  board: "#3a7a50", dust: "#9a9094", dustB: "#7f737a", dustRed: "#9a6658", coral: "#a97062", coralPale: "#b99383", shell: "#ddd3bd", shore: "#cfbd96", rope: "#c9ad7c", gold: "#a98d52", oil: "#1f1a15", grass: "#6f8f45", leaf: "#557a34",
};

/** What each role is made of, for the 3D shaders (the rest keeps the bricks of "none"). */
const of = (material: Material, roles: string): Record<string, Material> => Object.fromEntries(roles.split(" ").map((r) => [r, material]));

export const WORKS_MATERIALS: Record<string, Material> = {
  ...FORGED_MATERIALS,
  ...of("brickwork", "brick brickB brickPale"), ...of("masonry", "cut cutB"), ...of("rock", "stone stoneDark coal coalHi"),
  ...of("slate", "slate slateB"), ...of("zinc", "roof roofGreen roofRed wall wallB"), ...of("metal", "iron ironB steel steelB rivet copper copperB red green blue blueDark yellow band base"),
  ...of("concrete", "concrete concreteB"), ...of("asphalt", "asphalt"), ...of("paving", "paving pavingB"), ...of("ballast", "ballast gravel"),
  ...of("soil", "earth earthDark dust dustB shore"), ...of("rock", "dustRed shell"), ...of("plain", "coral coralPale rope"), ...of("wood", "wood plank plankPale logCut door"), ...of("bark", "log"), ...of("fire", "fire flame"),
  ...of("lit", "bulb lamp blink"), ...of("leaf", "leaf grass"),
  ...of("plain", "glass glassB panel panelB frame dark brass cream paper tar trim ember molten smoke smokeB water ice ink crystal crystalB board gold oil"),
};
