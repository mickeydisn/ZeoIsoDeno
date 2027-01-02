/// <reference lib="dom" />
/**
 * Draws a row (one asset): each cell of its layout is cut from its sheet,
 * placed with the sheet params (scale, bottom-centered, shift), then with the
 * cell params (only those kept from older configs). Masks are already in the
 * sheets (Sheet Editor). Guides (cell frames, directions, the game's tile and
 * the row's form, selection) are for the stage only.
 */
import {
  CELL_H,
  CELL_W,
  GUIDE,
  ROW_H,
} from "@iso-engine/asset/composer/constants.ts";
import type { CellParams, LoadedSheet, SheetParams } from "../types.ts";
import { normalizeCell } from "@iso-engine/asset/composer/config.ts";
import {
  cellLabel,
  type Layout,
  layoutGeometry,
} from "@iso-engine/asset/composer/layout.ts";
import type { TileIsoConf } from "@iso-engine/asset/tileIso/model.ts";
import { drawTileIsoGuide } from "../../../../libs/web/asset/tileIso/tileIsoDraw.ts";

export interface Guides {
  /** The game's tile (blue). */
  showTiles: boolean;
  /** The row's form (red) and its mask (shaded). */
  showForm: boolean;
  /** Cell (index) to outline, or null. */
  selectedCol: number | null;
}

export interface RowInput {
  sheet: LoadedSheet | undefined;
  index: number;
  layout: Layout;
  sheetParams: SheetParams;
  cells: CellParams[];
  /** The row's tile iso (Sheet Editor): a guide only. Omitted when exporting. */
  tile?: TileIsoConf;
}

/** Source x range of column `col` of `cols` in a sheet `srcW` wide. */
function colSpan(srcW: number, col: number, cols: number): [number, number] {
  return [
    Math.round((col * srcW) / cols),
    Math.round(((col + 1) * srcW) / cols),
  ];
}

export class RowPainter {
  /** One cell after the sheet params, before the cell params. */
  private readonly scratch: HTMLCanvasElement;

  constructor() {
    this.scratch = document.createElement("canvas");
    this.scratch.width = CELL_W;
    this.scratch.height = CELL_H;
  }

  private paintCellSource(
    input: RowInput,
    col: number,
    band: number,
  ): HTMLCanvasElement {
    const ctx = this.scratch.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CELL_W, CELL_H);
    const { sheet, index, sheetParams: p } = input;
    if (!sheet) return this.scratch;
    const { cols, bands } = layoutGeometry(input.layout);
    const y0 = (index * bands + band) * ROW_H;
    const y1 = Math.min(sheet.height, y0 + ROW_H);
    const [x0, x1] = colSpan(sheet.width, col, cols);
    const sw0 = x1 - x0, sh0 = y1 - y0;
    if (sw0 <= 0 || sh0 <= 0) return this.scratch;
    const sw = sw0 * p.scale, sh = sh0 * p.scale;
    const dx = (CELL_W - sw) / 2 + p.offsetX;
    const dy = CELL_H - sh + p.offsetY;
    ctx.drawImage(sheet.image, x0, y0, sw0, sh0, dx, dy, sw, sh);
    return this.scratch;
  }

  /** Draws the row at (dx, dy) of `ctx`; with `guides`, adds the stage overlays. */
  draw(
    ctx: CanvasRenderingContext2D,
    input: RowInput,
    dx: number,
    dy: number,
    guides?: Guides,
  ): void {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.imageSmoothingEnabled = false;
    layoutGeometry(input.layout).cells.forEach(({ col, band }, k) => {
      const cell = normalizeCell(input.cells[k]);
      const source = this.paintCellSource(input, col, band);
      const x = col * CELL_W, y = band * CELL_H;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, CELL_W, CELL_H);
      ctx.clip();
      ctx.translate(
        x + CELL_W / 2 + cell.offsetX,
        y + CELL_H / 2 + cell.offsetY,
      );
      ctx.scale(cell.scale, cell.scale);
      ctx.drawImage(source, -CELL_W / 2, -CELL_H / 2);
      ctx.restore();
    });
    if (guides) this.drawGuides(ctx, input, guides);
    ctx.restore();
  }

  private drawGuides(
    ctx: CanvasRenderingContext2D,
    input: RowInput,
    g: Guides,
  ): void {
    const view = { tile: g.showTiles, form: g.showForm };
    layoutGeometry(input.layout).cells.forEach((c, k) => {
      const { col, band } = c;
      const x = col * CELL_W, y = band * CELL_H;
      ctx.strokeStyle = GUIDE.cellLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
      if (input.tile && (view.tile || view.form)) {
        drawTileIsoGuide(ctx, x, y, input.tile, c.dir, view);
      }
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.fillStyle = GUIDE.dirText;
      ctx.fillText(cellLabel(c), x + 8, y + 24);
      if (g.selectedCol === k) {
        ctx.strokeStyle = GUIDE.selected;
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
      }
    });
  }
}
