/** Types of the Map Generator app: the engine's, plus the app's own. */
export * from "@iso-engine/generator/map/types.ts";

export type InspectorTab =
  | "world"
  | "noise"
  | "relief"
  | "biomes"
  | "items"
  | "json";

/** What the map shows (a preference, not saved with the config). */
export interface PreviewArea {
  /** World tile at the centre of the screen. */
  x: number;
  y: number;
  /** Samples per side of the area loaded around the centre ("Map size"). */
  size: number;
  /** n > 0: one tile is n pixels; n < 0: one pixel is |n| tiles (one sample every |n| tiles). */
  pixel: number;
}

/** Block size, pixel sizes and filters of the endless map (shared with the World app). */
export {
  BLOCK,
  clampPixel,
  DEFAULT_FILTERS,
  type MapFilters,
  pixelScale,
  pixelStep,
  readFilters,
} from "@iso-engine/generator/map/viewer/view.ts";
