/**
 * The colours of the buildings of ages 6 to 9 and what they are made of: red brick,
 * cast iron and copper for the machine ages, then the white panels, orange accents
 * and teal glass of the modern house kits.
 */
import type { Material } from "../../model/materials.ts";

/**
 * The worked matter of the buildings (the look of a heavy industrial game): dull iron,
 * rust, soot, tarred timber, smoky brick, dusty stone, and faded paint as the one accent.
 * Spread into every building palette; the test keeps them dull and mid-dark.
 */
export const FORGED_PALETTE: Record<string, string> = {
  wPlate: "#8a837a", wPlateB: "#726c65", wPlateHi: "#aca496", wIron: "#5d5955", wIronHi: "#918b81", wSoot: "#35302b", wPit: "#211d1a",
  wRust: "#8f5c3c", wRustB: "#754a34", wBrass: "#9c8450", wBrassHi: "#bba46e", wCopper: "#94684c",
  wTimber: "#86633f", wTimberB: "#6d5034", wTimberHi: "#ad8d69", wTar: "#54412f", wEnd: "#c0a076", wSawn: "#b0916a", wRope: "#a4926d", wHide: "#9f876c", wLeather: "#6e4a32",
  wShingle: "#75604a", wShingleB: "#6b5743", wShingleHi: "#806a52", wSlate: "#646764", wSlateB: "#535653", wSlateHi: "#7e817c",
  wStone: "#8a8274", wStoneB: "#6d665a", wStoneHi: "#a89e8a", wBrick: "#96604e", wBrickB: "#7d4f41", wBrickHi: "#ae7f6a",
  wSlab: "#b2a78f", wSlabB: "#a3987f", wSlabHi: "#c5bba3", wOil: "#453d32", wDust: "#a89370",
  wRock: "#a1998a", wRockB: "#87806f", wRockHi: "#bbb29e", wRustHi: "#a87452",
  // painted accents and the matter of ages 8 and 9: sheet, insulators, concrete, glass
  wBlue: "#587490", wTeal: "#628c80", wGreen: "#66845a", wPaint: "#bd7f48", wIns: "#c6c2b2", wConc: "#a8a498", wConcB: "#8f8c82", wConcHi: "#bfbbae", wPane: "#6c878c",
  wOchre: "#ad8a46", wRed: "#96503f", wSage: "#788668", wGlass: "#4a5452", wWater: "#47585a",
  wGlow: "#ff6f1c", wGlowHi: "#ffab3d", wLamp: "#ffc773",
};

const made = (material: Material, roles: string): Record<string, Material> => Object.fromEntries(roles.split(" ").map((r) => [r, material]));

export const FORGED_MATERIALS: Record<string, Material> = {
  ...made("concrete", "wConc wConcB wConcHi wSlab wSlabB wSlabHi wDust"),
  ...made("plain", "wPane wIns wRock wRockB wRockHi wRustHi"), ...made("metal", "wBlue wTeal wGreen wPaint wPlate wPlateB wPlateHi wIron wIronHi wBrass wBrassHi wCopper wOchre wRed wSage"),
  ...made("plain", "wLeather wSoot wPit wRust wRustB wOil wHide wGlass wWater wStone wStoneB wStoneHi"), ...made("wood", "wTimber wTimberB wTimberHi wTar wEnd wSawn"), ...made("twine", "wRope"),
  ...made("wood", "wShingle wShingleB wShingleHi"), ...made("slate", "wSlate wSlateB wSlateHi"), 
  ...made("brickwork", "wBrick wBrickB wBrickHi"), ...made("lit", "wGlow wGlowHi wLamp"),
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
  ember: "#ff7a1c", fire: "#ff8a2a", flame: "#ffd76a", molten: "#ffa62b", smoke: "#9a948c", smokeB: "#b0aaa0", water: "#3d6778", ice: "#b9cbce",
  wall: "#b4ae9f", wallB: "#9c978b", base: "#6a6660", band: "#9d7440", trim: "#aaa79e", roof: "#878c8a", roofGreen: "#6b7662", roofRed: "#8a5d4e", panel: "#22365c", panelB: "#2f4a74",
  glass: "#46585a", glassB: "#607274", bulb: "#fff0a8", lamp: "#ffc766", blink: "#ff4636", ink: "#232a52", crystal: "#a68ae6", crystalB: "#7fd0e6",
  board: "#3a7a50", dust: "#9a9094", dustB: "#7f737a", dustRed: "#9a6658", coral: "#a97062", coralPale: "#b99383", shell: "#c9c0aa", shore: "#cfbd96", rope: "#c9ad7c", gold: "#a98d52", oil: "#1f1a15", grass: "#6f8f45", leaf: "#557a34",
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
