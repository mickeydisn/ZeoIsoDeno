/**
 * Scale of the endless map views (Map Generator, World): the map is loaded in
 * square blocks of BLOCK × BLOCK samples; the "pixel size" sets the zoom and
 * the tiles per sample.
 */

/** Samples per side of a block: the map is loaded block by block. */
export const BLOCK = 128;

/** Pixel sizes the wheel and the − / + buttons go through. */
export const PIXEL_STEPS = [-64, -32, -16, -8, -4, -2, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32];

/** Tiles per sample of a pixel size. */
export const pixelStep = (pixel: number): number => (pixel < -1 ? Math.round(-pixel) : 1);

/** CSS pixels per world tile of a pixel size. */
export const pixelScale = (pixel: number): number => (pixel >= 1 ? pixel : pixel < -1 ? 1 / Math.round(-pixel) : 1);

/** A pixel size: whole, -256 .. 64, never 0 or -1 (both mean 1). */
export function clampPixel(n: number): number {
  const v = Math.max(-256, Math.min(64, Math.round(n)));
  return v === 0 || v === -1 ? 1 : v;
}

/**
 * The pixel size after one wheel notch (dir -1 out, 1 in) from `pixel`: the
 * next one of PIXEL_STEPS; between two steps, the nearest one on that side.
 */
export function nextPixel(pixel: number, dir: -1 | 1): number {
  const now = Math.log(pixelScale(pixel));
  let at = 0;
  PIXEL_STEPS.forEach((p, i) => {
    if (Math.abs(Math.log(pixelScale(p)) - now) < Math.abs(Math.log(pixelScale(PIXEL_STEPS[at])) - now)) at = i;
  });
  const near = PIXEL_STEPS[at];
  if (near !== pixel && Math.sign(Math.log(pixelScale(near)) - now) === dir) return near;
  return PIXEL_STEPS[Math.max(0, Math.min(PIXEL_STEPS.length - 1, at + dir))];
}

/**
 * Filters of the endless map, the same in every app that shows it (Map
 * Generator, World): what is drawn over the blocks. An app may add its own
 * toggles next to them (the World's saved tiles).
 */
export interface MapFilters {
  /** Light and shadow from the tile levels. */
  shade: boolean;
  /** Tile borders, once a tile is big enough on screen. */
  grid: boolean;
  /** Chunk borders (the smoothing works chunk by chunk, like the game). */
  chunks: boolean;
  /** A dot on each tile with a generated item (zoomed in). */
  items: boolean;
  /** Height lines: one every `contourStep` levels. */
  contour: boolean;
  /** Height lines drawn smooth: from slightly blurred levels, as curves instead of tile steps. */
  contourSmooth: boolean;
  /** Borders of neighbour tiles whose levels differ by more than `steepDiff`. */
  steep: boolean;
  /** Levels between two height lines. Every 5th line is darker. */
  contourStep: number;
  /** Level difference above which Steep draws a border. */
  steepDiff: number;
}

/** Bounds and default of the two numbers of the filters. */
export const CONTOUR_STEP = { min: 1, max: 128, def: 10 } as const;
export const STEEP_DIFF = { min: 1, max: 128, def: 2 } as const;

export const DEFAULT_FILTERS: MapFilters = {
  shade: true,
  grid: true,
  chunks: false,
  items: false,
  contour: false,
  contourSmooth: false,
  steep: false,
  contourStep: CONTOUR_STEP.def,
  steepDiff: STEEP_DIFF.def,
};

/** The boolean filters, in the order of the Map filters panel. */
export const FILTER_TOGGLES = ["shade", "grid", "chunks", "items", "contour", "contourSmooth", "steep"] as const;
export type FilterToggle = typeof FILTER_TOGGLES[number];

/** Filters from saved preferences: unknown keys dropped, missing or bad ones the default. */
export function readFilters(raw: unknown): MapFilters {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: MapFilters = { ...DEFAULT_FILTERS };
  for (const k of FILTER_TOGGLES) if (typeof o[k] === "boolean") out[k] = o[k] as boolean;
  const int = (v: unknown, r: { min: number; max: number; def: number }) =>
    typeof v === "number" && Number.isInteger(v) && v >= r.min && v <= r.max ? v : r.def;
  out.contourStep = int(o.contourStep, CONTOUR_STEP);
  out.steepDiff = int(o.steepDiff, STEEP_DIFF);
  return out;
}
