/// <reference lib="dom" />
/** Pieces shared by the save window and "Mes parties". */
import { h } from "../../../../../../libs/web/dom.ts";
import type { PageWindow } from "../../../../../../libs/web/gameUi/menus/pageEntries.ts";
import type { SaveMeta } from "../../../../../../libs/engine/saves/format.ts";
import { question, wide } from "../../../../../../libs/web/gameUi/menus/pieces.ts";
import { note, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { dateWords, factWords, landWords, MANAGE, NO_STORAGE, WHERE } from "./words.ts";

/** One save of the list, as a button. */
export function saveRow(save: SaveMeta, on: () => void): HTMLButtonElement {
  return h("button", { type: "button", class: "ui-pick", onclick: on, dataset: { id: save.id } },
    h("b", {}, save.name),
    h("small", {}, `${dateWords(save.updated)} · ${factWords(save.facts)}`),
    h("small", {}, landWords(save.land)));
}

export function noStorage(win: PageWindow): void {
  const saves = wide("Ouvrir «\u00a0Sauvegardes\u00a0»", () => win.openSaves(), "go");
  if (win.fill(note(NO_STORAGE, ""), row(saves))) saves.focus({ preventScroll: true });
}

/** A yes or no; the "no" has the focus. */
export function confirm(win: PageWindow, lines: string[], yes: [string, () => void], no: [string, () => void]): void {
  const back = wide(no[0], no[1], "go");
  const [ask, ...rest] = lines;
  if (win.fill(...question(ask, rest, wide(yes[0], yes[1], "no"), back))) back.focus({ preventScroll: true });
}

/** One quiet line: where the saves are, and the app that manages them (in another tab, the game stays). */
export const whereLine = (words = WHERE) => h("p", { class: "dim" }, `${words} `, h("a", { href: MANAGE.href, target: "_blank", rel: "noopener" }, MANAGE.label));
