/// <reference lib="dom" />
/** Map Generator: the listeners of the menus, the stage and the keys. */
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { mountUndo } from "../../../libs/web/undoButtons.ts";
import { isDirty } from "@iso-engine/generator/map/viewer/model.ts";
import { type InspectorTab } from "./types.ts";
import { nextLayer } from "./ui/pipeline.ts";
import { unpin } from "./tile.ts";
import { type MapApp } from "./app.ts";
import { bindFileButtons } from "../../../libs/web/configEditor.ts";
import { editorPage } from "../../../libs/web/editorPage.ts";
import { isMapChange, onConfigChanges } from "./files.ts";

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
  bindFileButtons(app.files);
}

export function bindSidebar(app: MapApp): void {
  app.listRoot.addEventListener("change", () => {
    if (app.listRoot.value) app.open(app.listRoot.value);
  });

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
  editorPage({
    dirty: (changes) => (!changes || changes.some(isMapChange)) && [...app.configs.values()].some(isDirty),
    save: () => {
      if (app.current && isDirty(app.current)) void app.files.save();
    },
    elsewhere: {
      // the assets (Asset Manager and upstream) and the map configs
      filter: { affecting: "generator-map" },
      say: (text, kind) => setStatusLine(app.status, text, kind),
      reload: (changes) => onConfigChanges(app, changes),
    },
    key: (ev) => {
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
          if (!app.prefs.pinned) return false;
          unpin(app);
          break;
        default:
          return false;
      }
      return true;
    },
  });
}
