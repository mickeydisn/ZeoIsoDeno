/// <reference lib="dom" />
/**
 * Right column:
 *  - Modifiers: the scope tabs (sheet, selected row, selected cell) and the
 *    modifiers of that scope: shift, scale (and scale X / Y), flip, mirror,
 *    colours; then what the selected cell is drawn with (the three summed).
 *  - Sheet (first): its name (Rename), what is modified, where the result goes,
 *    a link to the Row Composer.
 * The fields are in index.html; render() only writes their values (never into
 * the field being typed in).
 */
import { byId, h, writeIdle } from "../../../../libs/web/dom.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import { type NumRange, typedNum } from "@iso-engine/core/num.ts";
import { fixedName } from "@iso-engine/asset/fixedSheet.ts";
import { sheetFileName } from "@iso-engine/asset/sheet/rename.ts";
import { cellKey, sheetGrid } from "@iso-engine/asset/sheet/cells.ts";
import {
  cellKey,
  effectiveMods,
  isDefaultMods,
  MIRRORS,
  modCounts,
import { isDefaultMods, MIRRORS, RANGE } from "@iso-engine/asset/sheet/mods.ts";
  RANGE,
  scopeMods,
  sheetGrid,
  sheetModsEmpty,
} from "@iso-engine/asset/sheet/model.ts";
import type { Mirror, Mods, Scope } from "../types.ts";
import type { AppContext } from "./context.ts";

type NumKey =
  | "offsetX"
  | "offsetY"
  | "scale"
  | "scaleX"
  | "scaleY"
  | "hue"
  | "sat"
  | "con"
  | "bri";

const TONES: [NumKey, string, NumRange][] = [
  ["hue", "Hue °", RANGE.hue],
  ["sat", "Saturation", RANGE.tone],
  ["con", "Contrast", RANGE.tone],
  ["bri", "Light", RANGE.tone],
];

const SCOPE_TEXT: Record<Scope, string> = {
  sheet: "Edits every cell of the sheet.",
  row: "Edits every cell of the selected row, added to the sheet.",
  cell: "Edits the selected cell only, added to the sheet and its row.",
};

export class InspectorView {
  private readonly num: [HTMLInputElement, NumKey, NumRange][] = [
    [byId<HTMLInputElement>("modX"), "offsetX", RANGE.offset],
    [byId<HTMLInputElement>("modY"), "offsetY", RANGE.offset],
    [byId<HTMLInputElement>("modScale"), "scale", RANGE.scale],
    [byId<HTMLInputElement>("modScaleX"), "scaleX", RANGE.scale],
    [byId<HTMLInputElement>("modScaleY"), "scaleY", RANGE.scale],
  ];
  private readonly tones: {
    key: NumKey;
    row: HTMLElement;
    range: HTMLInputElement;
    input: HTMLInputElement;
  }[] = [];
  private readonly flip = byId<HTMLInputElement>("modFlip");
  private readonly mirror = byId<HTMLSelectElement>("modMirror");

  constructor(private readonly ctx: AppContext) {
    this.mirror.replaceChildren(
      ...MIRRORS.map(([v, label]) => h("option", { value: String(v) }, label)),
    );
    for (const [key, label, range] of TONES) {
      const attrs = {
        min: String(range.min),
        max: String(range.max),
        step: "1",
        "aria-label": label,
      };
      const rangeEl = h("input", { type: "range", attrs, value: "0" });
      const input = h("input", { type: "number", attrs, value: "0" });
      const row = h("label", { class: "tone" }, label, rangeEl, input);
      byId("tones").append(row);
      this.tones.push({ key, row, range: rangeEl, input });
      rangeEl.addEventListener("input", () => this.setNum(key, rangeEl, range));
      input.addEventListener("input", () => this.setNum(key, input, range));
      rangeEl.addEventListener(
        "dblclick",
        () => ctx.editMods((m) => ({ ...m, [key]: 0 })),
      );
    }
    for (const [input, key, range] of this.num) {
      input.addEventListener("input", () => this.setNum(key, input, range));
    }
    this.flip.addEventListener(
      "change",
      () => ctx.editMods((m) => ({ ...m, flipH: this.flip.checked })),
    );
    this.mirror.addEventListener(
      "change",
      () =>
        ctx.editMods((m) => ({
          ...m,
          mirror: Number(this.mirror.value) as Mirror,
        })),
    );
    byId("modSec").addEventListener("click", (e) => {
      const tab = (e.target as Element).closest<HTMLButtonElement>(
        "[data-scope]",
      );
      if (tab && !tab.disabled) ctx.setScope(tab.dataset.scope as Scope);
    });
    byId("btnResetScope").addEventListener("click", () => ctx.resetScope());
    byId("btnClearSheet").addEventListener("click", () => ctx.clearSheet());
    const name = byId<HTMLInputElement>("sheetName");
    name.addEventListener("input", () => this.renderRename());
    byId("renameForm").addEventListener("submit", (e) => {
      e.preventDefault();
      void ctx.renameSheet(name.value);
    });
    byId("btnRestoreCell").addEventListener(
      "click",
      () => ctx.state.cell && ctx.moveCell("restore", ctx.state.cell),
    );
    byId("btnEmptyCell").addEventListener(
      "click",
      () => ctx.state.cell && ctx.moveCell("empty", ctx.state.cell),
    );
  }

  private setNum(key: NumKey, input: HTMLInputElement, range: NumRange): void {
    this.ctx.editMods((m) => ({
      ...m,
      [key]: typedNum(input.value, range, m[key]),
    }));
  }

  render(): void {
    const { state } = this.ctx;
    const cur = this.ctx.current();
    const { scope, cell } = state;

    // Scope tabs and label.
    for (
      const tab of byId("modSec").querySelectorAll<HTMLButtonElement>(
        "[data-scope]",
      )
    ) {
      tab.title = SCOPE_TEXT[tab.dataset.scope as Scope];
      tab.disabled = !cur || (tab.dataset.scope !== "sheet" && !cell);
      tab.setAttribute("aria-selected", String(tab.dataset.scope === scope));
    }
    byId("scopeLabel").textContent = !cur
      ? ""
      : scope === "sheet"
      ? "sheet"
      : scope === "row"
      ? `row ${cell!.row}`
      : `cell ${cell!.row}:${cell!.col}`;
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
    this.renderTotal();

    this.renderSheet();
  }

  /** The selected cell's modifiers once the sheet, row and cell are summed: what it is drawn with. */
  private renderTotal(): void {
    const cur = this.ctx.current();
    const cell = this.ctx.state.cell;
    const box = byId("cellTotal");
    box.hidden = !cur || !cell;
    if (!cur || !cell) return;
    const m = effectiveMods(cur.mods, cell.row, cell.col);
    const n = (v: number) => (Math.round(v * 1000) / 1000).toString();
    const parts = [
      `${n(m.offsetX)}, ${n(m.offsetY)}`,
      m.scaleX === 1 && m.scaleY === 1
        ? `×${n(m.scale)}`
        : `×${n(m.scale)} (${n(m.scaleX)}, ${n(m.scaleY)})`,
      m.flipH && "flipped",
      m.mirror && MIRRORS[m.mirror][1].toLowerCase(),
      (m.hue || m.sat || m.con || m.bri) &&
      `hue ${m.hue} sat ${m.sat} con ${m.con} light ${m.bri}`,
    ].filter(Boolean).join(" · ");
    box.title = "What the cell is drawn with: sheet + row + cell";
    box.replaceChildren(h("dt", null, "Total"), h("dd", null, parts));
  }

  /** What the selected cell shows: its own source cell, or the cells moved into it. */
  private renderContent(): void {
    const cur = this.ctx.current();
    const cell = this.ctx.state.cell;
    const box = byId("cellContent");
    box.hidden = !cur || !cell;
    if (!cur || !cell) return;
    const layers = cur.mods?.layers[cellKey(cell.row, cell.col)];
    const text = byId("contentText");
    text.hidden = !layers;
    text.textContent = !layers
      ? ""
      : layers.length
      ? `Shows ${layers.map((l) => l.from).join(" + ")}.`
      : "Empty.";
    byId<HTMLButtonElement>("btnRestoreCell").disabled = !layers;
    byId<HTMLButtonElement>("btnEmptyCell").disabled = !!layers &&
      !layers.length;
  }

  /** Rename is on when the name typed differs from the sheet's. */
  private renderRename(): void {
    const cur = this.ctx.current();
    const typed = byId<HTMLInputElement>("sheetName").value.trim();
    byId<HTMLButtonElement>("btnRename").disabled = !cur || !typed ||
      sheetFileName(typed) === cur.file.name;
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
    const name = byId<HTMLInputElement>("sheetName");
    name.disabled = !cur;
    // Not while the name is being typed: a redraw would undo it.
    if (document.activeElement !== name || !cur) {
      name.value = cur ? cur.file.name.replace(/\.png$/i, "") : "";
    }
    this.renderRename();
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
    const row = (
      dt: string,
      dd: string,
    ) => [h("dt", null, dt), h("dd", null, dd)];
    stats.replaceChildren(
      ...row("Grid", `${grid.cols} × ${grid.rows} cells`),
      ...row(
        "Modified",
        [
          c.sheet && "sheet",
          c.rows && `${c.rows} rows`,
          c.cells && `${c.cells} cells`,
          c.moved && `${c.moved} moved cells`,
          c.masks && `${c.masks} masked rows`,
          c.derived && `${c.derived} generated rows`,
        ].filter(Boolean).join(", ") || "nothing",
      ),
      ...row("Output", out),
    );
    const dirty = this.ctx.isSheetDirty(entry, file.name);
    const empty = sheetModsEmpty(cur.mods);
    const savedEmpty = sheetModsEmpty(entry.saved[file.name]);
    let text = "", warn = false;
    if (file.onlyFixed) {
      text = `${file.name} is missing: ${
        fixedName(file.name)
      } is shown as the source. Saving first copies it to ${file.name}, then writes the result as ${
        fixedName(file.name)
      }.`;
      warn = true;
    } else if (empty && file.fixed && !savedEmpty) {
      text = `Saving removes ${
        fixedName(file.name)
      }: the Row Composer reads the original again.`;
    } else if (empty && file.fixed) {
      text = `${
        fixedName(file.name)
      } exists but has no modifier here (made by another tool). The Row Composer reads it.`;
    } else if (!empty && file.fixed && savedEmpty) {
      text = `Saving replaces the existing ${
        fixedName(file.name)
      } (made by another tool).`;
      warn = true;
    } else if (!empty && dirty) {
      text = `Saving writes ${
        fixedName(file.name)
      }: the Row Composer reads it in place of ${file.name}.`;
    } else if (!empty) {
      text = `The Row Composer reads ${
        fixedName(file.name)
      } in place of ${file.name}.`;
    }
    // Only what needs attention: the usual "saving writes _fixed.png" goes without saying.
    note.textContent = warn ? text : "";
    note.classList.toggle("warn", warn);
    link.href = appHref(
      `/asset-composer/#${encodeURIComponent(entry.dir)}/${
        encodeURIComponent(file.name.replace(/\.png$/i, ""))
      }`,
    );
  }
}
