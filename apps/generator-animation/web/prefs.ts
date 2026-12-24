/// <reference lib="dom" />
/** Animation Variants: what the page remembers, a loaded sheet, the ranges of the fields. */
import { clampNum, type NumRange } from "@iso-engine/core/num.ts";
import { DEFAULT_VARIANT, RANGES } from "@iso-engine/generator/anim/model.ts";
import { type PaletteColour } from "@iso-engine/generator/anim/palette.ts";
import { type SheetImage } from "@iso-engine/generator/anim/segment.ts";
import type { Segmentation, ViewMode } from "./types.ts";
import { readLocal } from "../../../libs/web/dom.ts";

export const PREFS_KEY = "generator-animation";

/** Reference sheets kept decoded (pixels + OKLab: ~22 MB each for 768 x 1792). */
export const KEEP_SHEETS = 3;

export interface Prefs {
  variant: string;
  source: string;
  view: ViewMode;
  scale: number;
  grid: boolean;
  bands: boolean;
  part: string;
}

/**
 * Focus is in a field that takes keys (text, number, select): shortcuts
 * wait. Unlike lib's isTyping, a checkbox or a slider just clicked does not
 * count, so the keys work right after one.
 */
export function isTyping(): boolean {
  const el = document.activeElement;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    return true;
  }
  return el instanceof HTMLInputElement &&
    !["checkbox", "radio", "range", "button", "color"].includes(el.type);
}

/** A decoded reference sheet and what was computed from it. */
export interface Sheet {
  file: string;
  img: SheetImage;
  lab: Float32Array;
  /** The denoised copy the parts are found in and the result is drawn from (cleanKey of the variant). */
  clean: { key: string; img: SheetImage; lab: Float32Array } | null;
  seg: Segmentation | null;
  segKey: string;
  palette: PaletteColour[] | null;
}

export const RANGE_OF: Record<string, NumRange> = {
  tol: RANGES.tol,
  band0: RANGES.band,
  band1: RANGES.band,
  maxArea: RANGES.maxArea,
  hue: RANGES.hue,
  sat: RANGES.pct,
  light: RANGES.pct,
  shade: RANGES.shade,
  scale: RANGES.scale,
  scaleX: RANGES.scale,
  scaleY: RANGES.scale,
  size: RANGES.scale,
  dx: RANGES.shift,
  dy: RANGES.shift,
  outline: RANGES.outline,
  pixelate: RANGES.pixelate,
  posterize: RANGES.posterize,
  smooth: RANGES.smooth,
  alphaMin: RANGES.alphaMin,
  crisp: RANGES.crisp,
  denoise: RANGES.denoise,
  colours: RANGES.colours,
  speckle: RANGES.speckle,
  gaps: RANGES.gaps,
  bridge: RANGES.bridge,
  islands: RANGES.islands,
  stray: RANGES.stray,
};

export const VIEWS: ViewMode[] = ["result", "original", "mask"];

export function loadPrefs(): Prefs {
  const p = readLocal(PREFS_KEY);
  return {
    variant: typeof p.variant === "string" ? p.variant : DEFAULT_VARIANT,
    source: typeof p.source === "string" ? p.source : "",
    view: VIEWS.includes(p.view as ViewMode) ? p.view as ViewMode : "result",
    scale: clampNum(p.scale, { min: 0.25, max: 6 }, 1),
    grid: typeof p.grid === "boolean" ? p.grid : true,
    bands: typeof p.bands === "boolean" ? p.bands : false,
    part: typeof p.part === "string" ? p.part : "",
  };
}
