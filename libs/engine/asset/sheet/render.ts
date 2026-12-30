/**
 * The Sheet Editor's render, pure (Raster, no canvas): what is written to
 * <name>_fixed.png. Same steps as asset-sheet-editor/web/render.ts, which
 * draws the stage in the browser:
 *
 * A cell shows its layers (model.ts cellLayers), bottom to top. Each layer
 * (192x224) is cut from the source, then: shift and scale around its centre,
 * horizontal flip, colours, and last the mirror of one half onto the other.
 * Nothing leaves its cell. Then the row's tile iso mask erases its part of
 * the cell. Under the source rows, the derived rows (derive.ts) are built
 * from the cells drawn.
 */
import { Raster, type Rect, scale, translate } from "../../raster/raster.ts";
import { IDENTITY, type Matrix } from "../../raster/raster.ts";
import { adjustColours } from "./pixels.ts";
import { CELL_H, CELL_W, cellLayers, parseKey, sheetGrid } from "./cells.ts";
import { colDir, derivedRows, effectiveMods } from "./model.ts";
import { combineMods, hasColour, isDefaultMods } from "./mods.ts";
import type { Mods, SheetMods } from "./types.ts";
import type { TileIsoConf } from "../tileIso/model.ts";
import { maskArea, masked } from "../../iso/tileOutline.ts";
import { TILE_ISO } from "../tileIso/tileIsoConfig.ts";
import { DERIVE_A_FIRST, DERIVE_B_FIRST, type DerivedRow, deriveLabels, derivePlan, type DeriveSource } from "../tileIso/derive.ts";

const CELL: Rect = { x: 0, y: 0, w: CELL_W, h: CELL_H };

/** Erases the masked part of cell (x, y) of `out` (applyTileIsoMask of the browser). */
export function eraseTileIsoMask(out: Raster, x: number, y: number, conf: TileIsoConf | undefined, dir: string | undefined): void {
  if (!conf || conf.mask === "off") return;
  const area = maskArea(conf, dir);
  if (area) out.erase({ x, y, w: CELL_W, h: CELL_H }, (i, j) => masked(area, i - 0.5, j - 0.5));
}

/** Source cell (row, col) of `source` with modifiers `m`, alone in a cell-sized raster. */
export function paintLayer(source: Raster, m: Mods, row: number, col: number): Raster {
  const a = new Raster(CELL_W, CELL_H);
  let t: Matrix = translate(IDENTITY, CELL_W / 2 + m.offsetX, CELL_H / 2 + m.offsetY);
  t = scale(t, m.scale * m.scaleX * (m.flipH ? -1 : 1), m.scale * m.scaleY);
  t = translate(t, -CELL_W / 2 - col * CELL_W, -CELL_H / 2 - row * CELL_H);
  a.draw(source, { x: col * CELL_W, y: row * CELL_H, w: CELL_W, h: CELL_H }, t, CELL);
  if (hasColour(m)) adjustColours(a.data, m.hue, m.sat, m.con, m.bri);
  if (!m.mirror) return a;
  const b = new Raster(CELL_W, CELL_H);
  const half = CELL_W / 2, sx = m.mirror === 1 ? 0 : half;
  const part = { x: sx, y: 0, w: half, h: CELL_H };
  b.draw(a, part, IDENTITY, CELL);
  b.draw(a, part, scale(translate(IDENTITY, CELL_W, 0), -1, 1), CELL);
  return b;
}

/** Draws cell (row, col) of `source` with its modifiers, layers and mask at (x, y) of `out` (cleared first). */
export function drawCell(out: Raster, source: Raster, mods: SheetMods | undefined, row: number, col: number, x: number, y: number): void {
  const m = effectiveMods(mods, row, col);
  out.clearRect(x, y, CELL_W, CELL_H);
  for (const layer of cellLayers(mods, row, col)) {
    const [fr, fc] = parseKey(layer.from);
    const painted = paintLayer(source, isDefaultMods(layer.mods) ? m : combineMods(m, layer.mods), fr, fc);
    out.draw(painted, CELL, translate(IDENTITY, x, y));
  }
  eraseTileIsoMask(out, x, y, mods?.tiles?.[String(row)], colDir(col));
}

/** The rows a sheet shows: its source grid, then its derived rows (from the top of `top` px). */
export interface SheetLayout {
  cols: number;
  rows: number;
  derived: DerivedRow[];
  /** Where the first derived row starts, in px. */
  top: number;
  width: number;
  height: number;
}

export function sheetLayout(width: number, height: number, mods: SheetMods | undefined): SheetLayout {
  const { cols, rows } = sheetGrid(width, height);
  const derived = derivedRows(mods, rows);
  const top = derived.length ? rows * CELL_H : height;
  return { cols, rows, derived, top, width, height: top + derived.length * CELL_H };
}

/** Labels by form and plan: the odd turns cast rays, once. */
const labelCache = new Map<string, Uint8Array>();

/** Builds the derived rows of `layout` in `out`, from its source cells already drawn there. */
export function drawDerivedRows(out: Raster, layout: SheetLayout): void {
  const dirs = Array.from({ length: layout.cols }, (_, c) => colDir(c));
  const pixels = (row: number, src: DeriveSource): Uint8ClampedArray => {
    const w = new Raster(CELL_W, CELL_H);
    let t = translate(IDENTITY, Math.round(src.dx), Math.round(src.dy));
    if (src.mirror) t = scale(translate(t, 2 * TILE_ISO.anchorX, 0), -1, 1);
    t = translate(t, -src.col * CELL_W, -row * CELL_H);
    w.draw(out, { x: src.col * CELL_W, y: row * CELL_H, w: CELL_W, h: CELL_H }, t, CELL);
    return w.data;
  };
  layout.derived.forEach((d, i) => {
    const y = layout.top + i * CELL_H;
    out.clearRect(0, y, layout.cols * CELL_W, CELL_H);
    for (let c = 0; c < layout.cols; c++) {
      const plan = derivePlan(d.source, d.kind, dirs, c);
      if (!plan) continue;
      const key = JSON.stringify([d.source, plan.kind, plan.k]);
      let labels = labelCache.get(key);
      if (!labels) labelCache.set(key, labels = deriveLabels(d.source, plan));
      const a = pixels(d.from, plan.a), b = pixels(d.from, plan.b);
      const cell = new Raster(CELL_W, CELL_H);
      for (let p = 0; p < labels.length; p++) {
        const l = labels[p];
        const from = l === 1 ? a : l === 2 ? b : l === DERIVE_A_FIRST ? (a[p * 4 + 3] ? a : b) : l === DERIVE_B_FIRST ? (b[p * 4 + 3] ? b : a) : null;
        if (from) for (let k = p * 4; k < p * 4 + 4; k++) cell.data[k] = from[k];
      }
      out.put(cell, c * CELL_W, y);
      eraseTileIsoMask(out, c * CELL_W, y, d.conf, dirs[c]);
    }
  });
}

/** The whole sheet with its modifiers: the size of the source plus its derived rows. */
export function renderSheet(source: Raster, mods: SheetMods | undefined): Raster {
  const layout = sheetLayout(source.width, source.height, mods);
  const out = new Raster(layout.width, layout.height);
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) drawCell(out, source, mods, r, c, c * CELL_W, r * CELL_H);
  }
  drawDerivedRows(out, layout);
  out.premultiplyRound();
  return out;
}
