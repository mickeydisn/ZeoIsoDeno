/// <reference lib="dom" />
/** Pieces shared by the save window and "Mes parties". */
import { h } from "../../../../../../libs/web/dom.ts";
import type { PageWindow } from "../../../../../../libs/web/gameUi/pageEntries.ts";
import type { SaveMeta } from "../../../../../../libs/engine/saves/format.ts";
import { dateWords, factWords, landWords, MANAGE, NO_STORAGE, WHERE } from "./words.ts";

export const button = (label: string, on: () => void, cls = "") => h("button", { type: "button", class: `zm-btn ${cls}`, onclick: on }, label);

/** One save of the list, as a button. */
export function saveRow(save: SaveMeta, on: () => void): HTMLButtonElement {
  return h("button", { type: "button", class: "zm-btn sv-row", onclick: on, dataset: { id: save.id } },
    h("b", {}, save.name),
    h("span", {}, `${dateWords(save.updated)} · ${factWords(save.facts)}`),
    h("span", {}, landWords(save.land)));
}

export function noStorage(win: PageWindow): void {
  const saves = button("Ouvrir «\u00a0Sauvegardes\u00a0»", () => win.openSaves(), "big primary");
  if (win.fill(h("p", { class: "zm-ask sv-text" }, NO_STORAGE), h("nav", { class: "zm-menu" }, saves))) saves.focus({ preventScroll: true });
}

/** A yes or no; the "no" has the focus. */
export function confirm(win: PageWindow, lines: string[], yes: [string, () => void], no: [string, () => void]): void {
  const back = button(no[0], no[1], "big primary");
  const [ask, ...rest] = lines;
  if (win.fill(h("p", { class: "zm-ask sv-text" }, ask), ...rest.map((t) => h("p", { class: "zm-dimtext sv-text" }, t)), h("nav", { class: "zm-menu" }, button(yes[0], yes[1], "big danger"), back))) {
    back.focus({ preventScroll: true });
  }
}

/** One quiet line: where the saves are, and the app that manages them (in another tab, the game stays). */
export const whereLine = (words = WHERE) => h("p", { class: "zm-dimtext sv-where" }, `${words} `, h("a", { href: MANAGE.href, target: "_blank", rel: "noopener" }, MANAGE.label));
