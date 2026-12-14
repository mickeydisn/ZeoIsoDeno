/** Types of the Map Generator app: the engine's, plus the app's own. */
export * from "../../lib/engine/generator/map/types.ts";

/** Drawn over the layer. */
export interface Overlays {
  /** Light and shadow from the tile levels. */
  shade: boolean;
  /** Chunk borders (the smoothing works chunk by chunk). */
  chunks: boolean;
  /** A dot on each tile with an item (when zoomed in). */
  items: boolean;
}

export const DEFAULT_OVERLAYS: Overlays = { shade: true, chunks: false, items: false };

export type InspectorTab = "world" | "noise" | "relief" | "biomes" | "items" | "json";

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

/** Samples per side of a block: the map is loaded block by block. */
export const BLOCK = 128;

/** Tiles per sample of a pixel size. */
export const pixelStep = (pixel: number): number => (pixel < -1 ? Math.round(-pixel) : 1);

/** CSS pixels per world tile of a pixel size. */
export const pixelScale = (pixel: number): number => (pixel >= 1 ? pixel : pixel < -1 ? 1 / Math.round(-pixel) : 1);
