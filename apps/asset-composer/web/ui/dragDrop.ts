/// <reference lib="dom" />
/**
 * Drag and drop (HTML5 DnD):
 *  - a row (its grip) onto a group of the open config in the menu: moves it there;
 *  - a row onto the stage: reorders it in the shown group (not when the
 *    stage shows a file);
 *  - a group of the open config onto another one: reorders the groups;
 *  - a group onto the stage: shows it.
 */
import { moveRow, reorderGroup } from "@iso-engine/asset/composer/groups.ts";
import { rowKey } from "@iso-engine/asset/composer/config.ts";
import type { ComposerContext } from "./context.ts";
import type { StageView } from "./stage.ts";

type Payload =
  | { kind: "row"; file: string; index: number; from: string }
  | { kind: "group"; name: string };

export function bindDragDrop(ctx: ComposerContext, stage: StageView): void {
  const { els, state } = ctx;
  let payload: Payload | null = null;

  const read = (event: DragEvent): Payload | null => {
    if (payload) return payload;
    try {
      return JSON.parse(
        event.dataTransfer?.getData("text/plain") || "",
      ) as Payload;
    } catch {
      return null;
    }
  };

  document.addEventListener("dragstart", (event) => {
    const source = (event.target as Element)?.closest<HTMLElement>?.(
      "[data-drag]",
    );
    if (!source) return;
    payload = JSON.parse(source.dataset.drag!) as Payload;
    event.dataTransfer?.setData("text/plain", source.dataset.drag!);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    source.classList.add("is-dragging");
  });
  document.addEventListener("dragend", () => {
    payload = null;
    document.querySelectorAll(".is-dragging, .is-drop, .is-insert")
      .forEach((node) =>
        node.classList.remove("is-dragging", "is-drop", "is-insert")
      );
  });
  // Allow drops anywhere, but ignore those outside the list and the stage
  // (the browser would otherwise open a dropped file).
  document.addEventListener("dragover", (event) => event.preventDefault());
  document.addEventListener("drop", (event) => {
    if (!(event.target as Element)?.closest?.("#groupList, #main")) {
      event.preventDefault();
    }
  });

  // ---- group list ----
  // Only the groups of the open config ([data-live]) take drops.
  const liveItem = (event: Event) =>
    (event.target as Element).closest<HTMLElement>(".menu-item[data-live]");
  els.groupList.addEventListener("dragover", (event) => {
    const group = liveItem(event);
    if (!group || !payload) return;
    event.preventDefault();
    els.groupList.querySelectorAll(".is-drop").forEach((n) =>
      n.classList.remove("is-drop")
    );
    group.classList.add("is-drop");
  });
  els.groupList.addEventListener("drop", (event) => {
    const group = liveItem(event);
    const p = read(event);
    if (!group || !p) return;
    event.preventDefault();
    event.stopPropagation();
    const target = group.dataset.group!;
    if (p.kind === "row" && p.from !== target) {
      ctx.edit(() => moveRow(state, p.file, p.index, target));
    } else if (p.kind === "group") {
      const rect = group.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      ctx.edit(() => reorderGroup(state, p.name, target, after));
    }
  });

  // ---- stage ----
  els.main.addEventListener("dragover", (event) => {
    if (!payload) return;
    event.preventDefault();
    els.main.classList.add("is-drop");
    if (payload.kind === "row") {
      stage.markInsert(event.clientY, rowKey(payload.file, payload.index));
    } else stage.clearInsert();
  });
  els.main.addEventListener("dragleave", (event) => {
    if (!els.main.contains(event.relatedTarget as Node | null)) {
      els.main.classList.remove("is-drop");
    }
  });
  els.main.addEventListener("drop", (event) => {
    const p = read(event);
    if (!p) return;
    event.preventDefault();
    els.main.classList.remove("is-drop");
    if (p.kind === "group") ctx.openGroup("", p.name);
    else {
      const at = stage.indexAt(event.clientY, rowKey(p.file, p.index));
      ctx.edit(() => moveRow(state, p.file, p.index, state.activeGroup, at));
    }
  });
}
