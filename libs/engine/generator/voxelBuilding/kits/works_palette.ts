/**
 * The colours of the buildings of ages 6 to 9 and what they are made of: red brick,
 * cast iron and copper for the machine ages, then the white panels, orange accents
 * and teal glass of the modern house kits.
 */
import type { Material } from "../materials.ts";

export const WORKS_PALETTE: Record<string, string> = {
  earth: "#7a6040", paving: "#8e8a80", pavingB: "#7d7a72", gravel: "#9a9184", concrete: "#b9bcbf", concreteB: "#a5a9ae", asphalt: "#4a4d55",
  brick: "#a8533d", brickB: "#934834", brickPale: "#c4856a", stone: "#9a9b95", stoneDark: "#6b6c68", cut: "#b3ad9c", cutB: "#9e998a",
  slate: "#4d5662", slateB: "#414955", frame: "#e8e0cc", dark: "#1a1714", door: "#5c3d22",
  iron: "#4c5258", ironB: "#3a3f45", steel: "#9aa4ae", steelB: "#7f8993", rivet: "#c3cbd3", copper: "#c56f3c", copperB: "#a85a2e", brass: "#d6a545",
  coal: "#222226", coalHi: "#3b3b42", wood: "#95683d", plank: "#a37a4a", plankPale: "#c29c68", log: "#7a5636", logCut: "#e6c48a", tar: "#241c16",
  red: "#c8412f", green: "#4f8a52", blue: "#2f6fb0", blueDark: "#1f4a7a", yellow: "#e9b92f", cream: "#efe6cf", paper: "#f3efe2",
  ember: "#ff7a1c", fire: "#ff8a2a", flame: "#ffd76a", molten: "#ffa62b", smoke: "#8d8a86", smokeB: "#a3a09b", water: "#4f7f93", ice: "#cdeaf4",
  wall: "#dfe4e9", wallB: "#cdd4de", base: "#555c68", band: "#e99a22", trim: "#a3acb9", roof: "#c2cad5", panel: "#2a3f6e", panelB: "#35528a",
  glass: "#2f9e98", glassB: "#4fb8b0", bulb: "#fff0a8", lamp: "#ffc766", blink: "#ff4636", ink: "#1b2350", crystal: "#a68ae6", crystalB: "#7fd0e6",
  board: "#2f7d4f", gold: "#f0c04a", oil: "#15130f", grass: "#6e8b47", leaf: "#4f7a3a",
};

/** Roles that are not plain, for the 3D shaders. */
export const WORKS_MATERIALS: Record<string, Material> = {
  brick: "masonry", brickB: "masonry", brickPale: "masonry", cut: "masonry", cutB: "masonry", stone: "rock", stoneDark: "rock",
  slate: "tiles", slateB: "tiles", coal: "rock", coalHi: "rock", wood: "wood", plank: "wood", plankPale: "wood", log: "bark", logCut: "wood",
  door: "wood", fire: "fire", flame: "fire", glass: "glass", glassB: "glass", bulb: "lit", lamp: "lit", blink: "lit", leaf: "leaf", grass: "leaf",
  earth: "soil", gravel: "soil",
};
