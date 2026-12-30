/// <reference lib="dom" />
/** BlockMap, second layer: the pixels of a block (layer colours, height lines and steep borders when zoomed out). */
import { paintLayer } from "@iso-engine/generator/map/viewer/paint.ts";
import { BLOCK } from "@iso-engine/generator/map/viewer/view.ts";
import type { MapBlock } from "./blockTypes.ts";
import { BlockQueue } from "./blockQueue.ts";

/**
 * Height lines, engraved: a gray line with a lighter gray one on its left
 * side. Painted into the pixels: [gray, alpha] mixed into the map colour;
 * every 5th line is darker. Drawn as lines: the CSS colours below.
 */
const CONTOUR_LINE = [80, 0.55] as const;
const CONTOUR_LINE_MAJOR = [50, 0.7] as const;
const CONTOUR_LIGHT = [215, 0.45] as const;
/** Blur radius in samples of the smooth height lines (box blur, twice). */
const SMOOTH_RADIUS = 2;
/** From this many CSS pixels per sample, height lines and steep borders follow the tile borders instead of filling tiles. */
const EDGE_MIN_CELL = 6;
const STEEP_LINE_RGBA = [0xdd, 0x22, 0x22, 0.85] as const,
  STEEP_LIGHT_RGBA = [0, 0, 0, 0.7] as const;

export abstract class BlockPaint<X = null> extends BlockQueue<X> {
  // ---------- pixels ----------

  protected dataKey(b: MapBlock<X> | undefined): string | number {
    return b ? this.hooks.dataKey?.(b) ?? 0 : "-";
  }

  /** Lines of a block follow the tile borders: its samples are big enough on screen. */
  protected edgeMode(b: MapBlock<X>): boolean {
    return this.view.transform.ppt * b.step >= EDGE_MIN_CELL;
  }

  protected ensurePainted(b: MapBlock<X>): void {
    const f = this.filters, layer = this.hooks.layer();
    const pixelLines = f.contour && !f.contourSmooth && !this.edgeMode(b);
    const pixelSteep = f.steep && !this.edgeMode(b);
    const key = [
      layer.key,
      f.shade,
      pixelLines && f.contourStep,
      pixelSteep && f.steepDiff,
      this.dataKey(b),
      this.hooks.paintKey?.(b) ?? "",
    ].join("|");
    if (b.painted === key) return;
    b.painted = key;
    const img = new ImageData(BLOCK, BLOCK);
    const px = img.data;
    paintLayer(
      b.region,
      b.conf,
      layer,
      f,
      px,
      this.hooks.paintStats?.(b) ?? b.region,
    );
    this.hooks.paint?.(b, px);
    if (pixelLines) this.paintContours(b, px);
    if (pixelSteep) this.paintSteep(b, px);
    b.canvas.getContext("2d")!.putImageData(img, 0, 0);
  }

  /** The levels of a block's samples (the app's when it has some), blurred when smooth. */
  protected levelsOf(b: MapBlock<X>, smooth: boolean): Float32Array {
    const key = `${smooth}|${this.dataKey(b)}`;
    if (b.levels?.key === key) return b.levels.data;
    const data = Float32Array.from(b.region.fields.lvl);
    this.hooks.levels?.(b, data);
    if (smooth) {
      for (let pass = 0; pass < 2; pass++) {
        boxBlur(data, BLOCK, SMOOTH_RADIUS);
      }
    }
    b.levels = { key, data };
    return data;
  }

  /**
   * Height lines, one per sample (zoomed out): a sample is on a line when its
   * band (level / contourStep) differs from the band of the sample on its
   * right or below it. The line is gray and the sample left of it lighter
   * gray, so the line looks engraved.
   */
  protected paintContours(b: MapBlock<X>, px: Uint8ClampedArray): void {
    const n = this.filters.contourStep, lvl = this.levelsOf(b, false);
    const band = new Int32Array(BLOCK * BLOCK);
    for (let i = 0; i < band.length; i++) band[i] = Math.floor(lvl[i] / n);
    // 0 = none, 1 = line, 2 = every 5th line.
    const mark = new Uint8Array(BLOCK * BLOCK);
    for (let row = 0; row < BLOCK; row++) {
      for (let col = 0; col < BLOCK; col++) {
        const i = row * BLOCK + col, v = band[i];
        let line = -Infinity;
        if (col + 1 < BLOCK && band[i + 1] !== v) {
          line = Math.max(v, band[i + 1]);
        }
        if (row + 1 < BLOCK && band[i + BLOCK] !== v) {
          line = Math.max(line, v, band[i + BLOCK]);
        }
        if (line !== -Infinity) mark[i] = line % 5 === 0 ? 2 : 1;
      }
    }
    for (let i = 0; i < mark.length; i++) {
      if (mark[i]) {
        gray(px, i, mark[i] === 2 ? CONTOUR_LINE_MAJOR : CONTOUR_LINE);
      } else if ((i % BLOCK) + 1 < BLOCK && mark[i + 1]) {
        gray(px, i, CONTOUR_LIGHT);
      }
    }
  }

  /**
   * Steep, one per sample (zoomed out): a sample whose level differs from the
   * sample on its right or below it by more than steepDiff per tile is red,
   * the sample above it black.
   */
  protected paintSteep(b: MapBlock<X>, px: Uint8ClampedArray): void {
    const lvl = this.levelsOf(b, false), max = this.filters.steepDiff * b.step;
    const mark = new Uint8Array(BLOCK * BLOCK);
    for (let i = 0; i < mark.length; i++) {
      const col = i % BLOCK;
      if (
        (col + 1 < BLOCK && Math.abs(lvl[i + 1] - lvl[i]) > max) ||
        (i + BLOCK < mark.length && Math.abs(lvl[i + BLOCK] - lvl[i]) > max)
      ) mark[i] = 1;
    }
    for (let i = 0; i < mark.length; i++) {
      if (mark[i]) rgbMix(px, i, STEEP_LINE_RGBA);
      else if (i + BLOCK < mark.length && mark[i + BLOCK]) {
        rgbMix(px, i, STEEP_LIGHT_RGBA);
      }
    }
  }
}

/** Box blur of a size × size grid in place (rows, then columns), edges clamped. */
function boxBlur(a: Float32Array, size: number, r: number): void {
  const line = new Float32Array(size);
  const run = (
    get: (j: number) => number,
    set: (j: number, v: number) => void,
  ) => {
    for (let j = 0; j < size; j++) line[j] = get(j);
    for (let j = 0; j < size; j++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) {
        sum += line[Math.min(size - 1, Math.max(0, j + k))];
      }
      set(j, sum / (2 * r + 1));
    }
  };
  for (let row = 0; row < size; row++) {
    run((j) => a[row * size + j], (j, v) => (a[row * size + j] = v));
  }
  for (let col = 0; col < size; col++) {
    run((j) => a[j * size + col], (j, v) => (a[j * size + col] = v));
  }
}

/** Mixes a colour ([r, g, b, alpha]) into pixel i. */
export function rgbMix(
  px: Uint8ClampedArray,
  i: number,
  [r, g, b, a]: readonly [number, number, number, number],
): void {
  px[i * 4] = px[i * 4] * (1 - a) + r * a;
  px[i * 4 + 1] = px[i * 4 + 1] * (1 - a) + g * a;
  px[i * 4 + 2] = px[i * 4 + 2] * (1 - a) + b * a;
}

/** Mixes a gray ([level, alpha]) into pixel i. */
function gray(
  px: Uint8ClampedArray,
  i: number,
  [g, a]: readonly [number, number],
): void {
  for (let c = 0; c < 3; c++) px[i * 4 + c] = px[i * 4 + c] * (1 - a) + g * a;
}
