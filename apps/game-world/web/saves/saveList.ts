/// <reference lib="dom" />
/** Under the saves panel: what else can be looked at (autosave slots, server worlds). A click hands the source to `open`. */
import { h } from "../../../../libs/web/dom.ts";
import type { SaveGame, SaveSource } from "./source.ts";

const GROUPS: { game: SaveGame; title: string }[] = [
  { game: "iso2", title: "Autosaves of this browser" },
  { game: "iso", title: "Creation mode" },
  { game: "server", title: "Saved on the server" },
];

const dateText = (ms: number) => new Date(ms).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

function item(source: SaveSource, current: string, open: (s: SaveSource) => void): HTMLElement {
  return h(
    "button",
    { type: "button", class: source.auto ? "save auto" : "save", attrs: { "aria-current": String(source.id === current) }, onclick: () => open(source) },
    h("strong", null, source.name),
    h("span", null, source.facts.join(" · ")),
    source.date ? h("span", null, dateText(source.date)) : null,
  );
}

export function renderSaveList(root: HTMLElement, saves: SaveSource[], current: string, open: (s: SaveSource) => void): void {
  root.replaceChildren(...GROUPS.flatMap(({ game, title }) => {
    const of = saves.filter((s) => s.game === game);
    if (!of.length) return [];
    return [h("section", { class: "save-group" }, h("h2", null, title, h("small", null, ` · ${of.length}`)), ...of.map((s) => item(s, current, open)))];
  }));
}
