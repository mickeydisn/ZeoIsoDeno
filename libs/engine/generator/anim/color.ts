/**
 * Colour maths of the Animation Variants: hex <-> sRGB <-> OKLab.
 *
 * OKLab is perceptual: the shading of a rendered part (its lit, side and
 * shadow faces) moves L a lot and a/b little, so a part is found by its hue
 * and chroma while L is weighted down (colourDist), and a part is recoloured
 * by moving its tones around its reference tone (recolour in render.ts).
 * Pure (no DOM).
 */

export type Lab = [number, number, number];

const HEX = /^#?([0-9a-f]{6})$/i;

/** "#rrggbb" (lower case) if `value` is a 6-digit hex colour, else null. */
export function normHex(value: unknown): string | null {
  const m = typeof value === "string" ? HEX.exec(value.trim()) : null;
  return m ? `#${m[1].toLowerCase()}` : null;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt((normHex(hex) ?? "#000000").slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** sRGB byte -> linear light, by table (the hot loops call it per pixel). */
const TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function toByte(linear: number): number {
  const c = linear <= 0 ? 0 : linear >= 1 ? 1 : linear;
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

/** OKLab of an sRGB colour (bytes), written into `out` at `at`. */
export function rgbToLabInto(r: number, g: number, b: number, out: Float32Array | number[], at = 0): void {
  const lr = TO_LINEAR[r], lg = TO_LINEAR[g], lb = TO_LINEAR[b];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  out[at] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  out[at + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  out[at + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
}

export function rgbToLab(r: number, g: number, b: number): Lab {
  const out: Lab = [0, 0, 0];
  rgbToLabInto(r, g, b, out);
  return out;
}

export const hexToLab = (hex: string): Lab => rgbToLab(...hexToRgb(hex));

/** sRGB bytes of an OKLab colour (clipped to the gamut), written into `out` at `at`. */
export function labToRgbInto(L: number, a: number, b: number, out: Uint8ClampedArray | number[], at = 0): void {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  out[at] = toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  out[at + 1] = toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  out[at + 2] = toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
}

export function labToHex(L: number, a: number, b: number): string {
  const out = [0, 0, 0];
  labToRgbInto(L, a, b, out);
  return rgbToHex(out[0], out[1], out[2]);
}

/**
 * Weight of lightness in colourDist: shading moves L, not the material, so
 * two tones of the same part stay close.
 */
export const L_WEIGHT = 0.55;

/** Distance of two OKLab colours, x100 (about 1 = just visible, 10 = another colour). */
export function colourDist(L1: number, a1: number, b1: number, L2: number, a2: number, b2: number): number {
  const dL = (L1 - L2) * L_WEIGHT, da = a1 - a2, db = b1 - b2;
  return Math.sqrt(dL * dL + da * da + db * db) * 100;
}

/** OKLab of every pixel of an RGBA buffer (3 floats per pixel; transparent pixels too). */
export function labImage(data: Uint8ClampedArray): Float32Array {
  const n = data.length >> 2;
  const lab = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) rgbToLabInto(data[p * 4], data[p * 4 + 1], data[p * 4 + 2], lab, p * 3);
  return lab;
}

/** Distinct colour for the mask of part `i` (golden angle hues). */
export function maskColour(i: number): [number, number, number] {
  const h = (i * 137.508 + 20) % 360;
  const s = 0.75, l = i % 2 ? 0.5 : 0.62;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
