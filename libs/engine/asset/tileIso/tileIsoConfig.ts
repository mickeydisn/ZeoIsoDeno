/**
 * Tile iso: THE configuration of the iso tile guide of the asset tools (Row
 * Composer, Sheet Editor). Everything a user may want to tune lives here:
 * the cell geometry (read from the game), the forms and their presets, the
 * ranges of each field, the mask and margin, the auto-fit thresholds and the
 * guide colours. The code is in shape.ts (projection, masks) and fit.ts
 * (pixel analysis, auto scale / shift).
 *
 * Units of a form:
 *  - x, y, w, d: map tiles (1 = one tile side). x goes up-right on screen,
 *    y up-left; the tile of a cell spans 0..1 on both, its centre is 0.5, 0.5.
 *  - z, h: levels; one level is one stacked item (`lvl: 1` of an item conf),
 *    TILE_ISO.levelH px of the cell.
 *  - rot: quarter turns of the form in the NE cell; with `turn`, the other
 *    cells of the row turn with their direction (NW +1, SW +2, SE +3).
 *
 * Pure (no DOM): used by the browser, the server and the tests.
 */
import { ASSET_CELL_H, ASSET_CELL_W } from "../../../../iso-config/Constant.ts";
import {
  ASSET_DRAW_H,
  ASSET_DRAW_OFFSET_X,
  ASSET_DRAW_OFFSET_Y,
  ASSET_DRAW_W,
  ISO_LVL_SCALE,
  ISO_TILE_STEP_X,
  ISO_TILE_STEP_Y,
} from "../../../../iso-engine/mapIso/asset/assetPlacement.ts";
import type { NumRange } from "../../core/num.ts";

// ---------- geometry: where the game puts the tile in a cell ----------

/** Cell pixels per screen pixel of the game at mapGridTileScale 1 (the cell is drawn at half size). */
const CELL_PER_SCREEN = ASSET_CELL_W / ASSET_DRAW_W;

/**
 * The game's tile in a 192x224 cell (iso-engine/mapIso/asset/assetPlacement.ts):
 *  - anchor: the bottom vertex of the tile at level 0 (96, 216);
 *  - stepX / stepY: cell px of one map unit (half the tile's width / height:
 *    the tile is 128x64);
 *  - levelH: cell px of one level (78). The game scales the cell and the item
 *    level by mapGridTileScale alike, so these hold at every zoom.
 */
export const TILE_ISO = {
  cellW: ASSET_CELL_W,
  cellH: ASSET_CELL_H,
  anchorX: -ASSET_DRAW_OFFSET_X * (ASSET_CELL_W / ASSET_DRAW_W),
  anchorY: -ASSET_DRAW_OFFSET_Y * (ASSET_CELL_H / ASSET_DRAW_H),
  stepX: ISO_TILE_STEP_X * CELL_PER_SCREEN,
  stepY: ISO_TILE_STEP_Y * CELL_PER_SCREEN,
  levelH: ISO_LVL_SCALE * CELL_PER_SCREEN,
} as const;

/**
 * Direction of a cell -> quarter turns from NE, counter-clockwise seen from
 * above (the game's 4 views, plus the 8-axes and perso / anim ones).
 */
export const DIR_TURNS: Readonly<Record<string, number>> = {
  NE: 0,
  N: 0.5,
  NW: 1,
  W: 1.5,
  SW: 2,
  S: 2.5,
  SE: 3,
  E: 3.5,
};

/** Direction of column `col` of a sheet cut like the game's default / 8axes layouts (Sheet Editor). */
export const SHEET_COL_DIRS = ["NE", "NW", "SW", "SE", "N", "W", "S", "E"] as const;

// ---------- forms ----------

export type FormKind =
  | "tile"
  | "box"
  | "corner"
  | "slope"
  | "roofCorner"
  | "roofValley"
  | "pyramid";

/** Kinds that were removed: a stored one is read as a box. */
export const LEGACY_KINDS: Readonly<Record<string, FormKind>> = { cylinder: "box", vault: "box", tunnel: "box" };

/** The forms with a slope: they have a start height (`b`). */
export const SLOPED_KINDS: readonly FormKind[] = ["slope", "roofCorner", "roofValley", "pyramid"];
export const isSloped = (kind: FormKind): boolean => SLOPED_KINDS.includes(kind);

export const FORM_KINDS: readonly [FormKind, string, string][] = [
  ["tile", "Tile", "A flat footprint: floor, rug"],
  ["box", "Box", "A box: cube, wall, perso, item"],
  ["corner", "Wall corner", "Two walls of thickness T on the two back edges, an L: corner of a building"],
  ["slope", "Slope", "A wedge, high on its back side: roof slope"],
  ["roofCorner", "Roof corner (outer)", "Two slopes up from the two front edges, meeting on a hip: outer corner of a roof"],
  ["roofValley", "Roof corner (inner)", "Two slopes down to the front corner, meeting in a valley: inner corner of a roof"],
  ["pyramid", "Pyramid", "Four faces up to a point: hip roof, spire"],
];

/** The volume drawn over a cell. */
export interface TileIsoForm {
  kind: FormKind;
  /** Footprint, in tiles: along the form's own x (w) and y (d). */
  w: number;
  d: number;
  /** Height in levels (of a sloped form: of the slope, above its start). */
  h: number;
  /** Footprint centre from the tile centre, in tiles (in the NE cell). */
  x: number;
  y: number;
  /** Base above the tile, in levels. */
  z: number;
  /** Thickness of the walls of a wall corner, in tiles. */
  t: number;
  /**
   * Where the slope starts, in levels above the base (sloped forms only,
   * SLOPED_KINDS): straight walls up to it, then the slope rises h more.
   */
  b: number;
  /** Quarter turns in the NE cell (0..3). */
  rot: number;
  /** The other cells of a row turn with their direction. */
  turn: boolean;
}

/**
 * What is erased from a cell:
 *  - off: nothing;
 *  - tile: everything under the game's tile (the 1x1 diamond at level 0);
 *  - base: everything under the form's footprint;
 *  - shape: everything outside the form's outline.
 * The margin (px) moves that border outwards. The mask is part of the
 * export: the saved PNG is masked like the stage shows it.
 */
export type MaskMode = "off" | "tile" | "base" | "shape";

export const MASK_MODES: readonly [MaskMode, string, string][] = [
  ["off", "Off", "Nothing is erased"],
  ["tile", "Under the tile", "Erase what is under the game's tile (1x1, level 0)"],
  ["base", "Under the base", "Erase what is under the form's footprint"],
  ["shape", "Outside the form", "Erase what is outside the form's outline: clean edges"],
];

/** The tile iso of one row (asset): its form and its mask. */
export interface TileIsoConf {
  form: TileIsoForm;
  mask: MaskMode;
  /** Px added around the masked border. */
  margin: number;
}

/** Ranges of the fields (clampNum). */
export const TILE_ISO_RANGE = {
  size: { min: 0.05, max: 4 },
  height: { min: 0, max: 6 },
  offset: { min: -2, max: 2 },
  lift: { min: -2, max: 4 },
  thick: { min: 0.02, max: 1 },
  rot: { min: 0, max: 3, integer: true },
  margin: { min: 0, max: 48, integer: true },
} satisfies Record<string, NumRange>;

/** Step of the inputs. */
export const TILE_ISO_STEP = { size: 0.05, height: 0.05, offset: 0.05, lift: 0.05, thick: 0.01 } as const;

/** Wall thickness of the wall presets, in tiles. */
export const WALL_T = 0.12;

// ---------- auto fit ----------

/**
 * How the auto-fit places the pixels of a cell:
 *  - cluster: shift only; the centre of the lowest cluster of pixels (a trunk,
 *    the feet) goes to the centre of the form's base;
 *  - base: shift only; the lowest pixels (the front corner of a cube or of a
 *    wall) go to the lowest point of the form's base;
 *  - shape: scale, so the pixels are as wide as the form, then as `base`.
 */
export type FitMode = "cluster" | "base" | "shape";

export const FIT_MODES: readonly [FitMode, string, string][] = [
  ["cluster", "Centre the bottom", "Shift: the lowest cluster of pixels (trunk, feet) on the centre of the base"],
  ["base", "Align on the base", "Shift: the lowest pixels (front corner) on the lowest point of the base"],
  ["shape", "Fit the form", "Scale to the form's width, then align on the base"],
];

export const FIT = {
  /** A pixel counts when its alpha is at least this. */
  alphaMin: 24,
  /** Height (px) of the bottom band searched for the lowest cluster. */
  bandPx: 14,
  /** Columns closer than this (px) belong to the same cluster (two feet). */
  gapPx: 10,
  /** Rows (px) at the very bottom whose pixels are the lowest point: the front corner of a box or a wall. */
  edgePx: 3,
  /** Scale bounds of a fit. */
  minScale: 0.1,
  maxScale: 4,
} as const;

// ---------- presets ----------

export interface TileIsoPreset {
  id: string;
  label: string;
  form: TileIsoForm;
  /** The fit mode that suits it best. */
  fit: FitMode;
}

const form = (kind: FormKind, w: number, d: number, h: number, more: Partial<TileIsoForm> = {}): TileIsoForm => ({
  kind,
  w,
  d,
  h,
  x: 0,
  y: 0,
  z: 0,
  t: WALL_T,
  b: 0,
  rot: 0,
  turn: true,
  ...more,
});

/**
 * Starting points (the NE cell). Examples:
 * img/asset-opti/structure/Town2.png (cube, wall, roof slope, roof pyramid),
 * perso-anime/perso-move/anim-1.png (perso), environement/NatureTree.png (item).
 */
export const TILE_ISO_PRESETS: readonly TileIsoPreset[] = [
  { id: "cube", label: "Cube", form: form("box", 1, 1, 1), fit: "shape" },
  { id: "tile", label: "Flat tile", form: form("tile", 1, 1, 0), fit: "shape" },
  // On the back-right edge of the NE cell (from the top vertex to the right one), as the walls of Town2.
  { id: "wall", label: "Wall (back edge)", form: form("box", WALL_T, 1, 1, { x: 0.44 }), fit: "base" },
  // Walls on both back edges of the NE cell, meeting at the top vertex.
  { id: "wallCorner", label: "Wall corner (back edges)", form: form("corner", 1, 1, 1), fit: "base" },
  { id: "lowWallCorner", label: "Low wall corner", form: form("corner", 1, 1, 0.5), fit: "base" },
  { id: "roof", label: "Roof slope", form: form("slope", 1, 1, 1), fit: "shape" },
  { id: "roofCorner", label: "Roof corner (outer, hip)", form: form("roofCorner", 1, 1, 1), fit: "shape" },
  { id: "roofValley", label: "Roof corner (inner, valley)", form: form("roofValley", 1, 1, 1), fit: "shape" },
  { id: "hip", label: "Roof pyramid", form: form("pyramid", 1, 1, 1), fit: "shape" },
  { id: "perso", label: "Perso", form: form("box", 0.4, 0.4, 1.35), fit: "cluster" },
  { id: "item", label: "Item (tree, plant)", form: form("box", 0.25, 0.25, 1.5), fit: "cluster" },
];

export const DEFAULT_PRESET = "cube";

/**
 * Removed presets -> the preset a stored form of theirs becomes (exact match
 * of the old form; the removed kinds read as a box first, so the old cylinder,
 * vault and tunnel 1x1x1 are already a cube).
 */
export const LEGACY_PRESETS: readonly { form: TileIsoForm; to: string }[] = [
  { form: form("box", 1, 1, 0.5), to: "cube" }, // half cube
  { form: form("box", WALL_T, 1, 0.5, { x: 0.44 }), to: "wall" }, // low wall
  { form: form("slope", 1, 1, 0.35), to: "cube" }, // ramp
  { form: form("box", 0.16, 0.16, 1), to: "cube" }, // pillar
];

/** The preset whose form is `f`, or null (a custom form). */
export function presetOf(f: TileIsoForm): TileIsoPreset | null {
  const key = JSON.stringify(f);
  return TILE_ISO_PRESETS.find((p) => JSON.stringify(p.form) === key) ?? null;
}

export const presetById = (id: string): TileIsoPreset | undefined => TILE_ISO_PRESETS.find((p) => p.id === id);

// ---------- guide colours (stage only, never exported) ----------

export const TILE_ISO_COLORS = {
  /** The game's tile (level 0): blue. */
  tileFill: "rgba(120,156,214,.16)",
  tileLine: "rgba(120,156,214,.85)",
  /** The form: its base (dashed) and its top (solid) in red. */
  baseFill: "rgba(224,122,104,.10)",
  baseLine: "rgba(224,122,104,.75)",
  formLine: "rgba(224,122,104,.95)",
  edgeLine: "rgba(224,122,104,.55)",
  /** The centre of the base. */
  centre: "rgba(255,214,102,.95)",
  /** The masked part. */
  maskFill: "rgba(20,20,20,.45)",
  maskLine: "rgba(255,214,102,.5)",
} as const;
