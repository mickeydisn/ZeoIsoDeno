/**
 * Colour filter of an asset key (its `#...` part): the value ranges, the key
 * text and the recolouring of a picture. No DOM here: the caller makes the canvas.
 *
 *   recolor(picture, canvasFilterStrToValue("_H120"), (w, h) => new OffscreenCanvas(w, h))
 */
import { applySufixFilter, SUFIX_DEFAULTS, sufixFilter } from "./sufix.ts";

export const RANGE_HEIGHT = [...Array(8)].map((_, x) => x * .5);
export const RANGE_HUE = [...Array(36)].map((_, x) => x * 10);
export const RANGE_SATURATION = [...Array(50)].map((_, x) => x * 5 + 5);
export const RANGE_BRIGHTNESS = [...Array(50)].map((_, x) => x * 5 + 5);
export const RANGE_CONTRAST = [...Array(50)].map((_, x) => x * 5 + 5);
export const RANGE_INVERT = [0, 1];
export const RANGE_SHADOW = [
  "",
  " drop-shadow(-3px -3px 3px #FFF) drop-shadow(3px -3px 3px #FFF)",
  " drop-shadow(-3px -3px 5px #FFF) drop-shadow(3px -3px 5px #FFF)",
  " drop-shadow(-3px -3px 8px #FFF) drop-shadow(3px -3px 8px #FFF)",
];

export interface CanvaEffectConf {
  hue: number;
  saturation: number;
  brightness: number;
  contrast: number;
}
export interface CanvaEffectConfEtl {
  hue: number;
  saturation: number;
  brightness: number;
  contrast: number;
}

export const CANVAS_FILTER_DEFAULT_IDX = SUFIX_DEFAULTS;

export const canvasFilterIdxToValue = (
  conf: CanvaEffectConf,
): CanvaEffectConfEtl => {
  return {
    hue: RANGE_HUE[conf.hue],
    contrast: RANGE_CONTRAST[conf.contrast],
    saturation: RANGE_SATURATION[conf.saturation],
    brightness: RANGE_BRIGHTNESS[conf.brightness],
  };
};

export const canvasFilterValueToStr = (conf: CanvaEffectConf) => {
  return "" +
    (conf.hue != 0 ? `_H${conf.hue}` : "") +
    (conf.contrast != 100 ? `_C${conf.contrast}` : "") +
    (conf.saturation != 100 ? `_S${conf.saturation}` : "") +
    (conf.brightness != 100 ? `_B${conf.brightness}` : "");
};

/** The game's reading of a key's `#…` part: `@iso-engine/asset/sufix.ts` (shared with the tools' previews). */
export const canvasFilterStrToValue = (str: string): CanvaEffectConf => sufixFilter(str);

/** What `recolor` needs from a canvas (an OffscreenCanvas fits). */
export interface FilterCanvas {
  width: number;
  height: number;
  // deno-lint-ignore no-explicit-any
  getContext(type: "2d", options?: { willReadFrequently: boolean }): any;
}

/** The colour variation of `source` (null: nothing to change). The pixel transform is `applySufixFilter`. */
export const recolor = <C extends FilterCanvas>(
  source: C,
  cFilter: CanvaEffectConf,
  createCanvas: (width: number, height: number) => C,
): C | null => {
  if (!source) return null;
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const imageData = ctx.getImageData(0, 0, source.width, source.height);
  if (!applySufixFilter(imageData.data, cFilter)) return null;
  const canvasN = createCanvas(source.width, source.height);
  const ctxN = canvasN.getContext("2d");
  if (!ctxN) return null;
  ctxN.putImageData(imageData, 0, 0);
  return canvasN;
};
