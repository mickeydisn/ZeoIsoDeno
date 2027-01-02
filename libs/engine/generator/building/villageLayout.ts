/** A building as tiles of items round its centre: what the outposts and the growing buildings give the scene. Pure. */
export interface VillageItem {
  /** A sheet label with its direction and filter, as `SceneSheets.named` reads it. */
  key: string;
  /** Levels of items above the ground (a roof on its walls). */
  up: number;
  ox: number;
  oy: number;
  /** As `LandThing.full` and `floor` (render/scene/land.ts): a built tile, a ground one walks on. */
  full?: boolean;
  floor?: boolean;
}

export interface LayoutTile {
  x: number;
  y: number;
  items: VillageItem[];
  /** What stops who walks: a house, or a fence (not its gates). */
  solid: "house" | "fence" | null;
  /** Sides nobody crosses (outpost fences), one bit each: +x, +y, -x, -y. A "fence" tile with them is walked on up to them. */
  walls?: number;
  /** A person can walk on it (growing buildings: court and paths, grow/layout.ts). */
  walk?: boolean;
  /** Not `walk`, yet the player walks over it: flowers, posts, benches (grow/quarters/pass.ts). */
  pass?: boolean;
}

/** The pictures that stop who walks: houses (house_, house2_mid...), the warehouse of age 3, huts; not their yards or fences. */
const HOUSE = /house_|house\d_(low|mid|high)|store3_(low|mid|high)|hut_|_Hut_|corridor_panel/;

export const solidOf = (items: VillageItem[]): LayoutTile["solid"] => {
  if (items.some((i) => HOUSE.test(i.key))) return "house";
  return items.some((i) => i.key.includes("fence_") && !/_(door|gate)_/.test(i.key)) ? "fence" : null;
};
