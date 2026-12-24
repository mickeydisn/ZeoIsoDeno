/// <reference lib="dom" />
/** The side list of the saves, grouped by game. A click hands the source to `open`. */
import { h } from "../../../../libs/web/dom.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import type { SaveGame, SaveSource } from "./source.ts";

const GROUPS: { game: SaveGame; title: string; play?: string }[] = [
  { game: "iso2", title: "Iso game 2", play: "/game-iso2/" },
  { game: "iso", title: "Iso game", play: "/game-iso/indexIso.html" },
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
  root.replaceChildren(...GROUPS.flatMap(({ game, title, play }) => {
    const of = saves.filter((s) => s.game === game);
    if (!of.length && !play) return [];
    const link = play ? h("a", { href: appHref(play), class: "play-link" }, `Play ${title}`) : null;
    return [h(
      "section",
      { class: "save-group" },
      h("h2", null, title, h("small", null, of.length ? ` · ${of.length}` : "")),
      ...of.map((s) => item(s, current, open)),
      of.length ? null : h("p", { class: "empty-line" }, "No save yet."),
      of.length ? null : link,
    )];
  }));
}
