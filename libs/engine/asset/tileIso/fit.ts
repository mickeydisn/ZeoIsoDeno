/**
 * Auto fit: where the pixels of a cell are, and the scale and shift that put
 * them on the form (tileIsoConfig.ts FitMode). Pure (no DOM): the apps pass
 * the RGBA pixels of the cell as it is before the params being fitted.
 *
 * A placement is how both apps draw a cell: a pixel p of the cell before it
 * goes to C + offset + scale * (p - C), C the cell centre.
 */
import { FIT, type FitMode, type TileIsoForm, TILE_ISO } from "./tileIsoConfig.ts";
import { bottomChain, formDraw, type Pt } from "../../iso/tileOutline.ts";
import { round2 } from "../../core/num.ts";

export interface Placement {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface Box {
  x0: number;
  y0: number;
  /** Exclusive: one past the last pixel. */
  x1: number;
  y1: number;
}

/** Where the pixels of a cell are. */
export interface PixelStats {
  /** Every pixel. */
  box: Box;
  /** The lowest cluster: the columns of the bottom band holding the lowest pixel. */
  cluster: Box;
  /** The lowest pixels: the last FIT.edgePx rows of the cluster (the front corner, the feet). */
  bottom: Box;
}

/** Pixel stats of an RGBA buffer `w` x `h`; null when it has no pixel. */
export function pixelStats(rgba: ArrayLike<number>, w: number, h: number, opt: Partial<typeof FIT> = {}): PixelStats | null {
  const { alphaMin, bandPx, gapPx, edgePx } = { ...FIT, ...opt };
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] < alphaMin) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  // Columns with a pixel in the bottom band, grouped into runs.
  const top = Math.max(y0, y1 - bandPx + 1);
  const used: boolean[] = new Array(w).fill(false);
  let lowestX = -1;
  for (let y = top; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (rgba[(y * w + x) * 4 + 3] < alphaMin) continue;
      used[x] = true;
      if (y === y1 && lowestX < 0) lowestX = x;
    }
  }
  let cx0 = lowestX, cx1 = lowestX;
  for (let x = lowestX - 1, gap = 0; x >= x0 && gap <= gapPx; x--) {
    if (!used[x]) gap++;
    else {
      cx0 = x;
      gap = 0;
    }
  }
  for (let x = lowestX + 1, gap = 0; x <= x1 && gap <= gapPx; x++) {
    if (!used[x]) gap++;
    else {
      cx1 = x;
      gap = 0;
    }
  }
  let cy0 = y1;
  for (let y = top; y <= y1 && cy0 === y1; y++) {
    for (let x = cx0; x <= cx1; x++) {
      if (rgba[(y * w + x) * 4 + 3] >= alphaMin) {
        cy0 = y;
        break;
      }
    }
  }
  let bx0 = cx1, bx1 = cx0;
  const by0 = Math.max(cy0, y1 - edgePx + 1);
  for (let y = by0; y <= y1; y++) {
    for (let x = cx0; x <= cx1; x++) {
      if (rgba[(y * w + x) * 4 + 3] < alphaMin) continue;
      if (x < bx0) bx0 = x;
      if (x > bx1) bx1 = x;
    }
  }
  return {
    box: { x0, y0, x1: x1 + 1, y1: y1 + 1 },
    cluster: { x0: cx0, y0: cy0, x1: cx1 + 1, y1: y1 + 1 },
    bottom: { x0: bx0, y0: by0, x1: bx1 + 1, y1: y1 + 1 },
  };
}

/**
 * The stats of several cells drawn over each other (the frames of one
 * direction of an animation): one placement for all of them, so the
 * animation does not jitter.
 */
export function mergeStats(list: PixelStats[]): PixelStats | null {
  if (!list.length) return null;
  const union = (boxes: Box[]): Box => ({
    x0: Math.min(...boxes.map((b) => b.x0)),
    y0: Math.min(...boxes.map((b) => b.y0)),
    x1: Math.max(...boxes.map((b) => b.x1)),
    y1: Math.max(...boxes.map((b) => b.y1)),
  });
  return {
    box: union(list.map((s) => s.box)),
    cluster: union(list.map((s) => s.cluster)),
    bottom: union(list.map((s) => s.bottom)),
  };
}

/** Targets of a form in a cell: the centre of its base, its lowest point, its outline's width. */
export function formTargets(form: TileIsoForm, dir?: string): { centre: Pt; lowest: Pt; width: number } {
  const draw = formDraw(form, dir);
  const chain = bottomChain(draw.base.length > 2 ? draw.base : draw.hull);
  const maxY = Math.max(...chain.map((p) => p.y));
  const low = chain.filter((p) => p.y > maxY - 0.5);
  const lowest = { x: low.reduce((s, p) => s + p.x, 0) / low.length, y: maxY };
  const xs = draw.hull.map((p) => p.x);
  return { centre: draw.centre, lowest, width: Math.max(...xs) - Math.min(...xs) };
}

const C = { x: TILE_ISO.cellW / 2, y: TILE_ISO.cellH / 2 };

/** The offset that sends pixel point `p` to `target` at `scale`. */
function shiftTo(p: Pt, target: Pt, scale: number): Placement {
  return {
    scale,
    offsetX: Math.round(target.x - C.x - scale * (p.x - C.x)),
    offsetY: Math.round(target.y - C.y - scale * (p.y - C.y)),
  };
}

/** The scale `mode` gives these pixels on `form` (the current one when the mode only shifts). */
export function fitScale(mode: FitMode, stats: PixelStats, form: TileIsoForm, dir: string | undefined, current: number): number {
  if (mode !== "shape") return current;
  const width = stats.box.x1 - stats.box.x0;
  const target = formTargets(form, dir).width;
  if (width <= 0 || target <= 0) return current;
  return Math.min(FIT.maxScale, Math.max(FIT.minScale, round2(target / width)));
}

/**
 * The placement that fits pixels `stats` on `form` in the cell of `dir`
 * (`scale`: from fitScale, or one shared by the row).
 */
export function fitPlacement(mode: FitMode, stats: PixelStats, form: TileIsoForm, dir: string | undefined, scale: number): Placement {
  const t = formTargets(form, dir);
  if (mode === "cluster") {
    const c = stats.cluster;
    return shiftTo({ x: (c.x0 + c.x1) / 2, y: c.y1 }, t.centre, scale);
  }
  const b = stats.bottom;
  return shiftTo({ x: (b.x0 + b.x1) / 2, y: b.y1 }, t.lowest, scale);
}

/** The middle of the scales (the row keeps one scale for all its directions). */
export function medianScale(scales: number[]): number {
  const s = [...scales].sort((a, b) => a - b);
  if (!s.length) return 1;
  return s.length % 2 ? s[(s.length - 1) / 2] : round2((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
}
