/// <reference lib="dom" />
/**
 * Right menu, after Modifiers (lib/web/asset/tileIso/tileIsoPanel.ts):
 *  - "Tile iso set": the guides shown, the form and the mask of the selected
 *    cell's row, the rows a slope or a wall row generates (roof corners, wall
 *    corner, drawn under the sheet: @iso-engine/asset/tileIso/derive.ts),
 *    and giving them to every row;
 *  - "Tile iso apply": the auto fit of its cells.
 * A cell's direction is its column's, as the game cuts a default / 8axes row
 * (NE NW SW SE, then N W S E). The fit writes the Cell modifiers: with the
 * sheet and row ones, they give the fitted shift and scale (saving then
 * moves what the cells share up to the row and the sheet).
 */
import { cellKey, sheetGrid } from "@iso-engine/asset/sheet/cells.ts";
import {
  cellKey,
  colDir,
  combineMods,
  defaultMods,
  deriveOfRow,
  emptySheetMods,
  normalizeMods,
import {
  combineMods,
  defaultMods,
  emptySheetMods,
  normalizeMods,
} from "@iso-engine/asset/sheet/mods.ts";
  setDeriveOfRow,
  setScopeMods,
  setTileOfRow,
  sheetGrid,
  tileOfRow,
} from "@iso-engine/asset/sheet/model.ts";
import {
  fitPlacement,
  fitScale,
  medianScale,
} from "@iso-engine/asset/tileIso/fit.ts";
import type { FitMode } from "@iso-engine/asset/tileIso/tileIsoConfig.ts";
import type { DeriveKind } from "@iso-engine/asset/tileIso/derive.ts";
import type { TileIsoConf } from "@iso-engine/asset/tileIso/model.ts";
import { TileIsoPanel } from "../../../../libs/web/asset/tileIso/tileIsoPanel.ts";
import { byId } from "../../../../libs/web/dom.ts";
import type { AppContext } from "./context.ts";

export class TileIsoSection {
  private readonly panel: TileIsoPanel;

  constructor(private readonly ctx: AppContext) {
    const guides = ctx.state.guides;
    this.panel = new TileIsoPanel({
      store: "sheet-editor-tile-iso",
      applyAll: "Give this form to every row",
      guides: {
        tiles: guides.tiles,
        form: guides.form,
        onChange: (key, value) => ctx.setGuide(key, value),
      },
    }, {
      onChange: (conf) => this.change(conf),
      onFit: (mode, scope, same) => this.fit(mode, scope, same),
      onApplyAll: (conf) => this.applyAll(conf),
      onDerive: (kinds) => this.derive(kinds),
    });
    byId("tileIsoMount").replaceChildren(this.panel.setEl, this.panel.applyEl);
  }

  /** Shows the tile iso of the selected cell's row. */
  render(): void {
    this.panel.guides.sync(this.ctx.state.guides);
    const cur = this.ctx.current();
    const cell = this.ctx.state.cell;
    if (!cur || !cell || this.ctx.state.original) {
      this.panel.set(
        null,
        !cur
          ? "Pick a sheet."
          : this.ctx.state.original
          ? "Original shown: uncheck it to edit."
          : "Click a cell: its row gets a form and a mask, and its cells can be fitted onto it.",
      );
      return;
    }
    this.panel.set({
      conf: tileOfRow(cur.mods, cell.row),
      label: `row ${cell.row}`,
      cell: true,
      derive: cur.mods?.derive?.[String(cell.row)] ?? [],
    });
  }

  /** The rows the selected slope or wall row generates. */
  private derive(kinds: DeriveKind[]): void {
    const cell = this.ctx.state.cell;
    const found = this.mods();
    if (!cell || !found) return;
    if (!setDeriveOfRow(found.mods, cell.row, kinds)) return;
    this.ctx.afterTileEdit();
    const n = deriveOfRow(found.mods, cell.row).length;
    this.ctx.setStatus(
      `Row ${cell.row}: ${
        n
          ? `${n} generated row${n === 1 ? "" : "s"} under the sheet`
          : "no generated row"
      }. Save to write the _fixed file.`,
    );
  }

  /** The current sheet's modifiers, created when it has none. */
  private mods() {
    const cur = this.ctx.current();
    if (!cur) return null;
    const sheets = cur.entry.config.sheets;
    sheets[cur.file.name] ??= emptySheetMods();
    return { cur, mods: sheets[cur.file.name] };
  }

  private rowCells(row: number): [number, number][] {
    const cur = this.ctx.current();
    const cols = cur ? sheetGrid(cur.file.width, cur.file.height).cols : 0;
    return Array.from({ length: cols }, (_, c) => [row, c] as [number, number]);
  }

  private change(conf: TileIsoConf): void {
    const cell = this.ctx.state.cell;
    const found = this.mods();
    if (!cell || !found) return;
    if (setTileOfRow(found.mods, cell.row, conf)) {
      this.ctx.afterTileEdit(this.rowCells(cell.row));
    }
  }

  private applyAll(conf: TileIsoConf): void {
    const found = this.mods();
    if (!found) return;
    const rows = sheetGrid(found.cur.file.width, found.cur.file.height).rows;
    if (
      !confirm(
        `Give this form and mask to the ${rows} rows of ${found.cur.file.name}?`,
      )
    ) return;
    let changed = 0;
    for (let r = 0; r < rows; r++) {
      if (setTileOfRow(found.mods, r, conf)) changed++;
    }
    if (changed) this.ctx.afterTileEdit();
    this.ctx.setStatus(
      `${found.cur.file.name}: ${changed} row${
        changed === 1 ? "" : "s"
      } took the form. Save to apply.`,
    );
  }

  /** Fits the selected cell, or every cell of its row: writes their Cell modifiers. */
  private fit(mode: FitMode, scope: "cell" | "row", sameScale: boolean): void {
    const cell = this.ctx.state.cell;
    const found = this.mods();
    if (!cell || !found) return;
    const { mods } = found;
    const form = tileOfRow(mods, cell.row).form;
    const list = scope === "cell"
      ? [[cell.row, cell.col] as [number, number]]
      : this.rowCells(cell.row);
    // What the sheet and the row give each cell: the fit sets the cell's own part.
    const outer = combineMods(
      mods.sheet,
      mods.rows[String(cell.row)] ?? defaultMods(),
    );
    const measured = list
      .map(([r, c]) => ({ r, c, stats: this.ctx.cellStats(r, c) }))
      .filter((m) => m.stats);
    if (!measured.length) {
      return this.ctx.setStatus(`Row ${cell.row}: no pixel to fit.`, "error");
    }
    const own = (r: number, c: number) =>
      mods.cells[cellKey(r, c)] ?? defaultMods();
    const scales = measured.map((m) =>
      fitScale(
        mode,
        m.stats!,
        form,
        colDir(m.c),
        outer.scale * own(m.r, m.c).scale,
      )
    );
    const shared = scope === "row" && sameScale && mode === "shape"
      ? medianScale(scales)
      : null;
    measured.forEach((m, i) => {
      const p = fitPlacement(
        mode,
        m.stats!,
        form,
        colDir(m.c),
        shared ?? scales[i],
      );
      const next = normalizeMods({
        ...own(m.r, m.c),
        scale: p.scale / outer.scale,
        offsetX: p.offsetX - outer.offsetX,
        offsetY: p.offsetY - outer.offsetY,
      });
      setScopeMods(mods, "cell", m.r, m.c, next);
    });
    this.ctx.afterTileEdit(measured.map((m) => [m.r, m.c]));
    const skipped = list.length - measured.length;
    this.ctx.setStatus(
      `Row ${cell.row}: ${measured.length} cell${
        measured.length === 1 ? "" : "s"
      } fitted (Cell modifiers)` +
        (shared !== null ? ` at scale ${shared}` : "") +
        (skipped ? `, ${skipped} empty` : "") + ". Save to apply.",
    );
  }
}
