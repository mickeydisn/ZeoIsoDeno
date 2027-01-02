/// <reference lib="dom" />
/** BlockMap, fourth layer: everything drawn on the canvas, blocks then filters then overlays. */
import { itemColor } from "@iso-engine/generator/map/viewer/paint.ts";
import { BLOCK } from "@iso-engine/generator/map/viewer/view.ts";
import type { WorldTransform } from "../worldView.ts";
import type { MapBlock } from "./blockTypes.ts";
import { BlockLines } from "./blockLines.ts";

const LINE = "rgba(70,70,70,.75)",
  LINE_MAJOR = "rgba(40,40,40,.85)",
  LINE_LIGHT = "rgba(225,225,225,.55)";
/** Width in CSS pixels of a drawn height line, and of the lighter line on its left: 4 px in all. */
const CONTOUR_PX = 2;
/** Steep: a red line of STEEP_PX on the border and a black one of STEEP_LIGHT_PX above it (css/mapView.css .swatch-steep). */
const STEEP_LINE = "#dd2222",
  STEEP_LIGHT = "#000000",
  STEEP_PX = 2,
  STEEP_LIGHT_PX = 1;
/** Tile grid: from this many CSS pixels per sample, a gray line on the left and the bottom of each tile. */
const GRID_MIN_CELL = 8;
const GRID_COLOR = "rgba(110,110,110,.75)";
const CHUNK_COLOR = "rgba(255,255,255,.28)";

export abstract class BlockDraw<X = null> extends BlockLines<X> {
  // ---------- drawing ----------

  /** A rectangle of world tiles on screen, rounded like the blocks so that lines fall on tile borders. */
  rect(
    t: WorldTransform,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): [number, number, number, number] {
    const a = Math.round(t.sx(x0)), b = Math.round(t.sy(y0));
    return [a, b, Math.round(t.sx(x1)) - a, Math.round(t.sy(y1)) - b];
  }

  /** The blocks of the current pixel size on screen, with their rectangle and CSS pixels per sample. */
  protected *onScreen(
    t: WorldTransform,
  ): Generator<
    { b: MapBlock<X>; x: number; y: number; w: number; h: number; k: number }
  > {
    for (const b of this.blocks.values()) {
      if (b.step !== this.step) continue;
      const span = BLOCK * b.step;
      const [x, y, w, h] = this.rect(
        t,
        b.bx * span,
        b.by * span,
        (b.bx + 1) * span,
        (b.by + 1) * span,
      );
      if (x + w < 0 || y + h < 0 || x > t.w || y > t.h) continue;
      yield { b, x, y, w, h, k: w / BLOCK };
    }
  }

  protected drawMap(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const step = this.step, f = this.filters;
    // Blocks of another pixel size first, under the current ones.
    const blocks = [...this.blocks.values()].sort((a, b) =>
      (a.step === step ? 1 : 0) - (b.step === step ? 1 : 0)
    );
    ctx.imageSmoothingEnabled = false;
    for (const b of blocks) {
      const span = BLOCK * b.step;
      const [x, y, w, h] = this.rect(
        t,
        b.bx * span,
        b.by * span,
        (b.bx + 1) * span,
        (b.by + 1) * span,
      );
      if (x + w < 0 || y + h < 0 || x > t.w || y > t.h) continue;
      this.ensurePainted(b);
      ctx.drawImage(b.canvas, x, y, w, h);
    }
    if (f.grid) this.drawGrid(ctx, t);
    if (f.contour) this.drawContours(ctx, t, f.contourSmooth);
    if (f.steep) this.drawSteep(ctx, t);
    this.drawArea(ctx, t);
    const conf = this.conf;
    if (conf && f.chunks) this.drawChunks(ctx, t, conf.world.chunkSize);
    if (f.items) this.drawItems(ctx, t);
    if (this.hooks.draw) {
      ctx.save();
      this.hooks.draw(ctx, t);
      ctx.restore();
    }
    this.drawPinAndHover(ctx, t);
  }

  /** Tiles bigger than GRID_MIN_CELL: a gray line on the left and the bottom of each tile, on the loaded blocks only. */
  protected drawGrid(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const step = this.step;
    if (t.ppt * step <= GRID_MIN_CELL) return;
    ctx.save();
    ctx.beginPath();
    let any = false;
    for (const { x, y, w, h } of this.onScreen(t)) {
      ctx.rect(x, y, w, h);
      any = true;
    }
    if (any) {
      ctx.clip();
      ctx.fillStyle = GRID_COLOR;
      // Left edge of each tile column.
      for (
        let w = Math.floor(t.wx(0) / step) * step;
        w <= t.wx(t.w);
        w += step
      ) ctx.fillRect(Math.round(t.sx(w)), 0, 1, t.h);
      // Bottom edge of each tile row: the last pixel row above the next tile.
      for (
        let w = Math.floor(t.wy(0) / step) * step + step;
        w <= t.wy(t.h) + step;
        w += step
      ) ctx.fillRect(0, Math.round(t.sy(w)) - 1, t.w, 1);
    }
    ctx.restore();
  }

  /** Height lines (smooth curves, or tile borders when zoomed in): a gray line of CONTOUR_PX with a lighter one on its left. */
  protected drawContours(
    ctx: CanvasRenderingContext2D,
    t: WorldTransform,
    smooth: boolean,
  ): void {
    for (const { b, x, y, k } of this.onScreen(t)) {
      if (!smooth && !this.edgeMode(b)) continue;
      const { minor, major } = smooth ? this.contoursOf(b) : this.edgesOf(b);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      const lw = CONTOUR_PX / k;
      ctx.lineWidth = lw;
      ctx.translate(-lw, 0);
      ctx.strokeStyle = LINE_LIGHT;
      ctx.stroke(minor);
      ctx.stroke(major);
      ctx.translate(lw, 0);
      ctx.strokeStyle = LINE;
      ctx.stroke(minor);
      ctx.strokeStyle = LINE_MAJOR;
      ctx.stroke(major);
      ctx.restore();
    }
  }

  /** Steep borders, zoomed in: red on the border, black just above it. */
  protected drawSteep(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    for (const { b, x, y, k } of this.onScreen(t)) {
      if (!this.edgeMode(b)) continue;
      const path = this.steepOf(b);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      ctx.lineWidth = STEEP_PX / k;
      ctx.strokeStyle = STEEP_LINE;
      ctx.stroke(path);
      ctx.translate(0, -(STEEP_PX + STEEP_LIGHT_PX) / 2 / k);
      ctx.lineWidth = STEEP_LIGHT_PX / k;
      ctx.strokeStyle = STEEP_LIGHT;
      ctx.stroke(path);
      ctx.restore();
    }
  }

  /** The loaded area, dashed, when it is smaller than the screen. */
  protected drawArea(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const size = this.hooks.area?.() ?? 0;
    if (size <= 0) return;
    const { x: cx, y: cy } = this.view.centre;
    const half = (size * this.step) / 2;
    const ax0 = t.sx(cx - half),
      ax1 = t.sx(cx + half),
      ay0 = t.sy(cy - half),
      ay1 = t.sy(cy + half);
    if (ax0 <= 0 && ay0 <= 0 && ax1 >= t.w && ay1 >= t.h) return;
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,.25)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(ax0) + 0.5,
      Math.round(ay0) + 0.5,
      Math.round(ax1 - ax0),
      Math.round(ay1 - ay0),
    );
    ctx.restore();
  }

  protected drawChunks(
    ctx: CanvasRenderingContext2D,
    t: WorldTransform,
    cs: number,
  ): void {
    if (cs * t.ppt < 6) return;
    ctx.save();
    ctx.strokeStyle = CHUNK_COLOR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let w = Math.ceil(t.wx(0) / cs) * cs; w <= t.wx(t.w); w += cs) {
      const X = Math.round(t.sx(w)) + 0.5;
      ctx.moveTo(X, 0);
      ctx.lineTo(X, t.h);
    }
    for (let w = Math.ceil(t.wy(0) / cs) * cs; w <= t.wy(t.h); w += cs) {
      const Y = Math.round(t.sy(w)) + 0.5;
      ctx.moveTo(0, Y);
      ctx.lineTo(t.w, Y);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** A dot on each sample with a generated item, coloured by the item, once a sample is 5 CSS pixels or more. */
  protected drawItems(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const step = this.step, cell = t.ppt * step;
    if (cell < 5) return;
    const rad = Math.max(1.5, cell * 0.22);
    ctx.save();
    ctx.strokeStyle = "rgba(0,0,0,.55)";
    ctx.lineWidth = 1;
    for (const { b } of this.onScreen(t)) {
      const span = BLOCK * step, wx0 = b.bx * span, wy0 = b.by * span;
      const c0 = Math.max(0, Math.floor((t.wx(0) - wx0) / step)),
        c1 = Math.min(BLOCK - 1, Math.floor((t.wx(t.w) - wx0) / step));
      const r0 = Math.max(0, Math.floor((t.wy(0) - wy0) / step)),
        r1 = Math.min(BLOCK - 1, Math.floor((t.wy(t.h) - wy0) / step));
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const it = b.region.item[row * BLOCK + col];
          if (it < 0) continue;
          const key = b.conf.items.items[it]?.key;
          if (!key) continue;
          const c = itemColor(key);
          ctx.fillStyle = `rgb(${c.map(Math.round).join(",")})`;
          ctx.beginPath();
          ctx.arc(
            t.sx(wx0 + (col + 0.5) * step),
            t.sy(wy0 + (row + 0.5) * step),
            rad,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  protected drawPinAndHover(
    ctx: CanvasRenderingContext2D,
    t: WorldTransform,
  ): void {
    const step = this.step, cell = t.ppt * step;
    const p = this.pinned;
    if (p) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        t.sx(p.x + step / 2),
        t.sy(p.y + step / 2),
        Math.max(6, cell),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    if (this.hover) {
      const hx = Math.floor(this.hover.x / step) * step,
        hy = Math.floor(this.hover.y / step) * step;
      const s = Math.max(cell, 3);
      ctx.strokeStyle = "rgba(255,255,255,.8)";
      ctx.lineWidth = 1;
      ctx.strokeRect(
        t.sx(hx + step / 2) - s / 2,
        t.sy(hy + step / 2) - s / 2,
        s,
        s,
      );
    }
  }
}
