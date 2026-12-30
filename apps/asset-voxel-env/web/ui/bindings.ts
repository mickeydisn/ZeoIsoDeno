/// <reference lib="dom" />
/** Header controls, undo / redo, keyboard shortcuts and the address. */
import { mountUndo } from "../../../../libs/web/undoButtons.ts";
import { byId, isTyping, warnBeforeUnload } from "../../../../libs/web/dom.ts";
import { deleteModel, duplicateModel } from "../files.ts";
import { addSheet } from "../edits.ts";
import { firstSel, fromHash, stepSelection, validSel } from "../selection.ts";
import type { VoxelEnvApp } from "../app.ts";

export function bindControls(app: VoxelEnvApp): void {
  const zoom = byId<HTMLInputElement>("viewZoom"),
    grid = byId<HTMLInputElement>("showGrid"),
    old = byId<HTMLInputElement>("showOld");
  zoom.value = String(app.prefs.zoom), grid.checked = app.prefs.grid, old.checked = app.prefs.old;
  zoom.addEventListener(
    "change",
    () =>
      app.setPref({
        zoom: Math.max(1, Math.min(4, Math.round(+zoom.value) || 1)),
      }),
  );
  grid.addEventListener("change", () => app.setPref({ grid: grid.checked }));
  old.addEventListener("change", () => app.setPref({ old: old.checked }));
  const solid = byId<HTMLInputElement>("show3d");
  solid.checked = app.prefs.view3d !== false;
  solid.addEventListener("change", () => app.setPref({ view3d: solid.checked }));
  byId("btnReload").addEventListener("click", () => app.reload());
  byId("btnRevert").addEventListener("click", () => app.revert());
  const step = (way: "undo" | "redo") => {
    if (app.history.step(app.models, app.sheets, way)) app.select(validSel(app, app.sel) ?? firstSel(app), true);
  };
  app.refreshUndo = mountUndo({
    before: byId("btnRevert"),
    undo: () => step("undo"),
    redo: () => step("redo"),
    canUndo: () => app.history.canUndo,
    canRedo: () => app.history.canRedo,
    seal: () => app.history.seal(),
  });
  byId("btnSave").addEventListener("click", () => app.save());
  byId("btnSaveAll").addEventListener("click", () => app.saveAll());
  byId("btnAddSheet").addEventListener("click", () => addSheet(app));
  byId("btnDuplicate").addEventListener("click", () => duplicateModel(app));
  byId("btnDelete").addEventListener("click", () => deleteModel(app));
  byId("seedPrev").addEventListener(
    "click",
    () => app.setSeed(app.seed() - 16),
  );
  byId("seedNext").addEventListener(
    "click",
    () => app.setSeed(app.seed() + 16),
  );

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      app.save();
    } else if (
      !isTyping() && (e.key === "ArrowDown" || e.key === "ArrowUp")
    ) {
      e.preventDefault();
      stepSelection(app, e.key === "ArrowDown" ? 1 : -1);
    }
  });
  globalThis.addEventListener("hashchange", () => {
    const s = fromHash(app);
    if (s) app.select(s);
  });
  warnBeforeUnload(() => app.anyDirty());
}
