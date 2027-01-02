/// <reference lib="dom" />
/** BlockMap, third layer: the height lines and steep borders of a block as paths (zoomed in). */
import { BLOCK } from "@iso-engine/generator/map/viewer/view.ts";
import type { MapBlock } from "./blockTypes.ts";
import { BlockPaint } from "./blockPaint.ts";
import { blockKey } from "./blockQueue.ts";

export abstract class BlockLines<X = null> extends BlockPaint<X> {
  // ---------- lines ----------

  /** The blocks on the right, below and below-right of a block (the cells of its last column and row read them). */
  protected neighbours(
    b: MapBlock<X>,
  ): [
    MapBlock<X> | undefined,
    MapBlock<X> | undefined,
    MapBlock<X> | undefined,
  ] {
    return [
      this.blocks.get(blockKey(b.step, b.bx + 1, b.by)),
      this.blocks.get(blockKey(b.step, b.bx, b.by + 1)),
      this.blocks.get(blockKey(b.step, b.bx + 1, b.by + 1)),
    ];
  }

  /** Smooth height lines of a block (marching squares on its blurred levels), in block samples. */
  protected contoursOf(b: MapBlock<X>): { minor: Path2D; major: Path2D } {
    const n = this.filters.contourStep;
    const [right, down, diag] = this.neighbours(b);
    const key = [
      n,
      this.dataKey(b),
      ...[right, down, diag].map((x) => this.dataKey(x)),
    ].join("|");
    if (b.contours?.key === key) return b.contours;
    const own = this.levelsOf(b, true);
    const r = right && this.levelsOf(right, true),
      d = down && this.levelsOf(down, true),
      g = diag && this.levelsOf(diag, true);
    const at = (col: number, row: number): number => {
      if (col < BLOCK && row < BLOCK) return own[row * BLOCK + col];
      if (row < BLOCK) return r ? r[row * BLOCK] : NaN;
      if (col < BLOCK) return d ? d[col] : NaN;
      return g ? g[0] : NaN;
    };
    const minor = new Path2D(), major = new Path2D();
    const pts: number[] = [];
    for (let row = 0; row < BLOCK; row++) {
      for (let col = 0; col < BLOCK; col++) {
        const a = at(col, row),
          bb = at(col + 1, row),
          c = at(col + 1, row + 1),
          dd = at(col, row + 1);
        if (Number.isNaN(a + bb + c + dd)) continue;
        const lo = Math.min(a, bb, c, dd), hi = Math.max(a, bb, c, dd);
        for (let k = Math.floor(lo / n) + 1; k * n <= hi; k++) {
          const t = k * n;
          pts.length = 0;
          // Crossings on the edges, in order: top, right, bottom, left (sample centres at +0.5).
          if ((a >= t) !== (bb >= t)) {
            pts.push(col + 0.5 + (t - a) / (bb - a), row + 0.5);
          }
          if ((bb >= t) !== (c >= t)) {
            pts.push(col + 1.5, row + 0.5 + (t - bb) / (c - bb));
          }
          if ((dd >= t) !== (c >= t)) {
            pts.push(col + 0.5 + (t - dd) / (c - dd), row + 1.5);
          }
          if ((a >= t) !== (dd >= t)) {
            pts.push(col + 0.5, row + 0.5 + (t - a) / (dd - a));
          }
          const path = k % 5 === 0 ? major : minor;
          for (let p = 0; p + 3 < pts.length; p += 4) {
            path.moveTo(pts[p], pts[p + 1]);
            path.lineTo(pts[p + 2], pts[p + 3]);
          }
        }
      }
    }
    b.contours = { key, minor, major };
    return b.contours;
  }

  /** Stepped height lines on the tile borders (zoomed in): a segment between two neighbour samples whose bands differ. */
  protected edgesOf(b: MapBlock<X>): { minor: Path2D; major: Path2D } {
    const n = this.filters.contourStep;
    const [right, down] = this.neighbours(b);
    const key = [
      n,
      this.dataKey(b),
      ...[right, down].map((x) => this.dataKey(x)),
    ].join("|");
    if (b.edges?.key === key) return b.edges;
    const own = this.levelsOf(b, false);
    const r = right && this.levelsOf(right, false),
      d = down && this.levelsOf(down, false);
    const minor = new Path2D(), major = new Path2D();
    // A border between bands p and q: on a 5th line when one of the levels it crosses is.
    const add = (
      p: number,
      q: number,
      x0: number,
      y0: number,
      x1: number,
      y1: number,
    ) => {
      if (p === q) return;
      let isMajor = false;
      for (let k = Math.min(p, q) + 1; k <= Math.max(p, q) && !isMajor; k++) {
        isMajor = k % 5 === 0;
      }
      const path = isMajor ? major : minor;
      path.moveTo(x0, y0);
      path.lineTo(x1, y1);
    };
    for (let row = 0; row < BLOCK; row++) {
      for (let col = 0; col < BLOCK; col++) {
        const v = Math.floor(own[row * BLOCK + col] / n);
        const rv = col + 1 < BLOCK
          ? own[row * BLOCK + col + 1]
          : r
          ? r[row * BLOCK]
          : NaN;
        const dv = row + 1 < BLOCK
          ? own[(row + 1) * BLOCK + col]
          : d
          ? d[col]
          : NaN;
        if (!Number.isNaN(rv)) {
          add(v, Math.floor(rv / n), col + 1, row, col + 1, row + 1);
        }
        if (!Number.isNaN(dv)) {
          add(v, Math.floor(dv / n), col, row + 1, col + 1, row + 1);
        }
      }
    }
    b.edges = { key, minor, major };
    return b.edges;
  }

  /** Steep borders (zoomed in): a segment between two neighbour samples whose levels differ by more than steepDiff per tile. */
  protected steepOf(b: MapBlock<X>): Path2D {
    const max = this.filters.steepDiff * b.step;
    const [right, down] = this.neighbours(b);
    const key = [
      max,
      this.dataKey(b),
      ...[right, down].map((x) => this.dataKey(x)),
    ].join("|");
    if (b.steep?.key === key) return b.steep.path;
    const own = this.levelsOf(b, false);
    const r = right && this.levelsOf(right, false),
      d = down && this.levelsOf(down, false);
    const path = new Path2D();
    for (let row = 0; row < BLOCK; row++) {
      for (let col = 0; col < BLOCK; col++) {
        const v = own[row * BLOCK + col];
        const rv = col + 1 < BLOCK
          ? own[row * BLOCK + col + 1]
          : r
          ? r[row * BLOCK]
          : NaN;
        const dv = row + 1 < BLOCK
          ? own[(row + 1) * BLOCK + col]
          : d
          ? d[col]
          : NaN;
        if (Math.abs(rv - v) > max) {
          path.moveTo(col + 1, row);
          path.lineTo(col + 1, row + 1);
        }
        if (Math.abs(dv - v) > max) {
          path.moveTo(col, row + 1);
          path.lineTo(col + 1, row + 1);
        }
      }
    }
    b.steep = { key, path };
    return path;
  }
}
