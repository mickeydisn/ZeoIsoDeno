/// <reference lib="dom" />
/** One line of the saves panel: what the save is, where it lives, its buttons. */
import type { SaveMeta } from "../../engine/saves/format.ts";
import { h } from "../dom.ts";
import { factsText, KINDS, WHERE, whenText } from "./labels.ts";
import type { Row } from "./rows.ts";

export interface RowActions {
  load(row: Row): void;
  view?(row: Row): void;
  toProject(row: Row): void;
  saveAs(row: Row): void;
  rename(file: SaveMeta): void;
  duplicate(file: SaveMeta): void;
  exportFile(file: SaveMeta): void;
  remove(row: Row): void;
}

export function rowView(row: Row, act: RowActions): HTMLElement {
  const { file, browser, where } = row;
  const badge = file && browser ? WHERE[where!] : file ? WHERE.file : WHERE.browser;
  const button = (text: string, run: () => void, extra = "") => h("button", { type: "button", class: extra, onclick: run }, text);
  // in sight: look and play; the rest behind "More"
  const actions = h("div", { class: "sp-actions" }), more = h("div", { class: "sp-actions" });
  if (act.view) actions.append(button("View on the map", () => act.view!(row), "primary"));
  // only the main world of Iso game has a page to play it
  if (file && (file.game === "iso2" || file.land.id === "default")) actions.append(button("Load and play", () => act.load(row), act.view ? "" : "primary"));
  if (!file) actions.append(button("Save to the project", () => act.toProject(row), act.view ? "" : "primary"));
  if (file?.kind === "auto" && browser && (where === "browser-newer" || where === "differs")) more.append(button("Copy the browser's game", () => act.toProject(row)));
  if (browser) more.append(button("Save as…", () => act.saveAs(row)));
  if (file) {
    more.append(
      button("Rename", () => act.rename(file)),
      button("Duplicate", () => act.duplicate(file)),
      button("Export", () => act.exportFile(file)),
      button("Delete", () => act.remove(row), "danger"),
    );
  }
  if (more.childElementCount) actions.append(h("details", { class: "sp-more" }, h("summary", null, "More"), more));
  return h("li", { class: "sp-row", dataset: { id: file?.id ?? browser!.key } },
    h("div", { class: "sp-title" },
      h("b", null, file?.name ?? browser!.name),
      file ? h("span", { class: `sp-badge ${file.kind}`, title: KINDS[file.kind].help }, KINDS[file.kind].text) : null,
      h("span", { class: `sp-badge ${badge.tone}`, title: badge.help }, badge.text)),
    h("div", { class: "sp-facts" }, factsText(row)),
    h("div", { class: "sp-facts" }, file ? `${whenText(file.updated)} · iso-saves/${file.file}` : "Only in this browser."),
    actions);
}
