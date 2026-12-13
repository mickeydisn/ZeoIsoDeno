/// <reference lib="dom" />
/**
 * Center: the rows of the shown group as canvases. Click a cell to select
 * it, drag it to move it; "Move to…" sends the row to another group.
 */
import { h } from "../../../core/web/dom.ts";
import { gripIcon } from "../../../core/web/icons.ts";
import { CELL_H, CELL_W, COLS, NOT_USED, ROW_H, ROW_W } from "../constants.ts";
import { cellsOf, normalizeCell, rowKey, sheetOf } from "../model/config.ts";
import { moveRow } from "../model/groups.ts";
import type { RowSlice } from "../types.ts";
import type { ComposerContext } from "./context.ts";

interface CellDrag {
  file: string;
  index: number;
  col: number;
  canvas: HTMLCanvasElement;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  moved: boolean;
}

const EMPTY_TEXT = "Open a folder of PNGs. Each sheet is cut into 224px rows, and each row into four 192px " +
  "cells. Click a cell to scale or shift the sheet, then nudge that cell. The iso tile and the raised " +
  `tile are guides only. ${NOT_USED} is not exported.`;

export class StageView {
  private readonly stage: HTMLElement;
  private drag: CellDrag | null = null;
  /** Called when the selection changes (the app syncs the inspector). */
  onSelect: () => void = () => {};
  /** Called after a cell drag that moved the cell. */
  onCellDragEnd: () => void = () => {};

  constructor(private readonly ctx: ComposerContext) {
    this.stage = ctx.els.stage;
    this.bind();
  }

  private canvases(): HTMLCanvasElement[] {
    return [...this.stage.querySelectorAll<HTMLCanvasElement>("canvas[data-file]")];
  }

  render(resetScroll = false): void {
    const { state, library, els } = this.ctx;
    const scroll = resetScroll ? 0 : this.stage.scrollTop;
    const active = state.groups.find((g) => g.name === state.activeGroup) ?? state.groups[0];
    els.stageTitle.textContent = active.name;

    if (!library.size && !this.ctx.hasSource()) {
      this.stage.replaceChildren(h("p", { class: "empty" }, h("strong", null, "No sheet loaded. "), EMPTY_TEXT));
    } else if (!active.rows.length) {
      const text = active.name === NOT_USED
        ? `No rows in ${NOT_USED}.`
        : "This group is empty. Drop rows on it in the list.";
      this.stage.replaceChildren(h("p", { class: "empty" }, text));
    } else {
      this.stage.replaceChildren(
        ...active.rows.flatMap((ref) => {
          const row = library.row(ref.file, ref.index);
          return row ? [this.rowNode(row)] : [];
        }),
      );
    }
    this.stage.scrollTop = scroll;
  }

  private rowNode(row: RowSlice): HTMLElement {
    const { state } = this.ctx;
    const key = rowKey(row.file, row.index);
    const label = `${row.file} row ${row.index}`;

    const grip = h("button", {
      type: "button",
      class: "grip",
      draggable: true,
      title: "Drag onto a group",
      dataset: { drag: JSON.stringify({ kind: "row", file: row.file, index: row.index, from: state.activeGroup }) },
      attrs: { "aria-label": "Drag " + label },
    }, gripIcon());

    const canvas = h("canvas", {
      width: ROW_W,
      height: ROW_H,
      dataset: { key, file: row.file, index: String(row.index) },
      style: { "--pxw": ROW_W + "px", "--pxh": ROW_H + "px" },
      attrs: { "aria-label": label + ", four cells" },
    });
    this.paint(canvas);

    const srcH = Math.min(ROW_H, row.sheetH - row.index * ROW_H);
    const dims = `sheet ${row.sheetW}×${row.sheetH}  ·  row ${row.index}  ·  4×${CELL_W}×${CELL_H}` +
      (srcH < ROW_H ? `  ·  source ${srcH}px` : "");

    const move = h(
      "select",
      { class: "move", dataset: { move: JSON.stringify([row.file, row.index]) }, attrs: { "aria-label": "Move " + label } },
      h("option", { value: "" }, "Move to…"),
      ...state.groups
        .filter((g) => g.name !== state.activeGroup)
        .map((g) => h("option", { value: g.name }, g.name)),
    );

    return h(
      "article",
      { class: "row", dataset: { key } },
      h("div", { class: "row-bar" }, grip, h("div", { class: "meta" }, h("div", { class: "file" }, row.file), h("div", { class: "dims" }, dims)), move),
      h("div", { class: "shot checker" }, canvas),
    );
  }

  /** Draws one stage canvas with its guides. */
  paint(canvas: HTMLCanvasElement): void {
    const { state, library, painter, selection } = this.ctx;
    const file = canvas.dataset.file!;
    const index = Number(canvas.dataset.index);
    if (!library.has(file, index)) return;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    painter.draw(ctx, {
      sheet: library.sheets.get(file),
      index,
      sheetParams: sheetOf(state, file),
      cells: cellsOf(state, file, index),
    }, 0, 0, {
      showTiles: state.showTiles,
      showTilesUp: state.showTilesUp,
      tilesUpDistance: state.tilesUpDistance,
      selectedCol: selection && selection.file === file && selection.index === index ? selection.col : null,
    });
  }

  /** Repaints the rows of `file`, or every row. */
  repaint(file?: string): void {
    for (const canvas of this.canvases()) {
      if (!file || canvas.dataset.file === file) this.paint(canvas);
    }
  }

  /** Index where a row dropped at `clientY` goes (rows other than `skipKey`). */
  indexAt(clientY: number, skipKey?: string): number {
    const rows = [...this.stage.querySelectorAll<HTMLElement>(".row")].filter((r) => r.dataset.key !== skipKey);
    const i = rows.findIndex((r) => {
      const rect = r.getBoundingClientRect();
      return clientY < rect.top + rect.height / 2;
    });
    return i < 0 ? rows.length : i;
  }

  /** Marks the row a dragged row would be inserted before. */
  markInsert(clientY: number, skipKey: string): void {
    this.clearInsert();
    const rows = [...this.stage.querySelectorAll<HTMLElement>(".row")].filter((r) => r.dataset.key !== skipKey);
    rows[this.indexAt(clientY, skipKey)]?.classList.add("is-insert");
  }

  clearInsert(): void {
    this.stage.querySelectorAll(".is-insert").forEach((n) => n.classList.remove("is-insert"));
  }

  /** Selects the previous (-1) or next (+1) cell, across rows. */
  stepSelection(dir: -1 | 1): void {
    const sel = this.ctx.selection;
    if (!sel) return;
    const rows = this.canvases();
    let rowI = rows.findIndex((c) => c.dataset.file === sel.file && Number(c.dataset.index) === sel.index);
    if (rowI < 0) rowI = 0;
    let col = sel.col + dir;
    if (col < 0) [rowI, col] = [rowI - 1, COLS - 1];
    if (col >= COLS) [rowI, col] = [rowI + 1, 0];
    const canvas = rows[rowI];
    if (!canvas) return;
    this.select(canvas.dataset.file!, Number(canvas.dataset.index), col);
    canvas.closest(".row")?.scrollIntoView({ block: "nearest" });
  }

  select(file: string, index: number, col: number): void {
    this.ctx.selection = { file, index, col };
    this.onSelect();
    this.repaint();
  }

  private colAt(event: PointerEvent, canvas: HTMLCanvasElement): number {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    return Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL_W)));
  }

  private bind(): void {
    const { ctx, stage } = this;

    stage.addEventListener("pointerdown", (event) => {
      const canvas = (event.target as Element).closest?.<HTMLCanvasElement>("canvas[data-file]");
      if (!canvas || event.button !== 0) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      const file = canvas.dataset.file!;
      const index = Number(canvas.dataset.index);
      const col = this.colAt(event, canvas);
      const cell = normalizeCell(cellsOf(ctx.state, file, index)[col]);
      this.drag = {
        file, index, col, canvas,
        startX: event.clientX, startY: event.clientY,
        originX: cell.offsetX, originY: cell.offsetY, moved: false,
      };
      canvas.setPointerCapture?.(event.pointerId);
      this.select(file, index, col);
      event.preventDefault();
    });

    stage.addEventListener("pointermove", (event) => {
      const d = this.drag;
      if (!d) return;
      const rect = d.canvas.getBoundingClientRect();
      const unit = rect.width > 0 ? d.canvas.width / rect.width : 1;
      const dx = Math.round((event.clientX - d.startX) * unit);
      const dy = Math.round((event.clientY - d.startY) * unit);
      if (!dx && !dy) return;
      d.moved = true;
      const cells = cellsOf(ctx.state, d.file, d.index);
      cells[d.col] = normalizeCell({ offsetX: d.originX + dx, offsetY: d.originY + dy, scale: cells[d.col]?.scale });
      this.onSelect();
      this.paint(d.canvas);
    });

    const end = () => {
      const moved = this.drag?.moved;
      this.drag = null;
      if (moved) this.onCellDragEnd();
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);

    stage.addEventListener("change", (event) => {
      const select = (event.target as Element).closest<HTMLSelectElement>("[data-move]");
      if (!select?.value) return;
      const [file, index] = JSON.parse(select.dataset.move!) as [string, number];
      ctx.edit(() => moveRow(ctx.state, file, Number(index), select.value));
    });
  }
}
