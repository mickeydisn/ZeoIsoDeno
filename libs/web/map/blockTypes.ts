/// <reference lib="dom" />
/** What the endless block map (blockMap.ts) works with: tiles, blocks, samples and the app's hooks. */
import type { LayerDef } from "@iso-engine/generator/map/viewer/layers.ts";
import type { MapConf, MapRegion } from "@iso-engine/generator/map/types.ts";
import type { WorldTransform } from "../worldView.ts";

export interface Tile {
  x: number;
  y: number;
}

/** A loaded block: samples of world tiles [bx, bx + 1) × [by, by + 1) times BLOCK * step. */
export interface MapBlock<X = unknown> {
  key: string;
  bx: number;
  by: number;
  step: number;
  region: MapRegion;
  /** The config it was generated with, and its version. */
  conf: MapConf;
  confId: number;
  /** The app's own data of the block (the World's saved tiles). */
  data: X;
  canvas: HTMLCanvasElement;
  /** What its pixels show: painted again when it changes. */
  painted: string;
  /** Levels of its samples (the app's included), blurred when smooth: built when first needed. */
  levels: { key: string; data: Float32Array } | null;
  /** Smooth height lines, in block samples (0..BLOCK). */
  contours: { key: string; minor: Path2D; major: Path2D } | null;
  /** Stepped height lines on the tile borders (zoomed in), in block samples. */
  edges: { key: string; minor: Path2D; major: Path2D } | null;
  /** Steep borders (zoomed in), in block samples. */
  steep: { key: string; path: Path2D } | null;
}

/** The loaded sample of a world tile: its block, column, row, index, and the world tile at its corner. */
export interface MapSample<X = unknown> {
  block: MapBlock<X>;
  col: number;
  row: number;
  i: number;
  x: number;
  y: number;
}

export interface MapLoadInfo {
  /** Loaded blocks of the current pixel size (newest config). */
  blocks: number;
  /** Blocks still to generate. */
  loading: number;
  /** Mean generation time of a block. */
  ms: number;
}

export interface BlockMapHooks<X> {
  /** The layer the blocks show. */
  layer(): LayerDef;
  /** The app's data of a new block. */
  newData(b: Omit<MapBlock<X>, "data">): X;
  /** A block arrived (the World reads its saved tiles). */
  onBlock?(b: MapBlock<X>): void;
  /** Blocks arrived, failed or were dropped: the panels that count them. */
  onLoad?(): void;
  /** The centre or the pixel size changed (drag, wheel, buttons, setView). */
  onView?(): void;
  /** Tile under the pointer and its loaded sample, null when it leaves the canvas. */
  onHover?(tile: Tile | null, sample: MapSample<X> | null): void;
  /** A click selected a tile (or unselected it: null). */
  onPin?(tile: Tile | null): void;
  /** Samples per side of the area loaded around the centre; 0 or none: the whole screen. */
  area?(): number;
  /** Changes when the app's data of a block changes: its pixels and lines are built again. */
  dataKey?(b: MapBlock<X>): string | number;
  /** The app's levels of a block, written over the generated ones (the World's saved levels). */
  levels?(b: MapBlock<X>, lvl: Float32Array): void;
  /** The app's paint options of a block: painted again when this changes. */
  paintKey?(b: MapBlock<X>): string;
  /** The region whose ranges colour the layer (several blocks put together); the block's own by default. */
  paintStats?(b: MapBlock<X>): MapRegion | null;
  /** Paints the app's own pixels over the layer, before the height lines and steep borders. */
  paint?(b: MapBlock<X>, px: Uint8ClampedArray): void;
  /** Draws the app's own overlays (CSS pixels), after the filters, before the pinned and hover tiles. */
  draw?(ctx: CanvasRenderingContext2D, t: WorldTransform): void;
}
