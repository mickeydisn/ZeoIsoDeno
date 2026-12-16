/** Types of the World app: the engine's, plus the app's own. */
export * from "../../../libs/engine/world/types.ts";
export * from "../../../libs/engine/generator/map/types.ts";
export { BLOCK, clampPixel, type MapFilters, nextPixel, PIXEL_STEPS, pixelScale, pixelStep, readFilters } from "../../../libs/engine/generator/map/view.ts";

/** The World's own filters, next to the map's (MapFilters, the same as the Map Generator's). */
export interface SavedFilters {
  /** Border of the chunks saved in the world's db. */
  saved: boolean;
  /** Saved tiles with isFrise: blue, alpha .4. */
  frise: boolean;
  /** Saved tiles with isBlock: red, alpha .4. */
  block: boolean;
  /** A dot on the saved tiles that hold an item the generator did not put there. */
  customItems: boolean;
}

export const DEFAULT_SAVED_FILTERS: SavedFilters = { saved: true, frise: false, block: false, customItems: false };

/** Where the map of a world was left: centre in world tiles, pixel size, selected tile. */
export interface WorldView {
  x: number;
  y: number;
  pixel: number;
  pinned: { x: number; y: number } | null;
}
