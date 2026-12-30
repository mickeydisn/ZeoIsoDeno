/// <reference lib="dom" />
/** The card of an arena in the menus: with the pictures of its decks, or its photograph if one built it; and what can be done with it. */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points } from "../ending.ts";
import { picture } from "../icons.ts";
import { type Arenas } from "../meta/arenas.ts";
import { AXES, LEVEL_IDS, RELIEFS } from "../meta/badges.ts";
import { GAMES } from "../meta/places.ts";
import type { Progress } from "../meta/progress.ts";
import { DECKS } from "./decks.ts";
import { topOf } from "./rights.ts";
import { GAME_SIGNS } from "./signs.ts";
import { type ArenaSave, type ArenaSize, type DeckId, sizeOfSave } from "./types.ts";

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
const bestOf = (a: ArenaSave) => Math.max(0, ...Object.values(a.best));

/** The games that are mixed there, by their signs. */
export const gamesRow = (decks: readonly DeckId[]): HTMLElement => h("span", { class: "mix", attrs: { role: "img", "aria-label": decks.map((d) => GAMES[DECKS[d].game].short).join(", ") } },
  ...decks.map((d) => h("i", { style: { "--sign": GAME_SIGNS[DECKS[d].game].color } }, glyph(GAME_SIGNS[DECKS[d].game].glyph))));
/** A photograph in a white frame. */
export const postcard = (name: string, photo: string, says: string): HTMLElement =>
  h("figure", { class: "postcard" }, h("img", { src: photo, alt: `Photo de ${name}`, draggable: false }), h("figcaption", {}, h("b", {}, name), h("small", {}, says)));
/** The pictures of its decks, side by side. */
const strip = (decks: readonly DeckId[]) => h("span", { class: "views" }, ...decks.map((d) => h("img", { src: `img/${d}.png`, alt: "", loading: "lazy", draggable: false })));
/** A field for a name, and what to do with it. */
export function nameField(name: string): HTMLInputElement {
  // (its letters are no keys of the games)
  return h("input", { class: "name-field", value: name, onkeydown: (e: Event) => e.stopPropagation(), attrs: { type: "text", maxlength: "30", "aria-label": "Nom de l’arène" } }) as HTMLInputElement;
}

/** An arena, over the whole width: its picture with its games, and how hard, on what ground and how large it is. */
export function arenaCard(a: ArenaSave, menu: Menu, acts: ArenaActs, progress: Progress): HTMLElement {
  const best = bestOf(a), lent = a.lent?.length ?? 0, top = topOf(a, progress), size = sizeOfSave(a), level = LEVEL_IDS.findIndex((l) => l === top);
  const says = !a.complete ? "À finir" : best ? `Record ${points(best)}` : lent ? `${lent} deck${lent > 1 ? "s" : ""} prêté${lent > 1 ? "s" : ""}` : top ? "Prête à jouer" : "Il manque des étoiles";
  const fact = (what: string, sign: HTMLElement, name: string) => h("span", {}, sign, h("small", {}, what), h("b", {}, name));
  return menu.button(`arena-card${top ? "" : " shut"}`, () => acts.play(a),
    h("span", { class: "view" }, a.photo ? h("img", { src: a.photo, alt: "", draggable: false }) : strip(a.decks), gamesRow(a.decks), h("span", { class: "tell" }, h("b", {}, a.name), h("small", {}, says)), glyph(!a.complete ? "hammer" : top ? "play" : "lock")),
    h("span", { class: "facts-row" },
      fact("Difficulté max", top ? picture(top) : glyph("lock"), top ? AXES[0].all[level].name : "Aucune"),
      fact("Terrain", picture(a.relief === "gentle" ? "flat" : a.relief), RELIEFS.find((r) => r.id === a.relief)?.name ?? "Plat"),
      fact("Taille", picture(size), SIZE_NAMES[size])));
}
/** What one can do with an arena one built, besides playing it. */
export function ownActs(a: ArenaSave, menu: Menu, arenas: Arenas, acts: Pick<ArenaActs, "build">): Node[] {
  const rename = () => {
    const field = nameField(a.name);
    menu.sheet("Renommer", field, menu.button("main", () => (arenas.rename(a.id, field.value), menu.close(), menu.redraw()), glyph("check"), h("span", {}, "Garder ce nom")));
  };
  const remove = () => menu.sheet("Supprimer ?", h("p", {}, `« ${a.name} » sera perdue, avec ses records.`),
    menu.button("danger sure", () => (arenas.remove(a.id), menu.close(), menu.redraw()), glyph("trash"), h("span", {}, "Oui, supprimer")),
    menu.button("", () => menu.close(), h("span", {}, "Non, garder")));
  return [
    ...(a.complete ? [] : [menu.button("main go", () => acts.build(a), glyph("hammer"), h("span", {}, "Continuer à construire"))]),
    h("div", { class: "row own-acts" }, a.complete ? menu.button("", () => acts.build(a), h("span", {}, "Changer")) : null, menu.button("", rename, h("span", {}, "Renommer")), menu.button("danger", remove, h("span", {}, "Supprimer"))),
  ];
}
