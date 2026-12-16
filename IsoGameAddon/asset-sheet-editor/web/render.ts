/// <reference lib="dom" />
/**
 * Draws the cells of a sheet with their modifiers (model.ts effectiveMods).
 * A cell shows its layers (model.ts cellLayers: its own source cell, or the
 * cells copied / merged into it), each drawn as below, bottom to top.
 * Each layer (192x224) is cut from the source, then: shift and scale around
 * its centre, horizontal flip, colours, and last the mirror of one half
 * onto the other (cut at the cell centre). Nothing leaves its cell. Then
 * the row's tile iso mask erases its part of the cell (it is saved too).
 * Guides (grid, the game's tile, the row's form, selection) are for the stage only.
 */
import {
  CELL_H,
  CELL_W,
  cellLayers,
  colDir,
  combineMods,
  effectiveMods,
  hasColour,
  isDefaultMods,
  parseKey,
  sheetGrid,
} from "../../lib/engine/asset/sheet/model.ts";
import { adjustColours } from "../../lib/engine/asset/sheet/pixels.ts";
import type { PixelStats } from "../../lib/engine/asset/tileIso/fit.ts";
import type { TileIsoConf } from "../../lib/engine/asset/tileIso/model.ts";
import { applyTileIsoMask, cellPixelStats, drawTileIsoGuide } from "../../lib/web/tileIso/tileIsoDraw.ts";
import type { CellPos, Mods, SheetMods } from "./types.ts";

export const GUIDE = {
  grid: "rgba(243,239,228,.18)",
  row: "rgba(226,165,58,.55)",
  cell: "#e2a53a",
  moved: "rgba(120,156,214,.9)",
  drop: "rgba(255,200,0,.9)",
  merge: "rgba(0,220,100,.95)",
} as const;

export type Source = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

export interface Guides {
  grid: boolean;
  /** The game's tile (blue). */
  tiles: boolean;
  /** Each row's form (red) and its mask. */
  form: boolean;
  /** The tile iso of a row. */
  tileOf: (row: number) => TileIsoConf;
  selected: CellPos | null;
  /** Cells whose content was moved ("row:col"): a mark in their corner. */
  moved?: ReadonlySet<string>;
  /** The cell under a Shift+drag, and whether the drop merges. */
  drop?: (CellPos & { merge: boolean }) | null;
}

export class CellRenderer {
  private readonly a = document.createElement("canvas");
  private readonly b = document.createElement("canvas");

  constructor() {
    for (const c of [this.a, this.b]) {
      c.width = CELL_W;
      c.height = CELL_H;
    }
  }

  /** Cell (row, col) of `source` with its modifiers and layers, drawn at (x, y) of `out` (cleared first). */
  drawCell(out: CanvasRenderingContext2D, source: Source, mods: SheetMods | undefined, row: number, col: number, x: number, y: number): void {
    const m = effectiveMods(mods, row, col);
    out.save();
    out.imageSmoothingEnabled = false;
    out.clearRect(x, y, CELL_W, CELL_H);
    for (const layer of cellLayers(mods, row, col)) {
      const [fr, fc] = parseKey(layer.from);
      out.drawImage(this.paint(source, isDefaultMods(layer.mods) ? m : combineMods(m, layer.mods), fr, fc), x, y);
    }
    out.restore();
    applyTileIsoMask(out, x, y, mods?.tiles?.[String(row)], colDir(col));
  }

  /**
   * Where the pixels of cell (row, col) are before its shift and uniform
   * scale (flip, scale X / Y, layers applied; no mask): what the auto fit places.
   */
  cellStats(source: Source, mods: SheetMods | undefined, row: number, col: number): PixelStats | null {
    const m = effectiveMods(mods, row, col);
    const bare: SheetMods = {
      sheet: { ...m, offsetX: 0, offsetY: 0, scale: 1 },
      rows: {},
      cells: {},
      layers: mods?.layers ?? {},
      tiles: {},
    };
    const c = document.createElement("canvas");
    c.width = CELL_W;
    c.height = CELL_H;
    this.drawCell(c.getContext("2d", { willReadFrequently: true })!, source, bare, row, col, 0, 0);
    return cellPixelStats(c);
  }

  /** Whether cell (row, col) shows any pixel. */
  isBlank(source: Source, mods: SheetMods | undefined, row: number, col: number): boolean {
    const layers = cellLayers(mods, row, col);
    if (!layers.length) return true;
    const c = document.createElement("canvas");
    c.width = CELL_W;
    c.height = CELL_H;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    this.drawCell(g, source, mods, row, col, 0, 0);
    const px = g.getImageData(0, 0, CELL_W, CELL_H).data;
    for (let i = 3; i < px.length; i += 4) if (px[i]) return false;
    return true;
  }

  /** Source cell (row, col) with modifiers `m`, on one of the work canvases. */
  private paint(source: Source, m: Mods, row: number, col: number): HTMLCanvasElement {
    const a = this.a.getContext("2d", { willReadFrequently: true })!;
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.clearRect(0, 0, CELL_W, CELL_H);
    a.imageSmoothingEnabled = false;
    a.translate(CELL_W / 2 + m.offsetX, CELL_H / 2 + m.offsetY);
    a.scale(m.scale * m.scaleX * (m.flipH ? -1 : 1), m.scale * m.scaleY);
    a.drawImage(source, col * CELL_W, row * CELL_H, CELL_W, CELL_H, -CELL_W / 2, -CELL_H / 2, CELL_W, CELL_H);
    a.setTransform(1, 0, 0, 1, 0, 0);
    if (hasColour(m)) {
      const img = a.getImageData(0, 0, CELL_W, CELL_H);
      adjustColours(img.data, m.hue, m.sat, m.con, m.bri);
      a.putImageData(img, 0, 0);
    }
    let result = this.a;
    if (m.mirror) {
      const b = this.b.getContext("2d")!;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.clearRect(0, 0, CELL_W, CELL_H);
      b.imageSmoothingEnabled = false;
      const half = CELL_W / 2, sx = m.mirror === 1 ? 0 : half;
      b.drawImage(this.a, sx, 0, half, CELL_H, sx, 0, half, CELL_H);
      b.translate(CELL_W, 0);
      b.scale(-1, 1);
      b.drawImage(this.a, sx, 0, half, CELL_H, sx, 0, half, CELL_H);
      result = this.b;
    }
    return result;
  }
}

/**
 * The whole sheet with its modifiers, the size of the source: what is
 * written to <name>_fixed.png.
 */
export function renderSheet(source: Source, width: number, height: number, mods: SheetMods | undefined, renderer = new CellRenderer()): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const { cols, rows } = sheetGrid(width, height);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) renderer.drawCell(ctx, source, mods, r, c, c * CELL_W, r * CELL_H);
  }
  return canvas;
}

/** Guides of cell (row, col) at (x, y): drawn over the cell, never exported. */
export function drawCellGuides(ctx: CanvasRenderingContext2D, g: Guides, row: number, col: number, x: number, y: number): void {
  if (g.grid) {
    ctx.strokeStyle = GUIDE.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
  }
  if (g.moved?.has(`${row}:${col}`)) {
    ctx.fillStyle = GUIDE.moved;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 16, y);
    ctx.lineTo(x, y + 16);
    ctx.closePath();
    ctx.fill();
  }
  if (g.tiles || g.form) drawTileIsoGuide(ctx, x, y, g.tileOf(row), colDir(col), { tile: g.tiles, form: g.form });
  if (g.selected?.row === row) {
    ctx.fillStyle = "rgba(226,165,58,.06)";
    ctx.fillRect(x, y, CELL_W, CELL_H);
    ctx.strokeStyle = GUIDE.row;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x + CELL_W, y + 1);
    ctx.moveTo(x, y + CELL_H - 1);
    ctx.lineTo(x + CELL_W, y + CELL_H - 1);
    ctx.stroke();
    ctx.setLineDash([]);
    if (g.selected.col === col) {
      ctx.strokeStyle = GUIDE.cell;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
    }
  }
  if (g.drop?.row === row && g.drop.col === col) {
    ctx.strokeStyle = g.drop.merge ? GUIDE.merge : GUIDE.drop;
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
    if (g.drop.merge) {
      ctx.fillStyle = "rgba(0,220,100,.18)";
      ctx.fillRect(x + 4, y + 4, CELL_W - 8, CELL_H - 8);
    }
  }
}
