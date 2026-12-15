/// <reference lib="dom" />
/**
 * Right column, collapsible sections:
 *  - Group: the shown group (name, layout, export file, or folder for an
 *    animation group, link to the Asset Manager, delete). Showing another group opens it and closes Cell.
 *  - Animation (only for a group of the anim layout): play the rows as
 *    animations instead of their frames grid, frame rate, axis.
 *  - Row: the selected row (its grip, or the row of the selected cell): its
 *    source sheet and place, its group (move it), and a link to that sheet in
 *    the Sheet Editor (the sheets are fixed there, not here).
 *  - Cell: the params of the selected cell. Selecting a cell opens it.
 * The guides (header) are bound here too.
 */
import { ASSET_DIRECTORY_PATH } from "../../../../IsoConf/Constant.ts";
import { appHref } from "../../../lib/web/appNav.ts";
import { h, writeIdle } from "../../../lib/web/dom.ts";
import { fixedName } from "../../../lib/engine/asset/fixedSheet.ts";
import { clampNum, typedNum } from "../../../lib/engine/core/num.ts";
import { CELL_H, NOT_USED, RANGE } from "../../../lib/engine/asset/composer/constants.ts";
import { cellsOf, normalizeCell } from "../../../lib/engine/asset/composer/config.ts";
import { deleteGroup, moveRow, renameGroup } from "../../../lib/engine/asset/composer/groups.ts";
import {
  cellLabel,
  groupLayouts,
  isLayout,
  type Layout,
  layoutGeometry,
  layoutLabel,
  LAYOUTS,
  layoutOf,
} from "../../../lib/engine/asset/composer/layout.ts";
import { animFields } from "../../../lib/web/animPreview.ts";
import type { ComposerContext } from "./context.ts";

/** Value of the layout select when the group is empty or mixed. */
const NO_LAYOUT = "";

export class InspectorView {
  /** Called when a guide option changed (the app repaints every row). */
  onGuidesChange: () => void = () => {};
  /** Called when Play or the axis of the animation changed (the app redraws the stage). */
  onAnimChange: () => void = () => {};
  /** Group and cell last shown: a change opens/closes the sections. */
  private shownGroup = "";
  private shownCell = "";
  private shownRow = "";

  constructor(private readonly ctx: ComposerContext) {
    ctx.els.groupLayoutSel.replaceChildren(
      h("option", { value: NO_LAYOUT, hidden: true }, "Mixed or empty"),
      ...LAYOUTS.map(([value, text]) => h("option", { value }, text)),
    );
    ctx.els.animBody.replaceChildren(animFields(ctx.anim, (key) => {
      this.syncAnimLabel();
      // The ticker reads the frame rate live: only Play and Axis redraw the stage.
      if (key !== "fps") this.onAnimChange();
    }));
    this.syncAnimLabel();
    this.bind();
  }

  /** Shows the selected cell's values (inputs being typed in are left alone). */
  sync(): void {
    const { els, state, selection: sel } = this.ctx;
    els.selPanel.hidden = !sel;
    els.selEmpty.hidden = !!sel;
    const key = sel ? `${sel.file}#${sel.index}#${sel.col}` : "";
    if (key && key !== this.shownCell) els.cellSec.open = true;
    this.shownCell = key;
    this.syncRow();
    if (!sel) {
      els.selLabel.textContent = "No cell";
      return;
    }
    const layout = layoutOf(state, sel.file);
    const layoutCell = layoutGeometry(layout).cells[sel.col];
    const dir = layoutCell ? cellLabel(layoutCell) : "";
    const cell = normalizeCell(cellsOf(state, sel.file, sel.index)[sel.col]);
    els.selLabel.textContent = `R${sel.index} ${dir}`;
    els.sheetFile.textContent = `${sel.file} · row ${sel.index} · ${dir}`;
    writeIdle(els.cellX, cell.offsetX);
    writeIdle(els.cellY, cell.offsetY);
    writeIdle(els.cellScale, cell.scale);
  }

  /**
   * The selected row: where it comes from, its group, and the link that
   * opens its sheet (on this row) in the Sheet Editor.
   */
  private syncRow(): void {
    const { els, state, library, selectedRow: sel } = this.ctx;
    const row = sel ? library.row(sel.file, sel.index) : undefined;
    const key = row ? `${row.file}#${row.index}` : "";
    if (key && key !== this.shownRow) els.rowSec.open = true;
    this.shownRow = key;
    els.rowPanel.hidden = !row;
    els.rowEmpty.hidden = !!row;
    if (!row) {
      els.rowLabel.textContent = "No row";
      return;
    }
    els.rowLabel.textContent = `R${row.index}`;
    const dir = this.ctx.sourceDir();
    const y = row.index * row.height;
    const srcH = Math.min(row.height, row.sheetH - y);
    const fixed = this.ctx.isFixed(row.file);
    const group = state.groups.find((g) => g.rows.some((r) => r.file === row.file && r.index === row.index))?.name ?? NOT_USED;
    const info: [string, string, boolean?][] = [
      ["File", row.file],
      ["Folder", dir === null ? this.ctx.workspaceName() : `${this.ctx.sourceRoot()}/${dir}`],
      ["Read", fixed ? `${fixedName(row.file)} (Sheet Editor)` : "original, not fixed yet"],
      ["Sheet", `${row.sheetW}×${row.sheetH}`],
      ["Row", `${row.index} · y ${y}–${y + row.height}`],
      ["Layout", `${layoutLabel(row.layout)} · ${row.width}×${row.height}`],
      ["Cells", String(layoutGeometry(row.layout).cells.length)],
    ];
    if (srcH < row.height) info.push(["Source", `${srcH}px high only (sheet ends)`, true]);
    els.rowInfo.replaceChildren(
      ...info.flatMap(([term, value, warn]) => [h("dt", null, term), h("dd", { class: warn ? "warn" : "" }, value)]),
    );
    if (document.activeElement !== els.rowGroup) {
      els.rowGroup.replaceChildren(...state.groups.map((g) => h("option", { value: g.name }, g.name)));
      els.rowGroup.value = group;
    }
    els.rowLink.hidden = dir === null;
    if (dir === null) return;
    // The Sheet Editor's grid rows are CELL_H high: open it on the first band of this row.
    const band = Math.floor(y / CELL_H);
    els.rowLink.href = appHref(`/asset-sheet-editor/#${encodeURIComponent(dir)}/${encodeURIComponent(row.file)}/${band}`);
  }

  /** Shows the group on the stage: name, rows, layout, export file and its Asset Manager link. */
  syncGroup(): void {
    const { els, state } = this.ctx;
    const group = state.groups.find((g) => g.name === state.activeGroup) ?? state.groups[0];
    if (group.name !== this.shownGroup) {
      // Another group: show its section, fold the cell one.
      this.shownGroup = group.name;
      els.groupSec.open = true;
      els.cellSec.open = false;
    }
    this.syncGroupInfo(group.name, group.rows.length);
  }

  private syncGroupInfo(name: string, rows: number): void {
    const { els } = this.ctx;
    const pinned = name === NOT_USED;
    els.groupRows.textContent = `${rows} row${rows === 1 ? "" : "s"}`;
    writeIdle(els.groupName, name);
    els.groupName.disabled = pinned;
    els.btnDeleteGroup.hidden = pinned;
    const target = pinned ? "" : this.ctx.exportPath(name);
    const files = !this.ctx.isAnimGroup(name) ? "" : rows > 1 ? `/anim-1…${rows}.png` : "/anim-1.png";
    els.groupTarget.textContent = pinned
      ? "Rows in no group. Not exported."
      : `Export: ${target}${files}${rows ? (files ? ` (one PNG per animation)` : "") : " (empty: not exported)"}`;
    const prefix = ASSET_DIRECTORY_PATH.replace(/\/+$/, "") + "/";
    const sheet = target.startsWith(prefix) ? target.slice(prefix.length) : "";
    els.groupLink.hidden = !sheet;
    if (sheet) els.groupLink.href = appHref(`/asset-manager/#${encodeURI(sheet)}`);
    this.syncGroupLayout(name, pinned);
  }

  /** The group's layout, and whether the Asset Manager reads its sheet the same way. */
  private syncGroupLayout(name: string, pinned: boolean): void {
    const { els, state } = this.ctx;
    const layouts = groupLayouts(state, name);
    const asset = pinned ? null : this.ctx.assetLayout(name);
    const single = layouts.length === 1 ? layouts[0] : null;
    if (document.activeElement !== els.groupLayoutSel) els.groupLayoutSel.value = single ?? NO_LAYOUT;
    els.groupLayoutSel.disabled = pinned || !layouts.length;
    let text = "", warn = false;
    if (pinned) text = `${NOT_USED} takes rows of any layout.`;
    else if (layouts.length > 1) {
      text = `Mixed layouts (${layouts.map(layoutLabel).join(", ")}): pick one to cut every sheet of the group alike.`;
      warn = true;
    } else if (!layouts.length) {
      text = asset ? `Empty. The Asset Manager reads this sheet as "${layoutLabel(asset)}".` : "Empty: drop rows on it.";
    } else if (asset && asset !== single) {
      text = `The Asset Manager reads this sheet as "${layoutLabel(asset)}".`;
      warn = true;
    }
    this.layoutHint(text, warn, !pinned && !!asset && layouts.length > 0 && asset !== single ? asset : null);
    els.animSec.hidden = !layouts.includes("anim");
  }

  private syncAnimLabel(): void {
    const { anim, els } = this.ctx;
    els.animLabel.textContent = anim.play ? `${anim.fps} fps · ${anim.axis}` : "off";
  }

  private layoutHint(text: string, warn: boolean, fix: Layout | null): void {
    const { els } = this.ctx;
    els.groupLayout.textContent = text;
    els.groupLayout.classList.toggle("warn", warn);
    els.btnAssetLayout.hidden = !fix;
    if (fix) {
      els.btnAssetLayout.textContent = `Use "${layoutLabel(fix)}"`;
      els.btnAssetLayout.dataset.layout = fix;
    }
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
    const cellInputs = [els.cellX, els.cellY, els.cellScale];
    for (const input of cellInputs) {
      input.addEventListener("input", () => this.readCell());
      input.addEventListener("blur", () => this.sync());
    }
    els.btnResetCell.addEventListener("click", () => {
      const sel = this.ctx.selection;
      if (!sel) return;
      cellsOf(state, sel.file, sel.index)[sel.col] = normalizeCell(null);
      this.sync();
      this.ctx.paramsChanged(sel.file);
    });

    els.groupName.addEventListener("change", () => {
      const oldName = state.activeGroup;
      let renamed = false;
      this.ctx.edit(() => (renamed = renameGroup(state, oldName, els.groupName.value)));
      if (!renamed) els.groupName.value = state.activeGroup;
    });
    els.groupName.addEventListener("keydown", (event) => {
      if (event.key === "Enter") els.groupName.blur();
    });
    const setLayout = (layout: string | undefined) => {
      if (isLayout(layout)) this.ctx.setGroupLayout(state.activeGroup, layout);
    };
    els.groupLayoutSel.addEventListener("change", () => {
      setLayout(els.groupLayoutSel.value);
      els.groupLayoutSel.blur();
    });
    els.btnAssetLayout.addEventListener("click", () => setLayout(els.btnAssetLayout.dataset.layout));
    els.rowGroup.addEventListener("change", () => {
      const row = this.ctx.selectedRow;
      const target = els.rowGroup.value;
      els.rowGroup.blur();
      if (!row || !target) return;
      this.ctx.edit(() => moveRow(state, row.file, row.index, target));
      this.ctx.status(`${row.file} row ${row.index} moved to ${target}.`);
    });

    els.btnDeleteGroup.addEventListener("click", () => {
      const name = state.activeGroup;
      if (name === NOT_USED || !confirm(`Delete group "${name}"? Its rows return to ${NOT_USED}.`)) return;
      this.ctx.edit(() => deleteGroup(state, name), { resetScroll: true });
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
