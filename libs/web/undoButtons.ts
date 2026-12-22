/// <reference lib="dom" />
/**
 * The Undo / Redo buttons of an editor and their keys (Ctrl+Z, Ctrl+Y). The steps are kept by libs/web/history.ts.
 * In a text field the keys are left to the field.
 *
 *   const refresh = mountUndo({ before: byId("btnSave"), undo, redo, canUndo, canRedo });
 *   refresh();                                  // after every change: greys the buttons
 *   history.commit(state, typingKey());         // keys typed in one field: one step
 */
import { h } from "./dom.ts";
import { undoKey } from "./history.ts";

export interface UndoBinding {
  /** The buttons are put before this element (the Save button). */
  before: HTMLElement;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /** A field is left: its next edit is a new step. */
  seal?(): void;
}

/** A name for the field being typed in or dragged (undefined: no field), to make one undo step of it. */
export function typingKey(): string | undefined {
  const el = document.activeElement as HTMLInputElement | null;
  if (!el || (el.tagName !== "TEXTAREA" && !["text", "search", "number", "range", "color"].includes(el.type))) return undefined;
  return el.id || JSON.stringify({ ...el.dataset }) + el.name;
}

/** A field with its own undo: text being typed. */
function hasOwnUndo(el: Element | null): boolean {
  if (!el) return false;
  if (el.tagName === "TEXTAREA") return true;
  return el.tagName === "INPUT" && ["text", "search", "number", "password"].includes((el as HTMLInputElement).type);
}

export function mountUndo(o: UndoBinding): () => void {
  const make = (label: string, title: string, run: () => void) => {
    const b = h("button", { type: "button", title, disabled: true }, label);
    b.addEventListener("click", () => (run(), refresh()));
    return b;
  };
  const undo = make("Undo", "Undo (Ctrl+Z)", o.undo), redo = make("Redo", "Redo (Ctrl+Y)", o.redo);
  undo.id = "btnUndo", redo.id = "btnRedo";
  const refresh = () => {
    undo.disabled = !o.canUndo(), redo.disabled = !o.canRedo();
  };
  o.before.before(undo, redo);
  // After the app's own handlers: the value they commit still belongs to the step.
  addEventListener("change", () => o.seal?.());
  addEventListener("keydown", (e) => {
    const way = undoKey(e);
    if (!way || hasOwnUndo(document.activeElement)) return;
    e.preventDefault();
    (way === "undo" ? o.undo : o.redo)();
    refresh();
  });
  refresh();
  return refresh;
}
