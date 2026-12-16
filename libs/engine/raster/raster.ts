/**
 * Raster: an RGBA image in memory (8 bits, not premultiplied) and the few
 * drawing operations the asset pipeline needs, pure (no canvas): so the
 * server can render the sheets and the exports the editors render in the
 * browser.
 *
 * Drawing is nearest neighbour, like a canvas with imageSmoothingEnabled =
 * false: each destination pixel takes the source pixel under its centre.
 * Compositing is "source-over".
 */

/** An affine transform [a, b, c, d, e, f], as a canvas: x' = a x + c y + e, y' = b x + d y + f. */
export type Matrix = readonly [number, number, number, number, number, number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Nearest neighbour, as Chrome's canvas: a pixel centre that maps exactly
 * onto the edge between two source pixels takes the one before (measured on
 * the Sheet Editor's _fixed.png: 954 pixels off in a 0.9-scaled cell without it, 0 with it).
 */
const SNAP = -1e-6;

/** Samples per side of an edge pixel when a shape is erased (anti-aliasing). */
const SUPER = 4;
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** m * n: a point goes through `n` first, then `m` (canvas: `m` is the current transform, `n` the next call). */
export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const translate = (m: Matrix, x: number, y: number): Matrix => multiply(m, [1, 0, 0, 1, x, y]);
export const scale = (m: Matrix, sx: number, sy: number): Matrix => multiply(m, [sx, 0, 0, sy, 0, 0]);

function invert(m: Matrix): Matrix | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) return null;
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}

const apply = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export class Raster {
  readonly data: Uint8ClampedArray;

  constructor(readonly width: number, readonly height: number, data?: Uint8ClampedArray) {
    this.data = data ?? new Uint8ClampedArray(width * height * 4);
    if (this.data.length !== width * height * 4) throw new Error(`raster ${width}x${height}: ${this.data.length} bytes`);
  }

  /** A copy of the rect (parts outside the raster are transparent). */
  crop(x: number, y: number, w: number, h: number): Raster {
    const out = new Raster(w, h);
    for (let j = 0; j < h; j++) {
      const sy = y + j;
      if (sy < 0 || sy >= this.height) continue;
      for (let i = 0; i < w; i++) {
        const sx = x + i;
        if (sx < 0 || sx >= this.width) continue;
        const s = (sy * this.width + sx) * 4, d = (j * w + i) * 4;
        out.data[d] = this.data[s], out.data[d + 1] = this.data[s + 1], out.data[d + 2] = this.data[s + 2], out.data[d + 3] = this.data[s + 3];
      }
    }
    return out;
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(this.width, x + w), y1 = Math.min(this.height, y + h);
    for (let j = y0; j < y1; j++) this.data.fill(0, (j * this.width + x0) * 4, (j * this.width + x1) * 4);
  }

  /** Writes `src` at (x, y) as is (no compositing), like putImageData. */
  put(src: Raster, x: number, y: number): void {
    for (let j = 0; j < src.height; j++) {
      const dy = y + j;
      if (dy < 0 || dy >= this.height) continue;
      const x0 = Math.max(0, -x), x1 = Math.min(src.width, this.width - x);
      if (x1 <= x0) continue;
      this.data.set(src.data.subarray((j * src.width + x0) * 4, (j * src.width + x1) * 4), (dy * this.width + x + x0) * 4);
    }
  }

  /** Blends one pixel over pixel `d` of this raster (source-over). */
  private blend(d: number, s: Uint8ClampedArray, i: number): void {
    const sa = s[i + 3];
    if (!sa) return;
    const px = this.data;
    const da = px[d + 3];
    if (sa === 255 || !da) {
      px[d] = s[i], px[d + 1] = s[i + 1], px[d + 2] = s[i + 2], px[d + 3] = sa;
      return;
    }
    const a = sa / 255, b = (da / 255) * (1 - a), out = a + b;
    // A Uint8ClampedArray rounds what it is given.
    px[d] = (s[i] * a + px[d] * b) / out;
    px[d + 1] = (s[i + 1] * a + px[d + 1] * b) / out;
    px[d + 2] = (s[i + 2] * a + px[d + 2] * b) / out;
    px[d + 3] = out * 255;
  }

  /**
   * Draws the rect `from` of `src` through `m` (source pixel coords to this
   * raster's), nearest neighbour, source-over; only inside `clip` if given.
   */
  draw(src: Raster, from: Rect, m: Matrix, clip?: Rect): void {
    const inv = invert(m);
    if (!inv) return;
    const sx0 = Math.max(0, from.x), sy0 = Math.max(0, from.y);
    const sx1 = Math.min(src.width, from.x + from.w), sy1 = Math.min(src.height, from.y + from.h);
    if (sx1 <= sx0 || sy1 <= sy0) return;
    const corners = [apply(m, sx0, sy0), apply(m, sx1, sy0), apply(m, sx0, sy1), apply(m, sx1, sy1)];
    let x0 = Math.floor(Math.min(...corners.map((p) => p[0]))), x1 = Math.ceil(Math.max(...corners.map((p) => p[0])));
    let y0 = Math.floor(Math.min(...corners.map((p) => p[1]))), y1 = Math.ceil(Math.max(...corners.map((p) => p[1])));
    x0 = Math.max(x0, 0, clip ? clip.x : 0), y0 = Math.max(y0, 0, clip ? clip.y : 0);
    x1 = Math.min(x1, this.width, clip ? clip.x + clip.w : Infinity), y1 = Math.min(y1, this.height, clip ? clip.y + clip.h : Infinity);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const [u, v] = apply(inv, x + 0.5, y + 0.5);
        if (u < sx0 || u >= sx1 || v < sy0 || v >= sy1) continue;
        this.blend((y * this.width + x) * 4, src.data, (Math.floor(v + SNAP) * src.width + Math.floor(u + SNAP)) * 4);
      }
    }
  }

  /**
   * Erases the part of the rect inside a shape, anti-aliased like a canvas
   * fill: `inside(x, y)` tests a point (rect coords, from its corner). A pixel
   * keeps the part of its alpha its area outside the shape is worth
   * (SUPER x SUPER samples where the pixel's corners and centre disagree).
   */
  erase(rect: Rect, inside: (x: number, y: number) => boolean): void {
    const n = SUPER, step = 1 / n;
    for (let j = 0; j < rect.h; j++) {
      const y = rect.y + j;
      if (y < 0 || y >= this.height) continue;
      for (let i = 0; i < rect.w; i++) {
        const x = rect.x + i;
        if (x < 0 || x >= this.width) continue;
        const d = (y * this.width + x) * 4;
        if (!this.data[d + 3]) continue;
        const probes = [inside(i + 0.5, j + 0.5), inside(i, j), inside(i + 1, j), inside(i, j + 1), inside(i + 1, j + 1)];
        let covered: number;
        if (probes.every((p) => p)) covered = 1;
        else if (!probes.some((p) => p)) covered = 0;
        else {
          let hits = 0;
          for (let sy = 0; sy < n; sy++) for (let sx = 0; sx < n; sx++) if (inside(i + (sx + 0.5) * step, j + (sy + 0.5) * step)) hits++;
          covered = hits / (n * n);
        }
        if (covered >= 1) this.data.fill(0, d, d + 4);
        else if (covered > 0) this.data[d + 3] = this.data[d + 3] * (1 - covered);
      }
    }
  }

  /**
   * Rounds the colours of the partly transparent pixels as a canvas does
   * (it keeps them premultiplied by alpha): what its PNG export gives back.
   * Fully transparent pixels become 0, 0, 0, 0.
   */
  premultiplyRound(): void {
    const px = this.data;
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3];
      if (!a) px[i] = px[i + 1] = px[i + 2] = 0;
      else if (a < 255) {
        for (let k = 0; k < 3; k++) px[i + k] = Math.floor((Math.floor((px[i + k] * a) / 255 + 0.5) * 255) / a + 0.5);
      }
    }
  }

  /** Whether every pixel is transparent. */
  isBlank(): boolean {
    for (let i = 3; i < this.data.length; i += 4) if (this.data[i]) return false;
    return true;
  }
}
