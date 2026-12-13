/// <reference lib="dom" />
/** Right column: sheet and cell params of the selected cell, and the guides. */
import { writeIdle } from "../../../core/web/dom.ts";
import { clampNum, typedNum } from "../../../core/web/num.ts";
import { RANGE } from "../constants.ts";
import { cellsOf, normalizeCell, normalizeSheet, sheetOf } from "../model/config.ts";
import type { ComposerContext } from "./context.ts";

export class InspectorView {
  /** Called when a guide option changed (the app repaints every row). */
  onGuidesChange: () => void = () => {};

  constructor(private readonly ctx: ComposerContext) {
    this.bind();
  }

  /** Shows the selected cell's values (inputs being typed in are left alone). */
  sync(): void {
    const { els, state, selection: sel } = this.ctx;
    els.selPanel.hidden = !sel;
    els.selEmpty.hidden = !!sel;
    if (!sel) {
      els.selLabel.textContent = "No cell";
      return;
    }
    const sheet = sheetOf(state, sel.file);
    const cell = normalizeCell(cellsOf(state, sel.file, sel.index)[sel.col]);
    els.selLabel.textContent = `R${sel.index} C${sel.col + 1}`;
    els.sheetFile.textContent = `${sel.file} · every row of this file`;
    writeIdle(els.sheetScale, sheet.scale);
    writeIdle(els.sheetX, sheet.offsetX);
    writeIdle(els.sheetY, sheet.offsetY);
    writeIdle(els.cellX, cell.offsetX);
    writeIdle(els.cellY, cell.offsetY);
    writeIdle(els.cellScale, cell.scale);
  }

  /** Writes the guide options into the form. */
  syncGuides(): void {
    const { els, state } = this.ctx;
    els.showTiles.checked = state.showTiles;
    els.showTilesUp.checked = state.showTilesUp;
    els.tilesUpDistance.value = String(state.tilesUpDistance);
  }

  /** Shifts / scales the selected cell (keyboard). */
  nudge(dx: number, dy: number, dScale: number): void {
    const { state, selection: sel } = this.ctx;
    if (!sel) return;
    const cells = cellsOf(state, sel.file, sel.index);
    const cell = normalizeCell(cells[sel.col]);
    cells[sel.col] = {
      offsetX: clampNum(cell.offsetX + dx, RANGE.cellOffset, cell.offsetX),
      offsetY: clampNum(cell.offsetY + dy, RANGE.cellOffset, cell.offsetY),
      scale: clampNum(cell.scale + dScale, RANGE.cellScale, cell.scale),
    };
    this.sync();
    this.ctx.paramsChanged(sel.file);
  }

  private readSheet(): void {
    const { els, state, selection: sel } = this.ctx;
    if (!sel) return;
    const prev = sheetOf(state, sel.file);
    state.sheets[sel.file] = {
      scale: typedNum(els.sheetScale.value, RANGE.sheetScale, prev.scale),
      offsetX: typedNum(els.sheetX.value, RANGE.sheetOffset, prev.offsetX),
      offsetY: typedNum(els.sheetY.value, RANGE.sheetOffset, prev.offsetY),
    };
    this.ctx.paramsChanged(sel.file);
  }

  private readCell(): void {
    const { els, state, selection: sel } = this.ctx;
    if (!sel) return;
    const cells = cellsOf(state, sel.file, sel.index);
    const prev = normalizeCell(cells[sel.col]);
    cells[sel.col] = {
      offsetX: typedNum(els.cellX.value, RANGE.cellOffset, prev.offsetX),
      offsetY: typedNum(els.cellY.value, RANGE.cellOffset, prev.offsetY),
      scale: typedNum(els.cellScale.value, RANGE.cellScale, prev.scale),
    };
    this.ctx.paramsChanged(sel.file);
  }

  private bind(): void {
    const { els, state } = this.ctx;
    const sheetInputs = [els.sheetScale, els.sheetX, els.sheetY];
    const cellInputs = [els.cellX, els.cellY, els.cellScale];
    for (const input of sheetInputs) input.addEventListener("input", () => this.readSheet());
    for (const input of cellInputs) input.addEventListener("input", () => this.readCell());
    for (const input of [...sheetInputs, ...cellInputs]) input.addEventListener("blur", () => this.sync());

    els.btnResetSheet.addEventListener("click", () => {
      const sel = this.ctx.selection;
      if (!sel) return;
      state.sheets[sel.file] = normalizeSheet(null);
      this.sync();
      this.ctx.paramsChanged(sel.file);
    });
    els.btnResetCell.addEventListener("click", () => {
      const sel = this.ctx.selection;
      if (!sel) return;
      cellsOf(state, sel.file, sel.index)[sel.col] = normalizeCell(null);
      this.sync();
      this.ctx.paramsChanged(sel.file);
    });

    els.showTiles.addEventListener("change", () => {
      state.showTiles = els.showTiles.checked;
      this.onGuidesChange();
    });
    els.showTilesUp.addEventListener("change", () => {
      state.showTilesUp = els.showTilesUp.checked;
      this.onGuidesChange();
    });
    els.tilesUpDistance.addEventListener("input", () => {
      const next = Number(els.tilesUpDistance.value);
      if (!Number.isFinite(next)) return;
      state.tilesUpDistance = clampNum(next, RANGE.tilesUp, state.tilesUpDistance);
      this.onGuidesChange();
    });
  }
}
