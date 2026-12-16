/**
 * Clean-up of a rendered cell, after the modifier (recolour, moves, hidden
 * parts) and before the style passes (pixelate, posterize, outline).
 *
 * Moving, scaling or recolouring parts leaves artefacts the reference sheet
 * did not have: cracks between parts that moved apart, crumbs of a part cut
 * by a resize, and lone pixels that got the look of another part (a pixel
 * of the seam taken by the wrong part). Each fix only touches what the
 * modifier changed (pixels that differ from the reference, and a margin
 * around them), and keeps what the reference itself had there: an
 * unchanged sheet comes out unchanged, and the eyes, sparks and thin
 * lines of the reference stay.
 *
 *  1. bridge: a transparent crack, at most `bridge` px across, between
 *     opaque pixels (left/right or up/down), where the reference was
 *     opaque, takes the colour of its closer side;
 *  2. islands: opaque blobs (8-connected) of at most `islands` px are
 *     removed, unless the reference had the same lone blob there;
 *  3. stray: crumbs of colour (blobs of at most `islands` px, unlike the
 *     one colour around them, by more than `stray`) take that colour,
 *     unless the reference had the same contrast there.
 *
 * Pure (no DOM).
 */
import { colourDist, rgbToLabInto } from "./color.ts";
import type { Style } from "./types.ts";

export type TidyOptions = Pick<Style, "bridge" | "islands" | "stray">;

/** Alpha from which a pixel counts as opaque. */
const OPAQUE = 128;
/** A channel moving more than this: the modifier changed the pixel. */
const CHANGED = 2;

export const tidyIsOff = (o: TidyOptions): boolean => !o.bridge && !o.islands && !o.stray;

/**
 * Pixels the modifier changed (`out` differs from `ref`), grown by `margin`
 * px. Null when none changed.
 */
export function changedMask(out: Uint8ClampedArray, ref: Uint8ClampedArray, w: number, h: number, margin: number): Uint8Array | null {
  let mask = new Uint8Array(w * h);
  let any = false;
  for (let k = 0, o = 0; k < mask.length; k++, o += 4) {
    if (
      Math.abs(out[o + 3] - ref[o + 3]) > CHANGED ||
      (out[o + 3] && (Math.abs(out[o] - ref[o]) > CHANGED || Math.abs(out[o + 1] - ref[o + 1]) > CHANGED || Math.abs(out[o + 2] - ref[o + 2]) > CHANGED))
    ) mask[k] = 1, any = true;
  }
  if (!any) return null;
  for (let i = 0; i < margin; i++) {
    const next = mask.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        if (mask[k]) continue;
        if ((x > 0 && mask[k - 1]) || (x < w - 1 && mask[k + 1]) || (y > 0 && mask[k - w]) || (y < h - 1 && mask[k + w])) next[k] = 1;
      }
    }
    mask = next;
  }
  return mask;
}

/** 1. Cracks up to `max` px across, where the reference was opaque, take the colour of their closer side. */
export function bridgeCracks(out: Uint8ClampedArray, ref: Uint8ClampedArray, w: number, h: number, max: number, touched: Uint8Array): number {
  if (max <= 0) return 0;
  const src = out.slice();
  const solid = (k: number) => src[k * 4 + 3] >= OPAQUE;
  /** Steps from (x, y) along (dx, dy) to the first opaque pixel, 0 when none within `max`. */
  const reach = (x: number, y: number, dx: number, dy: number) => {
    for (let i = 1; i <= max; i++) {
      const nx = x + dx * i, ny = y + dy * i;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return 0;
      if (solid(ny * w + nx)) return i;
    }
    return 0;
  };
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!touched[k] || solid(k) || ref[k * 4 + 3] < OPAQUE) continue;
      let from = -1;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const a = reach(x, y, -dx, -dy), b = a && reach(x, y, dx, dy);
        // The crack: a + b - 1 transparent pixels across.
        if (!a || !b || a + b - 1 > max) continue;
        from = a <= b ? (y - dy * a) * w + x - dx * a : (y + dy * b) * w + x + dx * b;
        break;
      }
      if (from < 0) continue;
      out.set(src.subarray(from * 4, from * 4 + 3), k * 4);
      out[k * 4 + 3] = 255;
      n++;
    }
  }
  return n;
}

/** 8-connected blobs of the pixels `on` (labels from 1, and their sizes; sizes stop counting past `cap`). */
function blobs(on: (k: number) => boolean, w: number, h: number): { id: Int32Array; size: number[] } {
  const id = new Int32Array(w * h);
  const size = [0];
  const stack: number[] = [];
  for (let s = 0; s < id.length; s++) {
    if (id[s] || !on(s)) continue;
    const label = size.length;
    let count = 0;
    id[s] = label;
    stack.push(s);
    while (stack.length) {
      const k = stack.pop()!;
      count++;
      const x = k % w, y = (k / w) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const nk = ny * w + nx;
          if (!id[nk] && on(nk)) id[nk] = label, stack.push(nk);
        }
      }
    }
    size.push(count);
  }
  return { id, size };
}

/** 2. Removes the blobs of at most `max` px the modifier made (the reference had no lone blob there). */
export function removeIslands(out: Uint8ClampedArray, ref: Uint8ClampedArray, w: number, h: number, max: number, touched: Uint8Array): number {
  if (max <= 0) return 0;
  const mine = blobs((k) => out[k * 4 + 3] > 0, w, h);
  let theirs: ReturnType<typeof blobs> | null = null;
  const pixels = new Map<number, number[]>();
  for (let k = 0; k < mine.id.length; k++) {
    const b = mine.id[k];
    if (b && mine.size[b] <= max) {
      const list = pixels.get(b);
      if (list) list.push(k);
      else pixels.set(b, [k]);
    }
  }
  let n = 0;
  for (const list of pixels.values()) {
    if (!list.some((k) => touched[k])) continue;
    // Kept when the reference had it: the same pixels, as a lone blob too (a spark, a stray hair).
    theirs ??= blobs((k) => ref[k * 4 + 3] > 0, w, h);
    const t = theirs;
    if (list.every((k) => t.id[k] && t.size[t.id[k]] <= max)) continue;
    for (const k of list) out[k * 4 + 3] = 0;
    n += list.length;
  }
  return n;
}

/** OKLab of the pixels `on` (others left at 0). */
function labOf(data: Uint8ClampedArray, on: (k: number) => boolean): Float32Array {
  const lab = new Float32Array((data.length >> 2) * 3);
  for (let k = 0; k < data.length >> 2; k++) if (on(k)) rgbToLabInto(data[k * 4], data[k * 4 + 1], data[k * 4 + 2], lab, k * 3);
  return lab;
}

const dist = (lab: Float32Array, a: number, b: number) =>
  colourDist(lab[a * 3], lab[a * 3 + 1], lab[a * 3 + 2], lab[b * 3], lab[b * 3 + 1], lab[b * 3 + 2]);

/** Mean OKLab distance, in `lab`, between the pixels `a` and the pixels `b`. */
function meanDist(lab: Float32Array, a: number[], b: number[]): number {
  const m = (list: number[], c: number) => list.reduce((s, k) => s + lab[k * 3 + c], 0) / list.length;
  return colourDist(m(a, 0), m(a, 1), m(a, 2), m(b, 0), m(b, 1), m(b, 2));
}

const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/**
 * 3. Crumbs of colour: blobs of at most `max` opaque pixels of one colour
 * (within `tol` of the first), inside one other colour (most of their
 * border within `tol` of each other, little of it transparent), take the
 * mean colour of that border. Unless the reference had the same contrast
 * there: then it is a detail of the sheet (an eye, a rivet) and it stays.
 */
export function fixStrays(out: Uint8ClampedArray, ref: Uint8ClampedArray, w: number, h: number, tol: number, max: number, touched: Uint8Array): number {
  if (tol <= 0 || max <= 0) return 0;
  const solid = (k: number) => out[k * 4 + 3] >= OPAQUE;
  const lab = labOf(out, solid);
  let refLab: Float32Array | null = null;
  const done = new Uint8Array(w * h);
  const inBlob = new Uint8Array(w * h);
  const at = (k: number, dx: number, dy: number) => {
    const x = (k % w) + dx, y = ((k / w) | 0) + dy;
    return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
  };
  let n = 0;
  for (let s = 0; s < done.length; s++) {
    if (done[s] || !touched[s] || !solid(s)) continue;
    // The blob of the colour of s, given up past max pixels.
    const blob = [s];
    inBlob[s] = 1;
    for (let i = 0; i < blob.length && blob.length <= max; i++) {
      for (const [dx, dy] of N8) {
        const q = at(blob[i], dx, dy);
        if (q < 0 || inBlob[q] || !solid(q) || dist(lab, s, q) > tol) continue;
        inBlob[q] = 1;
        blob.push(q);
      }
    }
    const small = blob.length <= max;
    if (small) for (const k of blob) done[k] = 1;
    else done[s] = 1;
    // Its border: opaque pixels around it, and the transparent ones.
    const border: number[] = [];
    let open = 0;
    if (small) {
      const seen = new Set<number>();
      for (const k of blob) {
        for (const [dx, dy] of N8) {
          const q = at(k, dx, dy);
          if (q < 0) open++;
          else if (!inBlob[q] && !seen.has(q)) {
            seen.add(q);
            if (solid(q)) border.push(q);
            else open++;
          }
        }
      }
    }
    for (const k of blob) inBlob[k] = 0;
    if (!small || border.length < 3 || open * 3 > border.length) continue;
    // The colour most of the border shares.
    let best = -1, support: number[] = [];
    for (const a of border) {
      const near = border.filter((b) => dist(lab, a, b) <= tol);
      if (near.length > support.length) best = a, support = near;
    }
    if (best < 0 || support.length * 5 < border.length * 3) continue;
    // A contrast the reference had: a detail, kept.
    if (blob.every((k) => ref[k * 4 + 3] >= OPAQUE) && support.every((k) => ref[k * 4 + 3] >= OPAQUE)) {
      refLab ??= labOf(ref, (k) => ref[k * 4 + 3] >= OPAQUE);
      if (meanDist(refLab, blob, support) > tol) continue;
    }
    let r = 0, g = 0, b = 0;
    for (const q of support) r += out[q * 4], g += out[q * 4 + 1], b += out[q * 4 + 2];
    for (const k of blob) {
      out[k * 4] = r / support.length, out[k * 4 + 1] = g / support.length, out[k * 4 + 2] = b / support.length;
      lab[k * 3] = lab[best * 3], lab[k * 3 + 1] = lab[best * 3 + 1], lab[k * 3 + 2] = lab[best * 3 + 2];
    }
    n += blob.length;
  }
  return n;
}

/**
 * Cleans the cell `out` (w x h RGBA, in place) against `ref`, the same
 * cell of the (denoised) reference sheet. Returns the pixels changed.
 */
export function tidyCell(out: Uint8ClampedArray, ref: Uint8ClampedArray, w: number, h: number, o: TidyOptions): number {
  if (tidyIsOff(o)) return 0;
  const touched = changedMask(out, ref, w, h, Math.max(1, o.bridge) + 1);
  if (!touched) return 0;
  return bridgeCracks(out, ref, w, h, o.bridge, touched) +
    removeIslands(out, ref, w, h, o.islands, touched) +
    fixStrays(out, ref, w, h, o.stray, o.islands, touched);
}
