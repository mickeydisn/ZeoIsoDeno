/// <reference lib="dom" />
/** Animation Variants: the events of the header, the side panels and the keys. */
import { clampNum } from "@iso-engine/core/num.ts";
import type { ViewMode } from "./types.ts";
import { byId } from "../../../libs/web/dom.ts";
import { isTypingText } from "../../../libs/web/dom.ts";
import { bindFileButtons } from "../../../libs/web/configEditor.ts";
import { editorPage } from "../../../libs/web/editorPage.ts";
import { applyScale, drawOverlay, schedule, stepSource } from "./sheets.ts";
import { edited, selectPart, showPartPanel } from "./panels.ts";
import {
  addPart,
  movePart,
  onAction,
  onField,
  removePart,
  renamePart,
  setPicking,
} from "./editing.ts";
import {
  loadJson,
} from "./variants.ts";
import { type AnimGenApp } from "./app.ts";

// ------------------------------------------------------------ bindings

export function bindHeader(app: AnimGenApp): void {
  bindFileButtons(app.files);
  app.el.viewMode.addEventListener("click", (ev) => {
    const view = (ev.target as HTMLElement).closest<HTMLElement>(
      "[data-view]",
    )?.dataset.view as ViewMode | undefined;
    if (view) setView(app, view);
  });
  setView(app, app.prefs.view);
  app.el.viewScale.addEventListener("change", () => {
    app.prefs.scale = clampNum(app.el.viewScale.value, {
      min: 0.25,
      max: 6,
    }, app.prefs.scale);
    app.el.viewScale.value = String(app.prefs.scale);
    applyScale(app);
    app.savePrefs();
  });
  app.el.showGrid.addEventListener("change", () => {
    app.prefs.grid = app.el.showGrid.checked;
    app.savePrefs();
    drawOverlay(app);
  });
  app.el.showBands.addEventListener("change", () => {
    app.prefs.bands = app.el.showBands.checked;
    app.savePrefs();
    drawOverlay(app);
  });
  app.el.pickMode.addEventListener(
    "change",
    () => setPicking(app, app.el.pickMode.checked),
  );
  app.el.jsonFile.addEventListener("change", () => {
    const file = app.el.jsonFile.files?.[0];
    app.el.jsonFile.value = "";
    if (file) void loadJson(app, file);
  });
}

export function setView(app: AnimGenApp, view: ViewMode): void {
  app.prefs.view = view;
  for (
    const b of app.el.viewMode.querySelectorAll<HTMLElement>("[data-view]")
  ) {
    b.setAttribute("aria-checked", String(b.dataset.view === view));
  }
  app.savePrefs();
  schedule(app);
}

export function bindSidebar(app: AnimGenApp): void {
  byId("btnAddPart").addEventListener("click", () => addPart(app));
  byId("btnRenamePart").addEventListener("click", () => renamePart(app));
  byId("btnPartUp").addEventListener("click", () => movePart(app, -1));
  byId("btnPartDown").addEventListener("click", () => movePart(app, 1));
  byId("btnRemovePart").addEventListener("click", () => removePart(app));
}

/** Fields and buttons of both menus (data-scope / data-action). */
export function bindInspector(app: AnimGenApp): void {
  for (const root of [app.el.inspector, app.el.sidebar]) {
    bindFields(app, root);
  }
}

export function bindFields(app: AnimGenApp, root: HTMLElement): void {
  root.addEventListener("input", (ev) => {
    const el = ev.target as HTMLInputElement;
    if (
      el.dataset.scope && el.type !== "checkbox" && el.tagName !== "SELECT"
    ) onField(app, el, false);
  });
  root.addEventListener("change", (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el.dataset.action) return onAction(app, el.dataset.action, el);
    if (el.dataset.scope) onField(app, el, true);
  });
  root.addEventListener("click", (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>(
      "[data-action]",
    );
    // Checkboxes with an action fire on change.
    if (el && root.contains(el) && !(el instanceof HTMLInputElement)) {
      onAction(app, el.dataset.action!, el);
    }
  });
}

export function bindKeys(app: AnimGenApp): void {
  editorPage({
    dirty: () => app.anyDirty(),
    save: () => void app.files.save(),
    typing: isTypingText,
    elsewhere: {
      // a variant saved or deleted in another tab, or by hand
      filter: { domain: "generator-animation" },
      say: (text, kind) => app.status(text, kind),
      reload: () => app.load(),
    },
    key: (ev) => {
      const key = ev.key;
      if (key === " ") {
        if (!app.peek) {
          app.peek = true;
          schedule(app);
        }
      } else if (key === "p" || key === "P") setPicking(app, !app.picking);
      else if (key === "v" || key === "V") setView(app, "result");
      else if (key === "o" || key === "O") setView(app, "original");
      else if (key === "m" || key === "M") setView(app, "mask");
      else if ((key === "h" || key === "H") && app.part()) {
        app.part()!.look.hide = !app.part()!.look.hide;
        showPartPanel(app);
        edited(app);
      } else if (key === "ArrowUp" || key === "ArrowDown") {
        selectPart(app, app.selected + (key === "ArrowUp" ? -1 : 1));
      } else if (key === "PageUp" || key === "PageDown") {
        stepSource(app, key === "PageUp" ? -1 : 1);
      } else if (key === "Escape" && app.picking) setPicking(app, false);
      else return false;
      return true;
    },
  });
  document.addEventListener("keyup", (ev) => {
    if (ev.key === " " && app.peek) {
      app.peek = false;
      schedule(app);
    }
  });
}
