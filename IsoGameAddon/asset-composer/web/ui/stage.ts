/// <reference lib="dom" />
/**
 * Center: the rows (assets) of the shown group, as canvases, each the size of
 * its layout, centered in its box with only a grip: click the grip to select
 * the row (Row section), drag it onto a group to move the row. Click a cell to
 * select it (and its row), drag it to shift it.
 *
 * A row of the anim layout with Play on (Animation section) shows its
 * animation instead: the row is painted (no guides) on an offscreen canvas,
 * and each direction of the axis plays its 4 frames from it. Click it to
 * select the row; its cells are edited with Play off.
 */
import { h } from "../../../lib/web/dom.ts";
import { gripIcon } from "../../../lib/web/icons.ts";
import { CELL_H, CELL_W, NOT_USED } from "../../../lib/engine/asset/composer/constants.ts";
import { cellsOf, normalizeCell, rowKey, sheetOf } from "../../../lib/engine/asset/composer/config.ts";
import { layoutGeometry, layoutOf } from "../../../lib/engine/asset/composer/layout.ts";
import { animStrip } from "../../../lib/web/animPreview.ts";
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

const EMPTY_TEXT = "Pick a group in the menu. Each sheet is cut into rows by its layout (one asset per row: " +
  "4 or 8 cells of 192×224, perso on two bands, anim on eight). Click a cell to select its row (Row section: open its sheet in the Sheet Editor) and nudge that cell. The iso tile and the raised " +
  `tile are guides only. ${NOT_USED} is not exported.`;

export class StageView {
  private readonly stage: HTMLElement;
  private drag: CellDrag | null = null;
  /** Offscreen paintings of the animated rows (Play on), by row. */
  private animRows = new Map<HTMLCanvasElement, { file: string; index: number }>();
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
    const node = (row: RowSlice | undefined) => row ? [this.rowNode(row, active.name)] : [];
    els.stageTitle.textContent = active.name;
    this.ticker.clear();
    this.animRows.clear();

    if (!library.size && !this.ctx.hasSource()) {
      this.stage.replaceChildren(h("p", { class: "empty" }, h("strong", null, "No sheet loaded. "), EMPTY_TEXT));
    } else if (!active.rows.length) {
      const text = active.name === NOT_USED
        ? `No rows in ${NOT_USED}.`
        : "This group is empty. Drop rows on it in the list.";
      this.stage.replaceChildren(h("p", { class: "empty" }, text));
    } else {
      this.stage.replaceChildren(...active.rows.flatMap((ref) => node(library.row(ref.file, ref.index))));
    }
    this.markSelected();
    this.stage.scrollTop = scroll;
  }

  /** One row: its grip (select, drag onto a group) and its canvas, centered. */
  private rowNode(row: RowSlice, group: string): HTMLElement {
    const key = rowKey(row.file, row.index);
    const label = `${row.file} row ${row.index}`;

    const grip = h("button", {
      type: "button",
      class: "grip",
      draggable: true,
      title: `${label}. Click to select the row, drag onto a group to move it.`,
      dataset: { drag: JSON.stringify({ kind: "row", file: row.file, index: row.index, from: group }) },
      attrs: { "aria-label": "Select or drag " + label },
    }, gripIcon());

    if (row.layout === "anim" && this.ctx.anim.play) {
      const body = this.animNode(row);
      body.dataset.select = JSON.stringify({ file: row.file, index: row.index });
      body.title = `${label}. Click to select the row. Turn Play off (Animation) to edit its cells.`;
      return h("article", { class: "row", dataset: { key } }, grip, body);
    }

    const geometry = layoutGeometry(row.layout);
    const canvas = h("canvas", {
      width: row.width,
      height: row.height,
      dataset: { key, file: row.file, index: String(row.index) },
      style: { "--pxw": row.width + "px", "--pxh": row.height + "px" },
      attrs: { "aria-label": `${label}, ${geometry.cells.length} cells` },
    });
    this.paint(canvas);

    return h("article", { class: "row", dataset: { key } }, grip, h("div", { class: "shot checker" }, canvas));
  }

  private get ticker() {
    return this.ctx.ticker;
  }

  /** The animation of an anim row: direction d is band d of the row, frame f its cell column f. */
  private animNode(row: RowSlice): HTMLElement {
    const offscreen = h("canvas", { width: row.width, height: row.height });
    this.animRows.set(offscreen, { file: row.file, index: row.index });
    this.paintAnim(offscreen);
    return animStrip(this.ticker, this.ctx.anim, CELL_W, CELL_H, (dir, frame) => ({
      image: offscreen,
      sx: frame * CELL_W,
      sy: dir * CELL_H,
      sw: CELL_W,
      sh: CELL_H,
    }));
  }

  /** Paints an animated row on its offscreen canvas, as exported (no guides). */
  private paintAnim(offscreen: HTMLCanvasElement): void {
    const { state, library, painter } = this.ctx;
    const { file, index } = this.animRows.get(offscreen)!;
    const g = offscreen.getContext("2d")!;
    g.clearRect(0, 0, offscreen.width, offscreen.height);
    painter.draw(g, {
      sheet: library.sheets.get(file),
      index,
      layout: layoutOf(state, file),
      sheetParams: sheetOf(state, file),
      cells: cellsOf(state, file, index),
    }, 0, 0);
  }

  /** Outlines the selected row. */
  private markSelected(): void {
    const row = this.ctx.selectedRow;
    const key = row ? rowKey(row.file, row.index) : "";
    for (const node of this.stage.querySelectorAll<HTMLElement>(".row")) {
      node.classList.toggle("is-selected", node.dataset.key === key);
    }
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
      layout: layoutOf(state, file),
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
    let anim = false;
    for (const [offscreen, row] of this.animRows) {
      if (file && row.file !== file) continue;
      this.paintAnim(offscreen);
      anim = true;
    }
    if (anim) this.ticker.invalidate();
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
    const count = (canvas?: HTMLCanvasElement) =>
      canvas ? layoutGeometry(layoutOf(this.ctx.state, canvas.dataset.file!)).cells.length : 0;
    let col = sel.col + dir;
    if (col < 0) [rowI, col] = [rowI - 1, count(rows[rowI - 1]) - 1];
    if (col >= count(rows[rowI])) [rowI, col] = [rowI + 1, 0];
    const canvas = rows[rowI];
    if (!canvas) return;
    this.select(canvas.dataset.file!, Number(canvas.dataset.index), col);
    canvas.closest(".row")?.scrollIntoView({ block: "nearest" });
  }

  /** Selects cell `col` of a row, and the row. */
  select(file: string, index: number, col: number): void {
    this.ctx.selection = { file, index, col };
    this.ctx.selectedRow = { file, index };
    this.selectionChanged();
  }

  /** Selects a row only (no cell). */
  selectRow(file: string, index: number): void {
    this.ctx.selection = null;
    this.ctx.selectedRow = { file, index };
    this.selectionChanged();
  }

  private selectionChanged(): void {
    this.onSelect();
    this.markSelected();
    this.repaint();
  }

  /** The cell (index in the layout) under the pointer. */
  private colAt(event: PointerEvent, canvas: HTMLCanvasElement): number {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return 0;
    const { cols, bands, cells } = layoutGeometry(layoutOf(this.ctx.state, canvas.dataset.file!));
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const col = Math.max(0, Math.min(cols - 1, Math.floor(x / CELL_W)));
    const band = Math.max(0, Math.min(bands - 1, Math.floor(y / CELL_H)));
    return Math.max(0, cells.findIndex((c) => c.col === col && c.band === band));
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

    stage.addEventListener("click", (event) => {
      const target = event.target as Element;
      const grip = target.closest?.<HTMLElement>(".grip[data-drag]");
      const anim = target.closest?.<HTMLElement>("[data-select]");
      const data = grip?.dataset.drag ?? anim?.dataset.select;
      if (!data) return;
      const { file, index } = JSON.parse(data) as { file: string; index: number };
      this.selectRow(file, Number(index));
    });
  }
}
