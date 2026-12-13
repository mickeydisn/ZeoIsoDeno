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
