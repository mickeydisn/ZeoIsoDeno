/**
 * The colour modifier of an asset key: `wallBlock_NE#H4_S20_C150_B115`, the
 * `sufix` of a building's tile asset. Parse / format of the text, and the
 * colour transform the game applies (moved from the game's
 * `iso-game/render/asset/assetUtils.ts`, which imports it), so the tools'
 * previews show what the game draws.
 *
 * The game's quirks are kept on purpose (changing them would change every
 * coloured asset of the game):
 * - a missing `S` counts as 19 (the index default), not 100; `S0` counts as 100;
 * - `B` scales around 0.5 (`p·b + 0.5·(1 − b)`), `C` blends towards white
 *   (`p·c + 255·(1 − c)`): the names are swapped in the game's code.
 */
import { hslToRgb, rgbToHsl } from "../core/color.ts";

/** The four values of a sufix, as written (hue in degrees, the others in %). */
export interface SufixValues {
  hue: number;
  saturation: number;
  contrast: number;
  brightness: number;
}

/** What the game reads when a value is missing (`CANVAS_FILTER_DEFAULT_IDX`). */
export const SUFIX_DEFAULTS: SufixValues = { hue: 0, saturation: 19, brightness: 100, contrast: 100 };

/** The editor's neutral values: the game draws the asset unchanged. */
export const SUFIX_NEUTRAL: SufixValues = { hue: 0, saturation: 100, contrast: 100, brightness: 100 };

/** Slider ranges of the colour editor. */
export const SUFIX_RANGES: Record<keyof SufixValues, { min: number; max: number; step: number }> = {
  hue: { min: 0, max: 359, step: 1 },
  saturation: { min: 0, max: 250, step: 1 },
  contrast: { min: 0, max: 250, step: 1 },
  brightness: { min: 0, max: 250, step: 1 },
};

const LETTER: Record<string, keyof SufixValues> = { H: "hue", S: "saturation", C: "contrast", B: "brightness" };
const KNOWN = /^#?([HSCB]-?\d+(\.\d+)?)(_[HSCB]-?\d+(\.\d+)?)*$/;

/**
 * The values of a sufix text (`#H4_S20_C150_B115`, the `#` optional), or null
 * when the text is not one the editor knows (it is then kept as it is).
 * Missing values: the game's defaults. "" -> the neutral values.
 */
export function parseSufix(text: string | undefined): SufixValues | null {
  const t = (text ?? "").trim();
  if (!t) return { ...SUFIX_NEUTRAL };
  if (!KNOWN.test(t)) return null;
  const out = { ...SUFIX_DEFAULTS };
  for (const token of t.replace(/^#/, "").split("_")) out[LETTER[token[0]]] = Number(token.slice(1));
  return out;
}

/** The text of `values`: `#H<h>_S<s>_C<c>_B<b>`, "" when the game draws the asset unchanged. */
export function formatSufix(values: SufixValues): string {
  const r = (n: number) => Math.round(n * 100) / 100;
  const v = { hue: r(values.hue), saturation: r(values.saturation), contrast: r(values.contrast), brightness: r(values.brightness) };
  if (isNeutral(v)) return "";
  return `#H${v.hue}_S${v.saturation}_C${v.contrast}_B${v.brightness}`;
}

/** True when the game draws the asset unchanged. */
export const isNeutral = (v: SufixValues): boolean =>
  !v.hue && (v.saturation === 100 || v.saturation === 0) && v.contrast === 100 && v.brightness === 100;

/**
 * The game's reading of the text after the `#` of a key (`canvasFilterStrToValue`):
 * every `<letter><number>` token, the defaults for the others.
 */
export function sufixFilter(text: string): SufixValues {
  const conf = { ...SUFIX_DEFAULTS };
  for (const token of text.replace(/^#/, "").split("_")) {
    const key = LETTER[token[0]];
    if (key) conf[key] = Number(token.substring(1));
  }
  return conf;
}

/**
 * The game's colour transform (`colorVariation`), on RGBA pixels in place.
 * False when it changes nothing (the game then draws the source image).
 * `data` must be a Uint8ClampedArray: its rounding is the canvas's.
 */
export function applySufixFilter(data: Uint8ClampedArray, f: SufixValues): boolean {
  const hue = f.hue ? f.hue : 0;
  const saturation = f.saturation ? f.saturation : 100;
  const contrast = f.contrast ? f.contrast : 100;
  const brightness = f.brightness ? f.brightness : 100;
  if (!(hue || saturation != 100 || contrast != 100 || brightness != 100)) return false;
  if (hue) hueRotate(data, hue);
  if (saturation) saturate(data, saturation / 100);
  if (brightness != 100) scaleAroundHalf(data, brightness / 100);
  if (contrast != 100) blendWhite(data, contrast / 100);
  return true;
}

/** The colour transform of a whole sufix text (`#H…`): false when it changes nothing. */
export const applySufix = (data: Uint8ClampedArray, sufix: string | undefined): boolean =>
  !!sufix && applySufixFilter(data, sufixFilter(sufix));

function hueRotate(px: Uint8ClampedArray, degrees: number): void {
  const h = degrees / 360;
  for (let i = 0; i < px.length; i += 4) {
    const [h0, s, l] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
    const [r, g, b] = hslToRgb((h0 + h) % 1, s, l);
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
  }
}

function saturate(px: Uint8ClampedArray, factor: number): void {
  for (let i = 0; i < px.length; i += 4) {
    const [h, s, l] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
    const [r, g, b] = hslToRgb(h, s * factor, l);
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
  }
}

/** The game's `__applyContrast` (applied for `B`). */
function scaleAroundHalf(px: Uint8ClampedArray, f: number): void {
  for (let i = 0; i < px.length; i += 4) {
    px[i] = 0.5 + f * (px[i] - 0.5);
    px[i + 1] = 0.5 + f * (px[i + 1] - 0.5);
    px[i + 2] = 0.5 + f * (px[i + 2] - 0.5);
  }
}

/** The game's `__applyBrightness` (applied for `C`). */
function blendWhite(px: Uint8ClampedArray, f: number): void {
  for (let i = 0; i < px.length; i += 4) {
    px[i] = px[i] * f + (1 - f) * 255;
    px[i + 1] = px[i + 1] * f + (1 - f) * 255;
    px[i + 2] = px[i + 2] * f + (1 - f) * 255;
  }
}

/**
 * One sufix doing `base` then `over` (a building layer's colour over an asset's own):
 * hues add, the other values multiply (B and C compose exactly, S nearly). An unreadable
 * text wins as it is (`over` first). "" when the result changes nothing.
 */
export function combineSufix(base: string | undefined, over: string | undefined): string {
  if (!over?.trim()) return base ?? "";
  if (!base?.trim()) return over;
  const a = parseSufix(base), b = parseSufix(over);
  if (!b) return over;
  if (!a) return base;
  // The game reads S0 as 100.
  const sat = (v: SufixValues) => (v.saturation ? v.saturation : 100);
  return formatSufix({
    hue: (a.hue + b.hue) % 360,
    saturation: (sat(a) * sat(b)) / 100,
    contrast: (a.contrast * b.contrast) / 100,
    brightness: (a.brightness * b.brightness) / 100,
  });
}
