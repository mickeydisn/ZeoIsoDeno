/// <reference lib="dom" />
/** What the bars of the bottom are made of: titled groups, and the buttons of the tool in hand. */
import { h } from "../../../../../../libs/web/dom.ts";
import { type Bit, button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { HandButton } from "../types.ts";

/** A titled group; the groups of a bar stand side by side. `wide`: it takes the room left, and slides. */
export const group = (id: string, label: string | HTMLElement, body: Bit[], wide = false): HTMLElement =>
  h("section", { class: `strip-group${wide ? " wide" : ""}`, dataset: { group: id } }, h("h3", {}, label), ...body);

/** A switch or a gesture of the tool in hand. Grey: it says why. */
export const handButton = (b: HandButton, again?: () => void): HTMLElement =>
  button({ text: b.label, icon: b.icon, on: !!b.on, off: b.off, key: b.key, data: { hand: b.id }, press: () => (b.press(), again?.()) });

/** Buttons on two lines. */
export const handButtons = (list: HandButton[] = [], again: () => void): HTMLElement =>
  h("div", { class: "strip-ops" }, ...list.map((b) => handButton(b, again)));

/** What the buttons of the page say now: the bar is drawn again when it changes. */
export const saidBy = (list: HandButton[] = []): unknown[] => list.map((b) => [b.id, b.label, b.on, b.off]);

/** Tiles on one line. */
export const line = (...list: Bit[]): HTMLElement => h("div", { class: "strip-tiles" }, ...list);

/** "Annuler" and "Refaire": the last group of every bar, at the same place. */
export const undoRedo = (list: HandButton[] = [], again: () => void): HTMLElement =>
  group("edit", "Modifier", [handButtons(list.filter((b) => b.id === "undo" || b.id === "redo"), again)]);
