/// <reference lib="dom" />
/**
 * Right column:
 *  - Modifiers: the scope tabs (sheet, selected row, selected cell) and the
 *    modifiers of that scope: shift, scale (and scale X / Y), flip, mirror, colours.
 *  - Sheet: what is modified, where the result goes, a link to the Row Composer.
 * The fields are in index.html; render() only writes their values (never into
 * the field being typed in).
 */
import { byId, h, writeIdle } from "../../../lib/web/dom.ts";
import { appHref } from "../../../lib/web/appNav.ts";
import { typedNum, type NumRange } from "../../../lib/engine/core/num.ts";
import { fixedName } from "../../../lib/engine/asset/fixedSheet.ts";
import { cellKey, isDefaultMods, MIRRORS, modCounts, RANGE, scopeMods, sheetGrid, sheetModsEmpty } from "../../../lib/engine/asset/sheet/model.ts";
import type { Mirror, Mods, Scope } from "../types.ts";
import type { AppContext } from "./context.ts";

type NumKey = "offsetX" | "offsetY" | "scale" | "scaleX" | "scaleY" | "hue" | "sat" | "con" | "bri";

const TONES: [NumKey, string, NumRange][] = [
  ["hue", "Hue °", RANGE.hue],
  ["sat", "Saturation", RANGE.tone],
  ["con", "Contrast", RANGE.tone],
  ["bri", "Light", RANGE.tone],
];

const SCOPE_TEXT: Record<Scope, string> = {
  sheet: "Every cell of the sheet.",
  row: "Every cell of the selected row, on top of the sheet.",
  cell: "The selected cell only, on top of the sheet and its row.",
};

export class InspectorView {
  private readonly num: [HTMLInputElement, NumKey, NumRange][] = [
    [byId<HTMLInputElement>("modX"), "offsetX", RANGE.offset],
    [byId<HTMLInputElement>("modY"), "offsetY", RANGE.offset],
    [byId<HTMLInputElement>("modScale"), "scale", RANGE.scale],
    [byId<HTMLInputElement>("modScaleX"), "scaleX", RANGE.scale],
    [byId<HTMLInputElement>("modScaleY"), "scaleY", RANGE.scale],
  ];
  private readonly tones: { key: NumKey; row: HTMLElement; range: HTMLInputElement; input: HTMLInputElement }[] = [];
  private readonly flip = byId<HTMLInputElement>("modFlip");
  private readonly mirror = byId<HTMLSelectElement>("modMirror");

  constructor(private readonly ctx: AppContext) {
    this.mirror.replaceChildren(...MIRRORS.map(([v, label]) => h("option", { value: String(v) }, label)));
    for (const [key, label, range] of TONES) {
      const attrs = { min: String(range.min), max: String(range.max), step: "1", "aria-label": label };
      const rangeEl = h("input", { type: "range", attrs, value: "0" });
      const input = h("input", { type: "number", attrs, value: "0" });
      const row = h("label", { class: "tone" }, label, rangeEl, input);
      byId("tones").append(row);
      this.tones.push({ key, row, range: rangeEl, input });
      rangeEl.addEventListener("input", () => this.setNum(key, rangeEl, range));
      input.addEventListener("input", () => this.setNum(key, input, range));
      rangeEl.addEventListener("dblclick", () => ctx.editMods((m) => ({ ...m, [key]: 0 })));
    }
    for (const [input, key, range] of this.num) input.addEventListener("input", () => this.setNum(key, input, range));
    this.flip.addEventListener("change", () => ctx.editMods((m) => ({ ...m, flipH: this.flip.checked })));
    this.mirror.addEventListener("change", () => ctx.editMods((m) => ({ ...m, mirror: Number(this.mirror.value) as Mirror })));
    byId("modSec").addEventListener("click", (e) => {
      const tab = (e.target as Element).closest<HTMLButtonElement>("[data-scope]");
      if (tab && !tab.disabled) ctx.setScope(tab.dataset.scope as Scope);
    });
    byId("btnResetScope").addEventListener("click", () => ctx.resetScope());
    byId("btnClearSheet").addEventListener("click", () => ctx.clearSheet());
    byId("btnRestoreCell").addEventListener("click", () => ctx.state.cell && ctx.moveCell("restore", ctx.state.cell));
    byId("btnEmptyCell").addEventListener("click", () => ctx.state.cell && ctx.moveCell("empty", ctx.state.cell));
  }

  private setNum(key: NumKey, input: HTMLInputElement, range: NumRange): void {
    this.ctx.editMods((m) => ({ ...m, [key]: typedNum(input.value, range, m[key]) }));
  }

  render(): void {
    const { state } = this.ctx;
    const cur = this.ctx.current();
    const { scope, cell } = state;

    // Scope tabs and label.
    for (const tab of byId("modSec").querySelectorAll<HTMLButtonElement>("[data-scope]")) {
      tab.disabled = !cur || (tab.dataset.scope !== "sheet" && !cell);
      tab.setAttribute("aria-selected", String(tab.dataset.scope === scope));
    }
    byId("scopeLabel").textContent = !cur ? "" : scope === "sheet"
      ? "sheet"
      : scope === "row" ? `row ${cell!.row}` : `cell ${cell!.row}:${cell!.col}`;
    byId("scopeHint").textContent = cur
      ? SCOPE_TEXT[scope] + (cell ? "" : " Click a cell to edit a row or a cell.")
      : "Pick a sheet on the left.";
    byId("modBody").classList.toggle("is-off", !cur || state.original);

    // Values.
    const m: Mods = scopeMods(cur?.mods, scope, cell?.row ?? 0, cell?.col ?? 0);
    for (const [input, key] of this.num) writeIdle(input, m[key]);
    for (const t of this.tones) {
      writeIdle(t.input, m[t.key]);
      writeIdle(t.range, m[t.key]);
      t.row.classList.toggle("is-set", m[t.key] !== 0);
    }
    this.flip.checked = m.flipH;
    this.mirror.value = String(m.mirror);
    const reset = byId<HTMLButtonElement>("btnResetScope");
    reset.textContent = `Reset ${scope}`;
    reset.disabled = !cur || isDefaultMods(m);
    this.renderContent();

    this.renderSheet();
  }

  /** What the selected cell shows: its own source cell, or the cells moved into it. */
  private renderContent(): void {
    const cur = this.ctx.current();
    const cell = this.ctx.state.cell;
    const box = byId("cellContent");
    box.hidden = !cur || !cell;
    if (!cur || !cell) return;
    const layers = cur.mods?.layers[cellKey(cell.row, cell.col)];
    byId("contentText").textContent = !layers
      ? `Cell ${cell.row}:${cell.col} shows its own source cell. Shift+drag it onto another cell to copy, swap or merge.`
      : layers.length
      ? `Cell ${cell.row}:${cell.col} shows source cell ${layers.map((l) => l.from).join(" + ")} (bottom to top).`
      : `Cell ${cell.row}:${cell.col} is empty.`;
    byId<HTMLButtonElement>("btnRestoreCell").disabled = !layers;
    byId<HTMLButtonElement>("btnEmptyCell").disabled = !!layers && !layers.length;
  }

  private renderSheet(): void {
    const { state } = this.ctx;
    const cur = this.ctx.current();
    const stats = byId("sheetStats");
    const note = byId("sheetNote");
    const link = byId<HTMLAnchorElement>("composerLink");
    const clear = byId<HTMLButtonElement>("btnClearSheet");
    link.hidden = !cur;
    clear.disabled = !cur || sheetModsEmpty(cur.mods);
    if (!cur) {
      byId("sheetSize").textContent = "";
      stats.replaceChildren();
      note.textContent = "";
      return;
    }
    const { file, entry } = cur;
    const grid = sheetGrid(file.width, file.height);
    const c = modCounts(cur.mods);
    const out = `${state.root}/${entry.dir}/${fixedName(file.name)}`;
    byId("sheetSize").textContent = `${file.width}×${file.height}`;
    const row = (dt: string, dd: string) => [h("dt", null, dt), h("dd", null, dd)];
    stats.replaceChildren(
      ...row("Grid", `${grid.cols} × ${grid.rows} cells`),
      ...row("Modified", [c.sheet && "sheet", c.rows && `${c.rows} rows`, c.cells && `${c.cells} cells`, c.moved && `${c.moved} moved cells`].filter(Boolean).join(", ") || "nothing"),
      ...row("Config", `${state.confDir}/${entry.dir}.json`),
      ...row("Output", out),
    );
    const dirty = this.ctx.isSheetDirty(entry, file.name);
    const empty = sheetModsEmpty(cur.mods);
    const savedEmpty = sheetModsEmpty(entry.saved[file.name]);
    let text = "", warn = false;
    if (file.onlyFixed) {
      text = `${file.name} is missing: ${fixedName(file.name)} is shown as the source. Saving first copies it to ${file.name}, then writes the result as ${fixedName(file.name)}.`;
      warn = true;
    } else if (empty && file.fixed && !savedEmpty) text = `Saving removes ${fixedName(file.name)}: the Row Composer reads the original again.`;
    else if (empty && file.fixed) text = `${fixedName(file.name)} exists but has no modifier here (made by another tool). The Row Composer reads it.`;
    else if (!empty && file.fixed && savedEmpty) {
      text = `Saving replaces the existing ${fixedName(file.name)} (made by another tool).`;
      warn = true;
    } else if (!empty && dirty) text = `Saving writes ${fixedName(file.name)}: the Row Composer reads it in place of ${file.name}.`;
    else if (!empty) text = `The Row Composer reads ${fixedName(file.name)} in place of ${file.name}.`;
    note.textContent = text;
    note.classList.toggle("warn", warn);
    link.href = appHref(`/asset-composer/#${encodeURIComponent(entry.dir)}/${encodeURIComponent(file.name.replace(/\.png$/i, ""))}`);
  }
}
