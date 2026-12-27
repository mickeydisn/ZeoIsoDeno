/**
 * A cell made smaller for pixel art: each block of `n` x `n` px of the sheet gives one px. Its alpha is 0 or 255 (a
 * cell meant to be seen through keeps its own), its colour is that of the group of px that leads in the block, lit
 * windows and lamps kept, a little more contrasted and saturated. Pure, on RGBA bytes.
 */

const CONTRAST = 1.06, SATURATION = 1.1;
/** A lit px of a window or a lamp; it is kept when it holds this part of its block. */
const LIT = 185, LIT_PART = 0.22;

/**
 * Part of a block that must be covered to give a px: under one half, or pieces side by side would leave a gap. Lower for
 * the largest blocks, whose tile step is not a whole number of px.
 */
const cover = (n: number): number => n > 4 ? 0.34 : 0.4;

const luma = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;

/** Is the cell meant to be seen through (glow, smoke, shadow)? More of it is half there than wholly. */
export function seenThrough(rgba: Uint8Array | Uint8ClampedArray): boolean {
  let half = 0, whole = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] >= 230) whole++;
    else if (rgba[i] > 12) half++;
  }
  return half > whole;
}

/** `width` and `height` are whole numbers of blocks. */
export function reduceCell(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, n: number, toned = true): { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number } {
  const w = width / n, h = height / n, data = new Uint8ClampedArray(w * h * 4), soft = seenThrough(rgba), least = cover(n);
  const at: number[] = [], lumas: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      at.length = lumas.length = 0;
      let alpha = 0, mean = 0;
      for (let j = y * n; j < (y + 1) * n; j++) {
        for (let i = x * n; i < (x + 1) * n; i++) {
          const k = (j * width + i) * 4, a = rgba[k + 3];
          alpha += a;
          if (a < (soft ? 1 : 128)) continue;
          const l = luma(rgba[k], rgba[k + 1], rgba[k + 2]);
          at.push(k), lumas.push(l), mean += l;
        }
      }
      const part = alpha / (n * n * 255);
      if (!at.length || (!soft && part < least)) continue;
      mean /= at.length;
      // two groups, darker and lighter than the mean: the larger leads, so edges stay sharp
      let light = 0, lit = 0;
      for (const l of lumas) {
        if (l > mean) light++;
        if (l > LIT) lit++;
      }
      const lamp = lit >= at.length * LIT_PART && mean < LIT - 40, up = light * 2 > at.length;
      let r = 0, g = 0, b = 0, sum = 0;
      for (let p = 0; p < at.length; p++) {
        if (lamp ? lumas[p] <= LIT : (lumas[p] > mean) !== up) continue;
        const k = at[p], a = rgba[k + 3];
        r += rgba[k] * a, g += rgba[k + 1] * a, b += rgba[k + 2] * a, sum += a;
      }
      r /= sum, g /= sum, b /= sum;
      const grey = luma(r, g, b), o = (y * w + x) * 4;
      // a cell made smaller a second time has its tones already
      const tone = (v: number) => toned ? (grey + (v - grey) * SATURATION - 128) * CONTRAST + 128 : v;
      data[o] = tone(r), data[o + 1] = tone(g), data[o + 2] = tone(b);
      data[o + 3] = soft ? part * 255 : 255;
    }
  }
  return { data, width: w, height: h };
}
