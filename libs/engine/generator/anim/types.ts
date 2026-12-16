/**
 * Animation Variants: a character variant made from reference animation
 * sheets (anim layout: one row per direction, ASSET_DIRS_ANIM, of frames).
 *
 * A variant (one iso-config/generator-annimation/<name>.json) holds:
 *  - parts: how to find each body part in a sheet, by colour and by place
 *    in the body (PartRule), and how to change it (PartLook). Parts are
 *    listed back to front: that is the order they are drawn in;
 *  - groups: parts moved and scaled together (the head: hair, skin, eyes);
 *  - style: the whole character (size, colours, outline, pixel look).
 * Applied to every reference sheet, it gives the same character variant
 * for every animation, without generating new images.
 */
import type { ASSET_DIRS_ANIM } from "../../../../iso-config/Constant.ts";

export type AnimDir = typeof ASSET_DIRS_ANIM[number];

/** How a part is found in a cell. */
export interface PartRule {
  /** Reference colours ("#rrggbb"); the first is the part's main tone (recolour pivot). */
  seeds: string[];
  /** Largest colour distance to a seed (colourDist, x100 OKLab). */
  tol: number;
  /**
   * Vertical range of the part in the body box of the cell: 0 is the top of
   * the head, 1 the soles. Below 0 / above 1: over the head / under the feet.
   */
  band: [number, number];
  /** Directions the part is looked for in; empty: all. */
  dirs: AnimDir[];
  /**
   * Id of the part this one lies inside (the eyes in the skin of the face):
   * only small blobs mostly surrounded by that part are kept.
   */
  inside: string | null;
  /** With `inside`: the largest blob, in pixels. */
  maxArea: number;
  /** The part counts for the body box (off for a weapon or an effect that reaches far out). */
  inBox: boolean;
}

/** How a part is drawn. */
export interface PartLook {
  /** Not drawn. */
  hide: boolean;
  /** With hide: fill the hole it leaves inside the body with the colours around. */
  fill: boolean;
  /** New main tone ("#rrggbb"), the shading kept around it; null: keep the colour. */
  color: string | null;
  /** Hue rotation, degrees (-180..180). */
  hue: number;
  /** Saturation, % (-100..100). */
  sat: number;
  /** Lightness, % (-100..100). */
  light: number;
  /** Shading contrast, % (0 flat, 100 as is, 200 doubled). */
  shade: number;
}

export interface Part {
  /** Unique, [a-z0-9-]. */
  id: string;
  name: string;
  /** Id of its group. */
  group: string;
  rule: PartRule;
  look: PartLook;
}

export type Anchor = "top" | "center" | "bottom";

/** Parts that move and scale together, around their box in each cell. */
export interface Group {
  id: string;
  name: string;
  scaleX: number;
  scaleY: number;
  /** Shift, pixels of the cell. */
  dx: number;
  dy: number;
  /** Point of the group's box kept in place when scaling (horizontally: the centre). */
  anchor: Anchor;
}

/** The whole character. */
export interface Style {
  /** Size, around the feet (bottom centre of the body box). */
  scale: number;
  scaleX: number;
  scaleY: number;
  dx: number;
  dy: number;
  hue: number;
  sat: number;
  light: number;
  /** Outline width in pixels (0: none). */
  outline: number;
  outlineColor: string;
  /** Pixel block size (1: none). */
  pixelate: number;
  /** Levels per channel (0: none). */
  posterize: number;
  /** Resampling of scaled parts. */
  filter: "nearest" | "linear";
  /** Denoise of the source: least contrast (colourDist x100) of a seam whose blend pixels take a side (0: off). */
  crisp: number;
  /** Denoise of the source: colour range (colourDist x100) averaged inside a face (0: off). */
  denoise: number;
  /** Denoise of the source: colours of the palette every pixel snaps to (0: off). */
  colours: number;
  /** Passes of the majority filter that cleans stray pixels of the part masks. */
  smooth: number;
  /** Blobs of a part smaller than this (pixels) join the part around them (0: off). */
  speckle: number;
  /** Opaque blobs of no part up to this size (pixels) join the closest part around them (0: off). */
  gaps: number;
  /** Pixels under this alpha belong to no part (drawn as they are). */
  alphaMin: number;
  /** After the modifier: transparent cracks up to this width (pixels) between parts are closed (0: off). */
  bridge: number;
  /** After the modifier: size (pixels) up to which a crumb it made is removed (detached) or recoloured (stray colour) (0: off). */
  islands: number;
  /** After the modifier: colour tolerance (colourDist x100) of the stray-colour crumbs (0: off). */
  stray: number;
}

export interface Variant {
  version: number;
  /** File name, [A-Za-z0-9_-]. */
  name: string;
  note: string;
  parts: Part[];
  groups: Group[];
  style: Style;
  /** Export folder, in img/asset-gen. */
  exportDir: string;
}

/** Body box of one cell: where the band fractions are measured. */
export interface BodyBox {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** One cell of a sheet. */
export interface CellInfo {
  col: number;
  row: number;
  dir: AnimDir;
  /** Pixel origin in the sheet. */
  x: number;
  y: number;
  /** null: no body pixel in the cell. */
  box: BodyBox | null;
}

/** Parts of every pixel of a sheet. */
export interface Segmentation {
  width: number;
  height: number;
  cellW: number;
  cellH: number;
  /** 0: no part; i + 1: parts[i]. */
  labels: Uint8Array;
  cells: CellInfo[];
  /** Pixels per part (index i + 1), [0]: opaque pixels of no part. */
  counts: number[];
}
