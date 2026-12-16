/**
 * Denoise of a reference sheet before its parts are found and recoloured,
 * by maths only (alpha is kept as it is):
 *
 *  1. crisp edges: a pixel whose colour is a blend of the two colours on
 *     each side of it (the soft seam between the orange jacket and the grey
 *     shirt, brown: near no part, or near the wrong one) takes the colour of
 *     the closer side. Seams of 1 or 2 pixels, in 4 axes;
 *  2. flatten: each pixel becomes the mean of itself and its 8 neighbours
 *     of a close colour (within `denoise`), twice: the grain of a face goes,
 *     its edges stay;
 *  3. palette: optionally every pixel takes the closest of `colours`
 *     k-means colours of the sheet.
 *
 * Pure (no DOM): runs in the browser and in the Deno tests.
 */
import { L_WEIGHT, labToRgbInto } from "./color.ts";
import type { SheetImage } from "./segment.ts";
import type { Style } from "./types.ts";

/** Alpha from which a pixel is a solid colour (crisp and flatten only read and change those). */
export const SOLID_ALPHA = 250;

export type CleanOptions = Pick<Style, "crisp" | "denoise" | "colours" | "alphaMin">;

/** True when cleanSheet changes nothing. */
export const cleanIsOff = (o: CleanOptions) => !o.crisp && !o.denoise && !o.colours;

/** What the cleaned sheet depends on. */
export const cleanKey = (o: CleanOptions) => cleanIsOff(o) ? "" : `${o.crisp}|${o.denoise}|${o.colours}|${o.alphaMin}`;

const W2 = L_WEIGHT * L_WEIGHT;

/** Squared colourDist / 100² of two lab triplets. */
function d2(lab: Float32Array, i: number, j: number): number {
  const dL = lab[i] - lab[j], da = lab[i + 1] - lab[j + 1], db = lab[i + 2] - lab[j + 2];
  return dL * dL * W2 + da * da + db * db;
}

/** Axes and distances of the seams: [dx, dy] steps 1 and 2 away. */
const AXES = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;

/**
 * 1. The blend pixels of a seam take the closer side. `min` (colourDist x100)
 * is the least contrast of the two sides for a seam to count.
 */
export function crispEdges(lab: Float32Array, solid: Uint8Array, w: number, h: number, min: number): number {
  const src = lab.slice();
  const minD2 = (min / 100) ** 2;
  let changed = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!solid[k]) continue;
      const P = k * 3;
      let bestAB = 0, from = -1;
      for (const [ax, ay] of AXES) {
        for (let d = 1; d <= 2; d++) {
          const x1 = x - ax * d, y1 = y - ay * d, x2 = x + ax * d, y2 = y + ay * d;
          if (x1 < 0 || x2 < 0 || x1 >= w || x2 >= w || y1 < 0 || y2 < 0 || y1 >= h || y2 >= h) continue;
          const ka = y1 * w + x1, kb = y2 * w + x2;
          if (!solid[ka] || !solid[kb]) continue;
          const A = ka * 3, B = kb * 3;
          const ab = d2(src, A, B);
          if (ab < minD2 || ab <= bestAB) continue;
          // Where P falls on A -> B (weighted space) and how far from that line.
          const eL = (src[B] - src[A]) * W2, ea = src[B + 1] - src[A + 1], eb = src[B + 2] - src[A + 2];
          const t = ((src[P] - src[A]) * eL + (src[P + 1] - src[A + 1]) * ea + (src[P + 2] - src[A + 2]) * eb) / ab;
          if (t < 0.12 || t > 0.88) continue;
          const rL = src[P] - (src[A] + t * (src[B] - src[A]));
          const ra = src[P + 1] - (src[A + 1] + t * ea);
          const rb = src[P + 2] - (src[A + 2] + t * eb);
          const r2 = rL * rL * W2 + ra * ra + rb * rb;
          // Close to the line: a mix of A and B, not a colour of its own (a dark line, an eye).
          if (r2 > ab * 0.1) continue;
          bestAB = ab;
          from = t < 0.5 ? A : B;
        }
      }
      if (from >= 0) {
        lab[P] = src[from], lab[P + 1] = src[from + 1], lab[P + 2] = src[from + 2];
        changed++;
      }
    }
  }
  return changed;
}

/** 2. One pass of the edge keeping mean: neighbours within `tol` (colourDist x100) only. */
export function flatten(lab: Float32Array, solid: Uint8Array, w: number, h: number, tol: number): void {
  const src = lab.slice();
  const tol2 = (tol / 100) ** 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!solid[k]) continue;
      const P = k * 3;
      let L = 0, a = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const nk = ny * w + nx;
          if (!solid[nk] || d2(src, P, nk * 3) > tol2) continue;
          L += src[nk * 3], a += src[nk * 3 + 1], b += src[nk * 3 + 2], n++;
        }
      }
      lab[P] = L / n, lab[P + 1] = a / n, lab[P + 2] = b / n;
    }
  }
}

/** Small seeded generator (mulberry32). */
export function rng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * k-means (k-means++ start, seeded) of the colours of `pixels` (indexes in
 * `lab`), in the colourDist space. Returns the centres (OKLab, 3 per colour)
 * and, for every sample, its centre.
 */
export function kmeansLab(lab: Float32Array, pixels: ArrayLike<number>, k: number, seed = 7, sampleSize = 24000) {
  const random = rng(seed);
  const n = Math.min(sampleSize, pixels.length);
  const sample = new Int32Array(n);
  for (let i = 0; i < n; i++) sample[i] = pixels[n === pixels.length ? i : Math.floor(random() * pixels.length)];
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = sample[i];
    pts[i * 3] = lab[p * 3] * L_WEIGHT, pts[i * 3 + 1] = lab[p * 3 + 1], pts[i * 3 + 2] = lab[p * 3 + 2];
  }
  const dist = (i: number, c: Float32Array, j: number) => {
    const a = pts[i * 3] - c[j * 3], b = pts[i * 3 + 1] - c[j * 3 + 1], e = pts[i * 3 + 2] - c[j * 3 + 2];
    return a * a + b * b + e * e;
  };
  k = Math.max(0, Math.min(k, n));
  const cent = new Float32Array(k * 3);
  const near = new Float32Array(n).fill(Infinity);
  let pick = Math.floor(random() * n);
  for (let j = 0; j < k; j++) {
    cent.set(pts.subarray(pick * 3, pick * 3 + 3), j * 3);
    let total = 0;
    for (let i = 0; i < n; i++) {
      near[i] = Math.min(near[i], dist(i, cent, j));
      total += near[i];
    }
    let r = random() * total;
    pick = n - 1;
    for (let i = 0; i < n; i++) {
      r -= near[i];
      if (r <= 0) {
        pick = i;
        break;
      }
    }
  }
  const assign = new Int32Array(n);
  for (let iter = 0; iter < 16 && k; iter++) {
    let moved = 0;
    for (let i = 0; i < n; i++) {
      let best = 0, bestD = Infinity;
      for (let j = 0; j < k; j++) {
        const d = dist(i, cent, j);
        if (d < bestD) bestD = d, best = j;
      }
      if (assign[i] !== best) moved++;
      assign[i] = best;
    }
    const sum = new Float64Array(k * 4);
    for (let i = 0; i < n; i++) {
      const j = assign[i];
      sum[j * 4] += pts[i * 3], sum[j * 4 + 1] += pts[i * 3 + 1], sum[j * 4 + 2] += pts[i * 3 + 2], sum[j * 4 + 3]++;
    }
    for (let j = 0; j < k; j++) {
      if (sum[j * 4 + 3]) for (let c = 0; c < 3; c++) cent[j * 3 + c] = sum[j * 4 + c] / sum[j * 4 + 3];
    }
    if (!moved && iter) break;
  }
  // Back to OKLab.
  for (let j = 0; j < k; j++) cent[j * 3] /= L_WEIGHT;
  return { centres: cent, k, sample, assign };
}

/** 3. Every listed pixel takes the closest centre. */
export function snapToPalette(lab: Float32Array, pixels: ArrayLike<number>, centres: Float32Array): void {
  const k = centres.length / 3;
  for (let i = 0; i < pixels.length; i++) {
    const P = pixels[i] * 3;
    let best = 0, bestD = Infinity;
    for (let j = 0; j < k; j++) {
      const dL = lab[P] - centres[j * 3], da = lab[P + 1] - centres[j * 3 + 1], db = lab[P + 2] - centres[j * 3 + 2];
      const d = dL * dL * W2 + da * da + db * db;
      if (d < bestD) bestD = d, best = j;
    }
    lab[P] = centres[best * 3], lab[P + 1] = centres[best * 3 + 1], lab[P + 2] = centres[best * 3 + 2];
  }
}

/**
 * The cleaned copy of a sheet and its OKLab (the input is not changed; it is
 * returned as it is when every step is off). The whole sheet at once: only
 * solid pixels are read, so the transparent gaps keep the cells apart.
 */
export function cleanSheet(img: SheetImage, lab: Float32Array, o: CleanOptions): { img: SheetImage; lab: Float32Array } {
  if (cleanIsOff(o)) return { img, lab };
  const { width: w, height: h, data } = img;
  const n = w * h;
  const out = lab.slice();
  const solid = new Uint8Array(n);
  const visible: number[] = [];
  for (let p = 0; p < n; p++) {
    if (data[p * 4 + 3] >= SOLID_ALPHA) solid[p] = 1;
    if (data[p * 4 + 3] >= o.alphaMin) visible.push(p);
  }
  if (o.crisp) crispEdges(out, solid, w, h, o.crisp);
  if (o.denoise) for (let pass = 0; pass < 2; pass++) flatten(out, solid, w, h, o.denoise);
  if (o.colours) {
    const solidList: number[] = [];
    for (let p = 0; p < n; p++) if (solid[p]) solidList.push(p);
    const { centres } = kmeansLab(out, solidList, o.colours, 11);
    snapToPalette(out, visible, centres);
  }
  const pixels = new Uint8ClampedArray(data);
  for (const p of visible) {
    // Unchanged pixels keep their exact bytes (no round trip through OKLab).
    if (out[p * 3] === lab[p * 3] && out[p * 3 + 1] === lab[p * 3 + 1] && out[p * 3 + 2] === lab[p * 3 + 2]) continue;
    labToRgbInto(out[p * 3], out[p * 3 + 1], out[p * 3 + 2], pixels, p * 4);
  }
  return { img: { width: w, height: h, data: pixels }, lab: out };
}
