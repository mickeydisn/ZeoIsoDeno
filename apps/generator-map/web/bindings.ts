/// <reference lib="dom" />
/** Map Generator: the listeners of the menus, the stage and the keys. */
import { byId, isTyping } from "../../../libs/web/dom.ts";
import { mountUndo } from "../../../libs/web/undoButtons.ts";
import { isDirty } from "@iso-engine/generator/map/viewer/model.ts";
import { type InspectorTab } from "./types.ts";
import { nextLayer } from "./ui/pipeline.ts";
import { unpin } from "./tile.ts";
import { type MapApp } from "./app.ts";

export function bindUndo(app: MapApp): void {
  const step = (way: "undo" | "redo") => {
    const c = app.current;
    if (!c || !app.histories.stepInto(app.prefs.current, c, way)) return;
    app.reliefPoint = -1;
    app.renderInspector();
    app.afterEdit(true);
  };
  app.refreshUndo = mountUndo({
    before: byId("btnSaveAll"),
    undo: () => step("undo"),
    redo: () => step("redo"),
    canUndo: () => app.histories.can(app.prefs.current, "undo"),
    canRedo: () => app.histories.can(app.prefs.current, "redo"),
    seal: () => app.histories.seal(app.prefs.current),
  });
}

export function bindHeader(app: MapApp): void {
  byId("btnSave").addEventListener("click", () => void app.files.save());
  byId("btnSaveAll").addEventListener("click", () => void app.files.saveAll());
  byId("btnRevert").addEventListener("click", () => app.files.revert());
  byId("btnReload").addEventListener("click", () => void app.files.reload());
}

export function bindSidebar(app: MapApp): void {
  app.listRoot.addEventListener("change", () => {
    if (app.listRoot.value) app.open(app.listRoot.value);
  });
  byId("btnNew").addEventListener("click", () => void app.files.newConfig());
  byId("btnDuplicate").addEventListener("click", () => void app.files.duplicate());
  byId("btnRename").addEventListener("click", () => void app.files.rename());
  byId("btnDelete").addEventListener("click", () => void app.files.remove());

  app.tileRoot.addEventListener("click", (ev) => {
    if ((ev.target as Element).closest("[data-act=unpin]")) unpin(app);
  });

  // <details> toggle does not bubble: listen in the capture phase.
  document.body.addEventListener("toggle", (ev) => {
    const d = ev.target as HTMLDetailsElement;
    const key = d.dataset?.open;
    if (!key) return;
    if (d.open) {
      app.openSections.add(key);
      app.openSections.delete(`!${key}`);
    } else {
      app.openSections.delete(key);
      app.openSections.add(`!${key}`);
    }
    app.savePrefs();
  }, true);
}

export function bindStage(app: MapApp): void {
  app.pipelineRoot.addEventListener("click", (ev) => {
    const el = ev.target as Element;
    const layer = el.closest<HTMLElement>("[data-layer]")?.dataset.layer;
    if (layer) return app.setLayer(layer);
    const tab = el.closest<HTMLElement>("[data-tab]")?.dataset.tab as
      | InspectorTab
      | undefined;
    if (tab) app.setTab(tab);
  });
}

export function bindKeys(app: MapApp): void {
  document.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
      ev.preventDefault();
      if (app.current && isDirty(app.current)) void app.files.save();
      return;
    }
    if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const names = [...app.configs.keys()];
    const at = names.indexOf(app.prefs.current);
    switch (ev.key) {
      case "ArrowUp":
      case "ArrowDown": {
        const next = names[at + (ev.key === "ArrowUp" ? -1 : 1)];
        if (next) app.open(next);
        break;
      }
      case "ArrowLeft":
      case "ArrowRight":
        app.setLayer(
          nextLayer(app.prefs.layer, ev.key === "ArrowLeft" ? -1 : 1),
        );
        break;
      case "Escape":
        if (!app.prefs.pinned) return;
        unpin(app);
        break;
      default:
        return;
    }
    ev.preventDefault();
  });
}
