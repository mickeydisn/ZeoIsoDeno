/// <reference lib="dom" />
/** Header buttons, undo / redo and keyboard shortcuts. */
import { mountUndo } from "../../../../libs/web/undoButtons.ts";
import { editorPage } from "../../../../libs/web/editorPage.ts";
import { errorText } from "../../../../libs/web/fsAccess.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import { RANGE } from "@iso-engine/asset/composer/constants.ts";
import { addGroup } from "@iso-engine/asset/composer/groups.ts";
import { leave, reload } from "../configs.ts";
import { forceAll, pipelineChanges, saveAll } from "../io/build.ts";
import type { ComposerApp } from "../app.ts";

export function bindHeader(app: ComposerApp): void {
  const { els, state } = app;
  // Links to another app: save first, then follow the link.
  const saveFirst = (link: HTMLAnchorElement, target: string) =>
    link.addEventListener("click", (event) => {
      if (!app.dirty && app.saveTimer === undefined) return;
      event.preventDefault();
      leave(app, target).then(
        (go) => go && location.assign(link.href),
        (error) => app.status(errorText(error), "error"),
      );
    });
  saveFirst(els.groupLink, "the Asset Manager");
  saveFirst(els.rowLink, "the Sheet Editor");
  els.btnReload.addEventListener(
    "click",
    () =>
      void reload(app).catch((error) => app.status(errorText(error), "error")),
  );
  els.btnSave.addEventListener("click", () => void saveAll(app));
  els.btnForce.addEventListener("click", () => void saveAll(app, true));
  els.btnForceAll.addEventListener("click", () => void forceAll(app));
  els.imageScale.addEventListener("input", () => {
    const scale = Number(els.imageScale.value);
    if (!(scale > 0)) return;
    app.state.imageScale = clampNum(
      scale,
      RANGE.imageScale,
      state.imageScale,
    );
    app.applyViewScale();
    app.save();
  });
  els.addForm.addEventListener("submit", (event) => {
    event.preventDefault();
    app.edit(() => {
      const added = addGroup(app.state, els.newGroup.value);
      if (added) els.newGroup.value = "";
      return added;
    });
  });
}

/** Ctrl/Cmd+S saves. Left / right arrows select the previous / next cell. */
export function bindUndo(app: ComposerApp): void {
  const step = (way: "undo" | "redo") => {
    const name = app.workspace.server;
    const text = name ? app.histories.step(name, way) : null;
    if (text === null) return;
    app.applyConfig(text);
    app.clearSelection();
    app.render();
    app.save();
  };
  app.refreshUndo = mountUndo({
    before: app.els.btnReload,
    undo: () => step("undo"),
    redo: () => step("redo"),
    canUndo: () => app.histories.can(app.workspace.server ?? "", "undo"),
    canRedo: () => app.histories.can(app.workspace.server ?? "", "redo"),
    seal: () => app.histories.seal(app.workspace.server ?? ""),
  });
}

export function bindKeyboard(app: ComposerApp): void {
  document.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement | null;
    if (event.key === "Enter" && target?.dataset?.rename !== undefined) target.blur();
  });
  editorPage({
    // a quiet save still waiting is written before reading again, so it does not stop it
    dirty: (changes) => app.dirty || (!changes && app.saveTimer !== undefined),
    save: () => void saveAll(app),
    key: (event) => {
      if (!app.selection || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return false;
      app.stage.stepSelection(event.key === "ArrowLeft" ? -1 : 1);
      return true;
    },
    elsewhere: pipelineChanges(app),
  });
}
