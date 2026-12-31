/// <reference lib="dom" />
/** One folded line of a building's window: what it hides stays in the page, and it stays open while the window lives. */
import { h } from "../../../../../../libs/web/dom.ts";
import { fold, grow } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Win } from "../parts/win.ts";

export function foldBlock(v: Win, key: string, label: string, content: HTMLElement[]): HTMLElement[] {
  const open = v.ui.open.includes(key);
  const flip = () => {
    v.ui.open = open ? v.ui.open.filter((k) => k !== key) : [...v.ui.open, key];
    v.redraw();
  };
  const head = fold(open, label, flip, grow(label)), box = h("div", { class: "ui-stack", dataset: { folded: key } }, ...content);
  // told apart from the other folds from one drawing to the next
  head.dataset.group = key;
  box.hidden = !open;
  return [head, box];
}
