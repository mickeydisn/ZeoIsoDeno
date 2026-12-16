/**
 * Sheet layouts, the same as the Asset Manager's and the game's
 * (assetOptiConfig.ts assetImageCells):
 *  - default: one asset per 224px row, 4 cells NE NW SW SE (768 wide);
 *  - 8axes:   one asset per 224px row, 8 cells, + N W S E (1536 wide);
 *  - perso:   one asset per two rows, 4 cells each: N S E W, then NW SW SE NE;
 *  - anim:    one asset per eight rows (N NE E SE S SW W NW), 4 cells each:
 *             the frames of the animation of that direction (768x1792).
 * In the composer a "row" is one asset: a unit of `bands` rows of 224px by
 * `cols` cells of 192px. Its cells are indexed band by band, left to right.
 * Pure (no DOM): used by the browser and by the server (configFiles.ts).
 */
import {
  ASSET_IMG_TYPES,
  assetImageCells,
  type TypeAssetImgType,
} from "../../../../iso-engine/mapIso/asset/assetOptiConfig.ts";
import { CELL_H, CELL_W, NOT_USED } from "./constants.ts";
import type { CellParams, ComposerState, RowRef } from "./types.ts";

export type Layout = TypeAssetImgType;

export const LAYOUTS: readonly [Layout, string][] = ASSET_IMG_TYPES;
export const DEFAULT_LAYOUT: Layout = "default";

export interface LayoutCell {
  /** Direction of the asset this cell becomes (NE, NW, ...). */
  dir: string;
  col: number;
  band: number;
  /** Animation frame (anim layout), else unset. */
  frame?: number;
}

export interface LayoutGeometry {
  cols: number;
  bands: number;
  /** Cells in index order (band, then column). */
  cells: LayoutCell[];
  /** Unit size in pixels. */
  width: number;
  height: number;
}

export const isLayout = (value: unknown): value is Layout => LAYOUTS.some(([l]) => l === value);

const cache = new Map<Layout, LayoutGeometry>();

export function layoutGeometry(layout: Layout): LayoutGeometry {
  let geometry = cache.get(layout);
  if (!geometry) {
    const cells = assetImageCells(layout, { label: "", row: 0, "8axes": layout === "8axes" }, 0)
      .map((c) => ({ dir: c.dir, col: c.col, band: c.row, ...(c.frame === undefined ? {} : { frame: c.frame }) }))
      .sort((a, b) => a.band - b.band || a.col - b.col);
    const cols = Math.max(...cells.map((c) => c.col)) + 1;
    const bands = Math.max(...cells.map((c) => c.band)) + 1;
    geometry = { cols, bands, cells, width: cols * CELL_W, height: bands * CELL_H };
    cache.set(layout, geometry);
  }
  return geometry;
}

/** Name of a cell on the stage: its direction, and its frame for an animation ("NE 2"). */
export const cellLabel = (c: LayoutCell): string => c.frame === undefined ? c.dir : `${c.dir} ${c.frame}`;

export const layoutLabel = (layout: Layout): string => LAYOUTS.find(([l]) => l === layout)?.[1] ?? layout;

/**
 * The layout of a sheet with no layout yet: the Asset Manager's (`assetType`,
 * the imgType of the config reading the same sheet), else 8axes when the
 * sheet is 8 cells wide, else default.
 */
export function inferLayout(width: number, assetType?: string | null): Layout {
  if (isLayout(assetType)) return assetType;
  return width >= layoutGeometry("8axes").width ? "8axes" : DEFAULT_LAYOUT;
}

/** Units (assets) of a sheet `height` px high: every full unit, or one if the sheet is shorter. */
export function unitCount(height: number, layout: Layout): number {
  const unitH = layoutGeometry(layout).height;
  return height >= unitH ? Math.floor(height / unitH) : height > 0 ? 1 : 0;
}

export const layoutOf = (state: ComposerState, file: string): Layout => state.sheets[file]?.layout ?? DEFAULT_LAYOUT;

/** The layout of a group: its first row's, or null when it is empty. */
export function groupLayout(state: ComposerState, name: string): Layout | null {
  const row = state.groups.find((g) => g.name === name)?.rows[0];
  return row ? layoutOf(state, row.file) : null;
}

/** The layouts in a group, in order of first use. */
export function groupLayouts(state: ComposerState, name: string): Layout[] {
  const rows = state.groups.find((g) => g.name === name)?.rows ?? [];
  return [...new Set(rows.map((r) => layoutOf(state, r.file)))];
}

/**
 * Changes the layout of sheet `file` to `to` and cuts it again into `units`
 * rows. Each new row takes the group and the place of the old row holding
 * its first band, and the cell params of the same band and column (cells
 * that no longer exist are dropped, new ones are blank). New rows with no
 * old row go to NOT_USED. Returns false when nothing changed.
 */
export function relayoutSheet(
  state: ComposerState,
  file: string,
  to: Layout,
  units: number,
  blankCell: () => CellParams,
): boolean {
  const from = layoutOf(state, file);
  if (from === to) return false;
  const g0 = layoutGeometry(from), g1 = layoutGeometry(to);
  const old = new Map<number, RowRef>();
  for (const group of state.groups) {
    for (const row of group.rows) if (row.file === file) old.set(row.index, row);
  }
  /** New rows by the old index whose place they take; -1: none. */
  const byOld = new Map<number, RowRef[]>();
  for (let index = 0; index < units; index++) {
    const cells = g1.cells.map((c) => {
      const band = index * g1.bands + c.band;
      const src = old.get(Math.floor(band / g0.bands));
      const k = g0.cells.findIndex((o) => o.band === band % g0.bands && o.col === c.col);
      const cell = k >= 0 ? src?.cells[k] : undefined;
      return cell ? { ...cell } : blankCell();
    });
    const owner = Math.floor((index * g1.bands) / g0.bands);
    const key = old.has(owner) ? owner : -1;
    byOld.set(key, [...(byOld.get(key) ?? []), { file, index, cells }]);
  }
  for (const group of state.groups) {
    group.rows = group.rows.flatMap((row) => (row.file === file ? byOld.get(row.index) ?? [] : [row]));
  }
  const notUsed = state.groups.find((g) => g.name === NOT_USED) ?? state.groups[0];
  notUsed.rows.push(...(byOld.get(-1) ?? []));
  state.sheets[file] = { ...(state.sheets[file] ?? { scale: 1, offsetX: 0, offsetY: 0 }), layout: to };
  return true;
}
