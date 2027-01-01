/// <reference lib="dom" />
/** The cell of an arena in the menus, square as a place: the pictures of its decks, its difficulty and the games won; and what can be done with it. */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph } from "../ending.ts";
import { picture } from "../icons.ts";
import { type Arenas } from "../meta/arenas.ts";
import { LEVEL_IDS } from "../meta/badges.ts";
import { GAMES } from "../meta/places.ts";
import { DECKS } from "./decks.ts";
import { GAME_SIGNS } from "./signs.ts";
import type { Progress } from "../meta/progress.ts";
import { topOf } from "./rights.ts";
import { type ArenaSave, type ArenaSize, type DeckId } from "./types.ts";

/** What the screens of the arenas need of the menus. */
export interface Menu {
  button(look: string, press: () => void, ...inside: (Node | string | null)[]): HTMLButtonElement;
  sheet(title: string, ...inside: (Node | null)[]): void;
  close(): void;
  toast(...inside: (Node | string)[]): void;
  /** `top`: another screen, from its top. */
  redraw(top?: boolean): void;
}
/** `play`: « La Grande Arène ». */
export interface ArenaActs {
  build(save: ArenaSave): void;
  play(save: ArenaSave): void;
}
export const SIZE_NAMES: Record<ArenaSize, string> = { small: "Petite", medium: "Moyenne", large: "Grande" };

/** How often it was won and lost. */
export const runsOf = (a: Pick<ArenaSave, "wins" | "losses">): string => {
  const won = a.wins ?? 0, lost = a.losses ?? 0;
  return won || lost ? `${won} gagnée${won > 1 ? "s" : ""} · ${lost} perdue${lost > 1 ? "s" : ""}` : "Pas encore jouée";
};
/** Its badges, one a difficulty; the harder holds the easier. */
export const medalsRow = (a: Pick<ArenaSave, "medals">): HTMLElement => {
  const top = Math.max(-1, ...(a.medals ?? []).map((l) => l === "3d" ? -1 : LEVEL_IDS.indexOf(l)));
  const third = !!a.medals?.includes("3d");
  return h("span", { class: "won-at", attrs: { role: "img", "aria-label": `${top + 1 + Number(third)} badges sur ${LEVEL_IDS.length + 1}` } }, ...LEVEL_IDS.map((l, i) => h("i", { class: i <= top ? "has" : "" }, picture(l))), h("i", { class: third ? "has" : "" }, glyph("eye")));
};
/** The games won there, as a trophy with the number: the same sign on the cards of the places and of the arenas. */
export const trophySign = (won: number): HTMLElement =>
  h("span", { class: "trophy-sign", attrs: { role: "img", "aria-label": `${won} gagné${won > 1 ? "s" : ""}` } }, glyph("cup"), String(won));
/** A photograph in a white frame. */
export const postcard = (name: string, photo: string, says: string): HTMLElement =>
  h("figure", { class: "postcard" }, h("img", { src: photo, alt: `Photo de ${name}`, draggable: false }), h("figcaption", {}, h("b", {}, name), h("small", {}, says)));
/** A field for a name, and what to do with it. */
export function nameField(name: string): HTMLInputElement {
  // (its letters are no keys of the games)
  return h("input", { class: "name-field", value: name, onkeydown: (e: Event) => e.stopPropagation(), attrs: { type: "text", maxlength: "30", "aria-label": "Nom de l’arène" } }) as HTMLInputElement;
}

/** The picture of a deck, with the sign of the game it comes from. */
const deckOf = (d: DeckId): HTMLElement => {
  const { game } = DECKS[d], { glyph: sign, color } = GAME_SIGNS[game];
  return h("span", { class: "deck-of" }, h("img", { src: `img/${d}.png`, alt: "", loading: "lazy", draggable: false }), h("i", { style: { "--sign": color }, attrs: { role: "img", "aria-label": GAMES[game].name } }, glyph(sign)));
};
/** An arena as a square cell, as a place is: one small picture per deck (a game may come twice), its name, the difficulties won and the trophy of the games won. */
export function arenaCell(a: ArenaSave, menu: Menu, acts: ArenaActs, progress: Progress, shown: Pick<ArenaSave, "wins" | "medals"> = a): HTMLElement {
  const top = a.level ?? topOf(a, progress);
  return menu.button(`card arena-cell${top ? "" : " shut"}`, () => acts.play(a),
    h("span", { class: "view" }, h("span", { class: "decks-of" }, ...a.decks.map(deckOf)), trophySign(shown.wins ?? 0)),
    h("b", {}, a.name), shown.medals?.length ? medalsRow(shown) : null);
}
/** Deleted on the second press: the first one asks, as the settings do. */
export function removeAct(a: Pick<ArenaSave, "id">, menu: Menu, arenas: Arenas): HTMLButtonElement {
  let sure = false;
  const says = h("span", {}, "Supprimer");
  const b = menu.button("danger", () => {
    if (!sure) {
      sure = true, b.className = "danger sure", says.textContent = "Supprimer, pour de bon ?";
      return;
    }
    arenas.remove(a.id), menu.close(), menu.redraw();
  }, glyph("trash"), says);
  return b;
}
/** What one can do with an arena one built, besides playing it. */
export function ownActs(a: ArenaSave, menu: Menu, arenas: Arenas, acts: Pick<ArenaActs, "build">): Node[] {
  const rename = () => {
    const field = nameField(a.name);
    menu.sheet("Renommer", field, menu.button("main", () => (arenas.rename(a.id, field.value), menu.close(), menu.redraw()), glyph("check"), h("span", {}, "Garder ce nom")));
  };
  return [
    ...(a.complete ? [] : [menu.button("main go", () => acts.build(a), glyph("hammer"), h("span", {}, "Continuer à construire"))]),
    h("div", { class: "row own-acts" }, a.complete ? menu.button("", () => acts.build(a), h("span", {}, "Changer")) : null, menu.button("", rename, h("span", {}, "Renommer")), removeAct(a, menu, arenas)),
  ];
}
