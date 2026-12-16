/// <reference lib="dom" />
/**
 * Middle column: the sheet shown, with its modifiers, on two canvases: the
 * cells (redrawn cell by cell when modifiers change) and the guides over
 * them (grid, iso tiles, selected row and cell). Click selects a cell and its
 * row; dragging moves the current scope. Shift+drag a cell onto another: copy
 * (onto an empty cell) or swap; with Ctrl/Cmd, merge (drawn over the target);
 * onto the trash, empty it.
 */
import { byId } from "../../../lib/web/dom.ts";
import { CELL_H, CELL_W, scopeMods, sheetGrid, tileOfRow } from "../../../lib/engine/asset/sheet/model.ts";
import type { PixelStats } from "../../../lib/engine/asset/tileIso/fit.ts";
import { CellRenderer, drawCellGuides } from "../render.ts";
import type { CellPos } from "../types.ts";
import type { AppContext } from "./context.ts";

/** A Shift+drag of a cell. */
interface CellDrag {
  pointer: number;
  src: CellPos;
  merge: boolean;
  over: CellPos | null;
  trash: boolean;
}

const GHOST_SCALE = 0.4;

interface Drag {
  pointer: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  moved: boolean;
}

export class StageView {
  private readonly shot = byId("shot");
  private readonly cells = byId<HTMLCanvasElement>("cells");
  private readonly overlay = byId<HTMLCanvasElement>("overlay");
  private readonly renderer = new CellRenderer();
  private source: ImageBitmap | null = null;
  /** "dir/file" of the loaded source. */
  private key = "";
  /** Bumped on each load, so a late image does not replace a newer one. */
  private loading = 0;
  private drag: Drag | null = null;
  private cellDrag: CellDrag | null = null;
  private readonly ghost = byId<HTMLCanvasElement>("dragGhost");
  private readonly trash = byId("trash");
  private frame = 0;
  private pending: { x: number; y: number } | null = null;

  constructor(private readonly ctx: AppContext) {
    this.overlay.addEventListener("pointerdown", (e) => this.onDown(e));
    this.overlay.addEventListener("pointermove", (e) => this.onMove(e));
    const end = (e: PointerEvent) => {
      if (this.cellDrag?.pointer === e.pointerId) {
        this.endCellDrag(e.type === "pointerup");
        return;
      }
      if (this.drag?.pointer !== e.pointerId) return;
      this.flush();
      this.drag = null;
      this.overlay.classList.remove("is-dragging");
    };
    this.overlay.addEventListener("pointerup", end);
    this.overlay.addEventListener("pointercancel", end);
  }

  /** Shows the selected sheet: loads it when it changed, then draws everything. */
  async show(): Promise<void> {
    const cur = this.ctx.current();
    byId("stageTitle").textContent = cur ? `${cur.entry.dir}/${cur.file.name}` : "No sheet";
    if (!cur) {
      this.shot.hidden = true;
      this.key = "";
      byId("stageHint").textContent = "Pick a sheet on the left.";
      return;
    }
    const { cols, rows } = sheetGrid(cur.file.width, cur.file.height);
    byId("stageHint").textContent = `${cur.file.width}×${cur.file.height} · ${cols} columns × ${rows} rows of ${CELL_W}×${CELL_H}`;
    const key = `${cur.entry.dir}/${cur.file.name}`;
    if (key !== this.key || !this.source) {
      const token = ++this.loading;
      this.key = key;
      this.source = null;
      try {
        const bitmap = await this.ctx.images.get(cur.entry.dir, cur.file.name);
        if (token !== this.loading) return;
        this.source = bitmap;
      } catch (error) {
        if (token === this.loading) this.ctx.setStatus(`Could not load ${key}: ${(error as Error).message}`, "error");
        return;
      }
      for (const c of [this.cells, this.overlay]) {
        c.width = cur.file.width;
        c.height = cur.file.height;
      }
      this.shot.style.setProperty("--pxw", String(cur.file.width));
      this.shot.style.setProperty("--pxh", String(cur.file.height));
      this.shot.hidden = false;
    }
    this.drawCells();
    this.drawGuides();
  }

  /** Draws the cells `list` (default: all) with their modifiers, or the source when "Original" is on. */
  drawCells(list?: [number, number][]): void {
    const cur = this.ctx.current();
    if (!cur || !this.source) return;
    const g = this.cells.getContext("2d")!;
    if (this.ctx.state.original) {
      g.clearRect(0, 0, this.cells.width, this.cells.height);
      g.drawImage(this.source, 0, 0);
      return;
    }
    const { cols, rows } = sheetGrid(cur.file.width, cur.file.height);
    const all = list ?? Array.from({ length: rows * cols }, (_, i) => [Math.floor(i / cols), i % cols] as [number, number]);
    for (const [r, c] of all) this.renderer.drawCell(g, this.source, cur.mods, r, c, c * CELL_W, r * CELL_H);
  }

  drawGuides(): void {
    const cur = this.ctx.current();
    if (!cur || !this.source) return;
    const g = this.overlay.getContext("2d")!;
    g.clearRect(0, 0, this.overlay.width, this.overlay.height);
    const { cols, rows } = sheetGrid(cur.file.width, cur.file.height);
    const d = this.cellDrag;
    const guides = {
      ...this.ctx.state.guides,
      tileOf: (row: number) => tileOfRow(cur.mods, row),
      selected: this.ctx.state.cell,
      moved: new Set(Object.keys(cur.mods?.layers ?? {})),
      drop: d?.over && !d.trash ? { ...d.over, merge: d.merge } : null,
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) drawCellGuides(g, guides, r, c, c * CELL_W, r * CELL_H);
    }
  }

  /** Scrolls the selected cell into view. */
  reveal(): void {
    const cell = this.ctx.state.cell;
    if (!cell || this.shot.hidden) return;
    const k = this.overlay.getBoundingClientRect().width / (this.overlay.width || 1);
    const stage = byId("stage");
    const top = this.shot.offsetTop + cell.row * CELL_H * k;
    if (top < stage.scrollTop || top + CELL_H * k > stage.scrollTop + stage.clientHeight) {
      stage.scrollTop = top - (stage.clientHeight - CELL_H * k) / 2;
    }
  }

  /** The pointer in sheet pixels. */
  private at(e: PointerEvent): { x: number; y: number } {
    const rect = this.overlay.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * this.overlay.width / rect.width,
      y: (e.clientY - rect.top) * this.overlay.height / rect.height,
    };
  }

  private onDown(e: PointerEvent): void {
    const cur = this.ctx.current();
    if (!cur || e.button !== 0) return;
    const { x, y } = this.at(e);
    const { cols, rows } = sheetGrid(cur.file.width, cur.file.height);
    const row = Math.min(rows - 1, Math.max(0, Math.floor(y / CELL_H)));
    const col = Math.min(cols - 1, Math.max(0, Math.floor(x / CELL_W)));
    this.ctx.selectCell({ row, col });
    if (this.ctx.state.original) return;
    if (e.shiftKey) {
      this.startCellDrag(e, { row, col });
      return;
    }
    const m = scopeMods(this.ctx.current()?.mods, this.ctx.state.scope, row, col);
    this.drag = { pointer: e.pointerId, x, y, offsetX: m.offsetX, offsetY: m.offsetY, moved: false };
    this.overlay.setPointerCapture(e.pointerId);
  }

  /** Where the pixels of cell (row, col) of the current sheet are before its shift and scale. */
  cellStats(row: number, col: number): PixelStats | null {
    const cur = this.ctx.current();
    return cur && this.source ? this.renderer.cellStats(this.source, cur.mods, row, col) : null;
  }

  /** Whether cell (row, col) of the current sheet shows nothing. */
  isBlank(row: number, col: number): boolean {
    const cur = this.ctx.current();
    return !cur || !this.source || this.renderer.isBlank(this.source, cur.mods, row, col);
  }

  // ---------- Shift+drag of a cell ----------

  private startCellDrag(e: PointerEvent, src: CellPos): void {
    const cur = this.ctx.current();
    if (!cur || !this.source) return;
    this.cellDrag = { pointer: e.pointerId, src, merge: e.ctrlKey || e.metaKey, over: null, trash: false };
    this.ghost.width = CELL_W;
    this.ghost.height = CELL_H;
    this.renderer.drawCell(this.ghost.getContext("2d")!, this.source, cur.mods, src.row, src.col, 0, 0);
    this.ghost.style.width = `${CELL_W * GHOST_SCALE}px`;
    this.ghost.style.height = `${CELL_H * GHOST_SCALE}px`;
    this.ghost.hidden = false;
    this.trash.hidden = false;
    this.overlay.setPointerCapture(e.pointerId);
    this.overlay.classList.add("is-dragging");
    this.moveCellDrag(e);
  }

  private moveCellDrag(e: PointerEvent): void {
    const d = this.cellDrag!;
    const cur = this.ctx.current();
    d.merge = e.ctrlKey || e.metaKey;
    this.ghost.classList.toggle("merge", d.merge);
    this.ghost.style.left = `${e.clientX - CELL_W * GHOST_SCALE / 2}px`;
    this.ghost.style.top = `${e.clientY - CELL_H * GHOST_SCALE / 2}px`;
    const t = this.trash.getBoundingClientRect();
    d.trash = e.clientX >= t.left && e.clientX <= t.right && e.clientY >= t.top && e.clientY <= t.bottom;
    this.trash.classList.toggle("hot", d.trash);
    const r = this.overlay.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
    let over: CellPos | null = null;
    if (inside && cur && !d.trash) {
      const { x, y } = this.at(e);
      const { cols, rows } = sheetGrid(cur.file.width, cur.file.height);
      over = { row: Math.min(rows - 1, Math.floor(y / CELL_H)), col: Math.min(cols - 1, Math.floor(x / CELL_W)) };
      if (over.row === d.src.row && over.col === d.src.col) over = null;
    }
    if (over?.row !== d.over?.row || over?.col !== d.over?.col || d.trash) {
      d.over = over;
      this.drawGuides();
    }
  }

  private endCellDrag(drop: boolean): void {
    const d = this.cellDrag!;
    this.cellDrag = null;
    this.ghost.hidden = true;
    this.trash.hidden = true;
    this.trash.classList.remove("hot");
    this.overlay.classList.remove("is-dragging");
    this.drawGuides();
    if (!drop) return;
    if (d.trash) this.ctx.moveCell("empty", d.src);
    else if (d.over) this.ctx.moveCell(d.merge ? "merge" : "drop", d.src, d.over);
  }

  private onMove(e: PointerEvent): void {
    if (this.cellDrag?.pointer === e.pointerId) {
      this.moveCellDrag(e);
      return;
    }
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) return;
    const { x, y } = this.at(e);
    const dx = Math.round(x - d.x), dy = Math.round(y - d.y);
    if (!d.moved && Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    d.moved = true;
    this.overlay.classList.add("is-dragging");
    this.pending = { x: d.offsetX + dx, y: d.offsetY + dy };
    if (!this.frame) this.frame = requestAnimationFrame(() => this.flush());
  }

  /** Applies the pending drag offset (once per frame). */
  private flush(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    const p = this.pending;
    this.pending = null;
    if (p) this.ctx.editMods((m) => ({ ...m, offsetX: p.x, offsetY: p.y }));
  }
}
