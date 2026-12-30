/// <reference lib="dom" />
/** Header controls and keyboard shortcuts. */
import { byId, isTyping } from "../../../../libs/web/dom.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import { RANGE } from "@iso-engine/asset/sheet/mods.ts";
import type { Mirror } from "../types.ts";
import type { SheetFilter } from "./context.ts";
import { revert } from "../edits.ts";
import { load } from "../load.ts";
import { save, saveCurrent } from "../save.ts";
import { saveUi } from "../uiState.ts";
import type { SheetEditorApp } from "../app.ts";
import { SCALE } from "../uiState.ts";

export function bindHeader(app: SheetEditorApp): void {
  const scale = byId<HTMLInputElement>("viewScale");
  const search = byId<HTMLInputElement>("search");
  const filter = byId<HTMLSelectElement>("filter");
  const { guides } = app.state;
  const checks: [string, (v: boolean) => void, boolean][] = [
    ["showGrid", (v) => guides.grid = v, guides.grid],
  ];
  for (const [id, set, value] of checks) {
    const el = byId<HTMLInputElement>(id);
    el.checked = value;
    el.addEventListener("change", () => {
      set(el.checked);
      saveUi(app);
      app.stage.drawGuides();
    });
  }
  byId<HTMLInputElement>("showOriginal").addEventListener(
    "change",
    (e) => setOriginal(app, (e.target as HTMLInputElement).checked),
  );

  scale.value = String(app.state.scale);
  applyScale(app);
  scale.addEventListener("change", () => {
    app.state.scale = clampNum(scale.value, SCALE, app.state.scale);
    scale.value = String(app.state.scale);
    applyScale(app);
    saveUi(app);
  });
  search.value = app.state.search;
  filter.value = app.state.filter;
  search.addEventListener("input", () => {
    app.state.search = search.value;
    app.list.render();
  });
  filter.addEventListener("change", () => {
    app.state.filter = filter.value as SheetFilter;
    saveUi(app);
    app.list.render();
  });
  byId("btnReload").addEventListener("click", () => {
    if (
      app.state.dirs.some((d) => app.isDirDirty(d)) &&
      !confirm("Drop the changes not saved?")
    ) return;
    void load(app);
  });
  byId("btnRevert").addEventListener("click", () => revert(app));
  byId("btnSave").addEventListener("click", () => saveCurrent(app));
  byId("btnForce").addEventListener("click", () => {
    const cur = app.current();
    if (cur) void save(app, [cur.entry], true);
  });
  byId("btnSaveAll").addEventListener(
    "click",
    () => void save(app, app.state.dirs.filter((d) => app.isDirDirty(d))),
  );
}

export function setOriginal(app: SheetEditorApp, on: boolean): void {
  app.state.original = on;
  byId<HTMLInputElement>("showOriginal").checked = on;
  app.stage.drawCells();
  app.inspector.render();
  app.tileIso.render();
}

export function bindKeys(app: SheetEditorApp): void {
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur();
      saveCurrent(app);
      return;
    }
    if (isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 10 : 1;
    const nudge: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const key = e.key;
    if (nudge[key]) {
      const [dx, dy] = nudge[key];
      app.editMods((m) => ({
        ...m,
        offsetX: m.offsetX + dx,
        offsetY: m.offsetY + dy,
      }));
    } else if (e.code === "BracketLeft" || e.code === "BracketRight") {
      const ds = (e.shiftKey ? 0.1 : 0.01) *
        (e.code === "BracketLeft" ? -1 : 1);
      app.editMods((m) => ({
        ...m,
        scale: clampNum(m.scale + ds, RANGE.scale, m.scale),
      }));
    } else if (key === "1" || key === "2" || key === "3") {
      app.setScope((["sheet", "row", "cell"] as const)[Number(key) - 1]);
    } else if (key.toLowerCase() === "f") {
      app.editMods((m) => ({ ...m, flipH: !m.flipH }));
    } else if (key.toLowerCase() === "m") {
      app.editMods((m) => ({
        ...m,
        mirror: ((m.mirror + 1) % 3) as Mirror,
      }));
    } else if (key.toLowerCase() === "o") {
      setOriginal(app, !app.state.original);
    } else if ((key === "Delete" || key === "Backspace") && app.state.cell) {
      app.moveCell("empty", app.state.cell);
    } else if (key === "Escape") {
      app.selectCell(null);
    } else if (key === "PageDown" || key === "PageUp") {
      stepSheet(app, key === "PageDown" ? 1 : -1);
    } else return;
    e.preventDefault();
  });
}

/** Selects the next / previous sheet of the list. */
export function stepSheet(app: SheetEditorApp, delta: number): void {
  const items = [
    ...document.querySelectorAll<HTMLElement>(
      "#fileList .menu-item[data-file]",
    ),
  ];
  if (!items.length) return;
  const sel = app.state.selected;
  const i = items.findIndex((el) => el.dataset.dir === sel?.dir && el.dataset.file === sel?.file);
  const next = items[Math.max(0, Math.min(items.length - 1, i < 0 ? 0 : i + delta))];
  app.select(next.dataset.dir!, next.dataset.file!);
  document.querySelector(`#fileList .menu-item.is-active`)?.scrollIntoView({
    block: "nearest",
  });
}

export function applyScale(app: SheetEditorApp): void {
  byId("sheetEditor").style.setProperty("--scale", String(app.state.scale));
}
