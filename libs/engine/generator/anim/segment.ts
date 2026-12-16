/**
 * Finds the body parts of every cell of a sheet, by maths only:
 *
 *  1. colour: the distance (colourDist) of each pixel to the seeds of each
 *     part; a pixel can be a part when it is within the part's tolerance;
 *  2. body box: the box of the pixels whose closest part counts for it
 *     (inBox: not a weapon or an effect), cut at 0.5% / 99.5% so a stray
 *     pixel does not stretch it. 0 is the top of the head, 1 the soles;
 *  3. place: a pixel takes the closest part whose band holds its height in
 *     the body box and whose directions hold the cell's row (the navy of the
 *     gloves and of the boots, the greys of the shirt and of the pants);
 *  4. inside: parts inside another one (the eyes in the face) keep only the
 *     small blobs of their colour mostly surrounded by that part;
 *  5. smooth: a majority filter gives stray pixels the part around them;
 *     then specks (blobs of a part smaller than `speckle`, mostly
 *     surrounded by other parts) join the closest part around them, and
 *     gaps (opaque blobs of no part up to `gaps` pixels) are filled from
 *     their edges with the closest part beside each pixel;
 *  6. edges: the anti-aliased rim of a part (half transparent, its colour
 *     mixed with the background) joins the part beside it.
 *
 * Pure (no DOM): runs in the browser and in the Deno tests.
 */
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_DIRS_ANIM } from "../../../../iso-config/Constant.ts";
import { hexToLab, L_WEIGHT } from "./color.ts";
import type { BodyBox, CellInfo, Segmentation, Variant } from "./types.ts";

export interface SheetImage {
  width: number;
  height: number;
  /** RGBA, straight alpha. */
  data: Uint8ClampedArray;
}

/** Cell size and grid of a sheet: anim cells, or the whole image when it is smaller than a cell. */
export function sheetGrid(width: number, height: number, cellW = ASSET_CELL_W, cellH = ASSET_CELL_H) {
  const cw = width < cellW ? width : cellW;
  const ch = height < cellH ? height : cellH;
  return { cellW: cw, cellH: ch, cols: Math.max(1, Math.floor(width / cw)), rows: Math.max(1, Math.floor(height / ch)) };
}

/** The row of a cell -> its direction (rows repeat every 8). */
export const rowDir = (row: number) => ASSET_DIRS_ANIM[row % ASSET_DIRS_ANIM.length];

/** Where `share` of the values of a histogram is reached, from the start. */
function histAt(hist: Uint32Array, total: number, share: number): number {
  const goal = Math.max(1, Math.ceil(total * share));
  let sum = 0;
  for (let i = 0; i < hist.length; i++) {
    sum += hist[i];
    if (sum >= goal) return i;
  }
  return hist.length - 1;
}

/** Robust box of a set of pixels from their row and column histograms (cut at `cut` on each side). */
export function histBox(rows: Uint32Array, cols: Uint32Array, total: number, cut = 0.005): BodyBox | null {
  if (!total) return null;
  return {
    top: histAt(rows, total, cut),
    bottom: histAt(rows, total, 1 - cut) + 1,
    left: histAt(cols, total, cut),
    right: histAt(cols, total, 1 - cut) + 1,
  };
}

interface PreparedPart {
  seeds: Float32Array;
  tol: number;
  band: [number, number];
  dirs: Set<string> | null;
  inside: number;
  maxArea: number;
  inBox: boolean;
}

function prepare(v: Variant): PreparedPart[] {
  return v.parts.map((p) => {
    const seeds = new Float32Array(p.rule.seeds.length * 3);
    p.rule.seeds.forEach((hex, i) => seeds.set(hexToLab(hex), i * 3));
    return {
      seeds,
      tol: p.rule.tol,
      band: p.rule.band,
      dirs: p.rule.dirs.length ? new Set(p.rule.dirs) : null,
      inside: p.rule.inside ? v.parts.findIndex((q) => q.id === p.rule.inside) : -1,
      maxArea: p.rule.maxArea,
      inBox: p.rule.inBox,
    };
  });
}

const W2 = L_WEIGHT * L_WEIGHT;

/** Smallest colourDist (x100) from the pixel to a seed. */
function seedDist(seeds: Float32Array, L: number, a: number, b: number): number {
  let best = Infinity;
  for (let s = 0; s < seeds.length; s += 3) {
    const dL = L - seeds[s], da = a - seeds[s + 1], db = b - seeds[s + 2];
    const d = dL * dL * W2 + da * da + db * db;
    if (d < best) best = d;
  }
  return Math.sqrt(best) * 100;
}

/**
 * The parts of every pixel of `img`. `lab` is labImage(img.data) (kept by
 * the caller: it does not change with the variant).
 */
export function segmentSheet(img: SheetImage, lab: Float32Array, v: Variant): Segmentation {
  const { width, height, data } = img;
  const { cellW, cellH, cols, rows } = sheetGrid(width, height);
  const parts = prepare(v);
  const P = parts.length;
  const labels = new Uint8Array(width * height);
  const cells: CellInfo[] = [];
  const alphaMin = v.style.alphaMin;

  // Per cell buffers, reused.
  const n = cellW * cellH;
  const dist = new Float32Array(n * Math.max(1, P));
  const opaque = new Uint8Array(n);
  const local = new Uint8Array(n);
  const edge = new Uint8Array(n);
  const rowHist = new Uint32Array(cellH), colHist = new Uint32Array(cellW);
  const allRows = new Uint32Array(cellH), allCols = new Uint32Array(cellW);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = col * cellW, y0 = row * cellH;
      const dir = rowDir(row);
      rowHist.fill(0), colHist.fill(0), allRows.fill(0), allCols.fill(0), local.fill(0);
      let inBox = 0, any = 0;

      // 1. colour distances; 2. body box.
      for (let ly = 0; ly < cellH; ly++) {
        for (let lx = 0; lx < cellW; lx++) {
          const k = ly * cellW + lx;
          const p = (y0 + ly) * width + x0 + lx;
          opaque[k] = data[p * 4 + 3] >= alphaMin ? 1 : 0;
          if (!opaque[k]) continue;
          any++, allRows[ly]++, allCols[lx]++;
          const L = lab[p * 3], a = lab[p * 3 + 1], b = lab[p * 3 + 2];
          let best = -1, bestD = Infinity;
          for (let i = 0; i < P; i++) {
            const d = seedDist(parts[i].seeds, L, a, b);
            dist[k * P + i] = d;
            if (d <= parts[i].tol && d < bestD) bestD = d, best = i;
          }
          if (best >= 0 && parts[best].inBox) inBox++, rowHist[ly]++, colHist[lx]++;
        }
      }
      const box = histBox(rowHist, colHist, inBox) ?? histBox(allRows, allCols, any);
      cells.push({ col, row, dir, x: x0, y: y0, box });
      if (!box || !P) continue;

      const span = Math.max(1, box.bottom - box.top);
      const allowed = parts.map((pt) => !pt.dirs || pt.dirs.has(dir));
      const inBand = (i: number, ly: number) => {
        const t = (ly + 0.5 - box.top) / span;
        return t >= parts[i].band[0] && t <= parts[i].band[1];
      };

      // 3. closest part allowed here.
      for (let ly = 0; ly < cellH; ly++) {
        for (let lx = 0; lx < cellW; lx++) {
          const k = ly * cellW + lx;
          if (!opaque[k]) continue;
          let best = -1, bestD = Infinity;
          for (let i = 0; i < P; i++) {
            if (parts[i].inside >= 0 || !allowed[i] || !inBand(i, ly)) continue;
            const d = dist[k * P + i];
            if (d <= parts[i].tol && d < bestD) bestD = d, best = i;
          }
          local[k] = best + 1;
        }
      }

      // 4. parts inside another one.
      for (let i = 0; i < P; i++) {
        const host = parts[i].inside;
        if (host < 0 || !allowed[i]) continue;
        findInside(local, opaque, dist, P, i, host, cellW, cellH, parts[i], inBand);
      }

      // 5. majority filter.
      const keep = parts.map((pt) => pt.inside >= 0);
      for (let pass = 0; pass < v.style.smooth; pass++) smoothLabels(local, opaque, cellW, cellH, keep);
      if (v.style.speckle) despeckle(local, opaque, dist, P, cellW, cellH, keep, v.style.speckle);
      if (v.style.gaps) fillGaps(local, opaque, dist, P, cellW, cellH, keep, v.style.gaps);

      // 6. edges: half-transparent pixels of no part go with the part beside them.
      for (let ly = 0; ly < cellH; ly++) {
        for (let lx = 0; lx < cellW; lx++) edge[ly * cellW + lx] = data[((y0 + ly) * width + x0 + lx) * 4 + 3];
      }
      for (let pass = 0; pass < 2; pass++) absorbEdges(local, edge, cellW, cellH);

      for (let ly = 0; ly < cellH; ly++) {
        labels.set(local.subarray(ly * cellW, (ly + 1) * cellW), (y0 + ly) * width + x0);
      }
    }
  }

  const counts = new Array(P + 1).fill(0);
  for (let p = 0; p < labels.length; p++) if (data[p * 4 + 3] >= alphaMin) counts[labels[p]]++;
  return { width, height, cellW, cellH, labels, cells, counts };
}

/**
 * Part `i` lies inside part `host`: its candidates are the pixels of its
 * colour that are not the host; each 4-connected blob of them no larger
 * than maxArea, whose border touches the host for 55% or more, becomes `i`.
 */
function findInside(
  local: Uint8Array,
  opaque: Uint8Array,
  dist: Float32Array,
  P: number,
  i: number,
  host: number,
  w: number,
  h: number,
  part: PreparedPart,
  inBand: (i: number, ly: number) => boolean,
): void {
  const n = w * h;
  const cand = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    if (opaque[k] && local[k] !== host + 1 && dist[k * P + i] <= part.tol && inBand(i, (k / w) | 0)) cand[k] = 1;
  }
  const seen = new Uint8Array(n);
  const stack: number[] = [];
  const blob: number[] = [];
  for (let start = 0; start < n; start++) {
    if (!cand[start] || seen[start]) continue;
    blob.length = 0;
    stack.push(start);
    seen[start] = 1;
    let border = 0, hostBorder = 0;
    while (stack.length) {
      const k = stack.pop()!;
      blob.push(k);
      const x = k % w, y = (k / w) | 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
          border++;
          continue;
        }
        const nk = ny * w + nx;
        if (cand[nk]) {
          if (!seen[nk]) seen[nk] = 1, stack.push(nk);
        } else {
          border++;
          if (local[nk] === host + 1) hostBorder++;
        }
      }
    }
    if (blob.length <= part.maxArea && border > 0 && hostBorder / border >= 0.55) {
      for (const k of blob) local[k] = i + 1;
    }
  }
}

/**
 * One pass: each half-transparent pixel (0 < alpha < 255) of no part takes
 * the part most of its labelled 8 neighbours have. The anti-aliased edge of
 * a part (its colour mixed with the background, so near no seed) then
 * recolours, moves and hides with it. Opaque pixels of no part stay so: an
 * unknown region keeps its colours.
 */
export function absorbEdges(local: Uint8Array, alpha: Uint8Array, w: number, h: number): void {
  const src = local.slice();
  const tally = new Uint16Array(256);
  const seen: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (src[k] || !alpha[k] || alpha[k] === 255) continue;
      seen.length = 0;
      let top = 0, topN = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const l = src[ny * w + nx];
          if (!l) continue;
          if (!tally[l]) seen.push(l);
          if (++tally[l] > topN) topN = tally[l], top = l;
        }
      }
      for (const l of seen) tally[l] = 0;
      if (top) local[k] = top;
    }
  }
}

/**
 * One pass of a majority filter on the labels of the opaque pixels: a pixel
 * takes the label most of its 8 neighbours share (5 of them for a pixel of
 * no part, 6 otherwise, so thin parts such as a stick stay). Labels of
 * `keep` parts (the inside ones: small on purpose) are neither changed nor
 * spread.
 */
export function smoothLabels(local: Uint8Array, opaque: Uint8Array, w: number, h: number, keep: boolean[]): void {
  const src = local.slice();
  const tally = new Uint8Array(256);
  const seen: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      const own = src[k];
      if (!opaque[k] || (own > 0 && keep[own - 1])) continue;
      seen.length = 0;
      let top = 0, topN = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nk = k + dy * w + dx;
          if (!opaque[nk]) continue;
          const l = src[nk];
          if (l > 0 && keep[l - 1]) continue;
          if (!tally[l]) seen.push(l);
          const c = ++tally[l];
          if (c > topN) topN = c, top = l;
        }
      }
      for (const l of seen) tally[l] = 0;
      if (top !== own && top > 0 && topN >= (own === 0 ? 5 : 6)) local[k] = top;
    }
  }
}

const NEIGHBOURS_8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

/**
 * The 8-connected blobs of equal label among the opaque pixels, one at a
 * time: `visit(label, pixels)`.
 */
function eachBlob(local: Uint8Array, opaque: Uint8Array, w: number, h: number, visit: (label: number, blob: number[]) => void): void {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (!opaque[start] || seen[start]) continue;
    const label = local[start];
    const blob: number[] = [];
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const k = stack.pop()!;
      blob.push(k);
      const x = k % w, y = (k / w) | 0;
      for (const [dx, dy] of NEIGHBOURS_8) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nk = ny * w + nx;
        if (!seen[nk] && opaque[nk] && local[nk] === label) seen[nk] = 1, stack.push(nk);
      }
    }
    visit(label, blob);
  }
}

/**
 * Blobs of a part smaller than `min` pixels, whose border is mostly other
 * parts (not the background: a spark of an effect stays), take the part
 * around them whose seeds are the closest to their colours. Inside parts
 * (`keep`) are small on purpose and stay.
 */
export function despeckle(
  local: Uint8Array,
  opaque: Uint8Array,
  dist: Float32Array,
  P: number,
  w: number,
  h: number,
  keep: boolean[],
  min: number,
): void {
  const blobs: [number, number[]][] = [];
  eachBlob(local, opaque, w, h, (label, blob) => {
    if (label && !keep[label - 1] && blob.length < min) blobs.push([label, blob]);
  });
  const near = new Set<number>();
  for (const [label, blob] of blobs) {
    near.clear();
    let border = 0, parts = 0;
    for (const k of blob) {
      const x = k % w, y = (k / w) | 0;
      for (const [dx, dy] of NEIGHBOURS_8) {
        const nx = x + dx, ny = y + dy;
        const nk = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && local[nk] === label) continue;
        border++;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || !opaque[nk]) continue;
        const l = local[nk];
        if (l && !keep[l - 1]) parts++, near.add(l);
      }
    }
    if (!near.size || parts * 2 < border) continue;
    let best = 0, bestD = Infinity;
    for (const l of near) {
      let d = 0;
      for (const k of blob) d += dist[k * P + l - 1];
      if (d < bestD) bestD = d, best = l;
    }
    for (const k of blob) local[k] = best;
  }
}

/**
 * Opaque blobs of no part, up to `max` pixels, are filled from their edge
 * inwards: each pixel takes, among the parts of its labelled neighbours,
 * the one whose seeds are the closest to its colour. Larger blobs stay
 * (an unknown object keeps its colours).
 */
export function fillGaps(
  local: Uint8Array,
  opaque: Uint8Array,
  dist: Float32Array,
  P: number,
  w: number,
  h: number,
  keep: boolean[],
  max: number,
): void {
  const gaps: number[][] = [];
  eachBlob(local, opaque, w, h, (label, blob) => {
    if (!label && blob.length <= max) gaps.push(blob);
  });
  for (let blob of gaps) {
    while (blob.length) {
      const next: number[] = [];
      const set: [number, number][] = [];
      for (const k of blob) {
        const x = k % w, y = (k / w) | 0;
        let best = 0, bestD = Infinity;
        for (const [dx, dy] of NEIGHBOURS_8) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const l = local[ny * w + nx];
          if (!l || keep[l - 1]) continue;
          const d = dist[k * P + l - 1];
          if (d < bestD) bestD = d, best = l;
        }
        if (best) set.push([k, best]);
        else next.push(k);
      }
      if (!set.length) break;
      for (const [k, l] of set) local[k] = l;
      blob = next;
    }
  }
}
