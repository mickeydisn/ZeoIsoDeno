/// <reference lib="dom" />
/** "Bâtir": the buildings by category, with their picture, their price and what is missing; a search looks everywhere. */
import { isViaduct, viaductGives } from "../../../../../../libs/web/gameUi/build/viaductText.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import type { BuildDef, GameState, Rules } from "@iso-engine/game/types.ts";
import { buildList, type ClosedBuild } from "../../../../../../libs/web/gameUi/build/buildList.ts";
import { categoryOf } from "../../../../../../libs/web/gameUi/build/category.ts";
import { canPlace } from "../../../../../../libs/web/gameUi/buildIcons.ts";
import { buildPicture, picturesStamp } from "../buildPictures.ts";
import { icon, type IconName, picture } from "../icons.ts";
import type { StripDef } from "../shell/strip.ts";
import type { Say, StripView } from "../types.ts";
import { card, missing, price } from "./card.ts";

export interface Category {
  id: string;
  label: string;
  icon: IconName;
}
export const CATEGORIES: readonly Category[] = [
  { id: "camp", label: "Camp", icon: "warmth" },
  { id: "home", label: "Logis", icon: "town" },
  { id: "gather", label: "Récolte", icon: "food" },
  { id: "make", label: "Ateliers", icon: "gear" },
  { id: "move", label: "Transport", icon: "train" },
  { id: "town", label: "Ville", icon: "people" },
];

/** What can be placed now: one alone of some kinds. */
export const openBuilds = (s: GameState, rules: Rules): BuildDef[] =>
  availableBuilds(s, rules).filter((b) => canPlace(b) && !(b.max !== undefined && s.placed.filter((p) => p.build === b.id).length >= b.max));

/** What opens a closed building, in the player's words; "": nothing to tell. */
export function opener(s: GameState, rules: Rules, say: Say, b: BuildDef): string {
  if (!canPlace(b) || availableBuilds(s, rules).some((x) => x.id === b.id)) return "";
  const u = rules.unlocks.find((x) => x.effects.builds?.includes(b.id) && !s.unlocks.includes(x.id));
  if (u) return `Savoir : ${u.name}`;
  return b.age > s.age ? say("ui_opens_age", { n: b.age }) : "";
}

/** The closed ones shown at the end of a category: the next ones only, the list stays short. */
const LATER = 4;

/** What a monument is for, in a line: the age it opens and what it gives the buildings around it. */
const monumentNote = (b: BuildDef): string | null =>
  b.ageUp !== undefined && b.aura ? `Ouvre l'âge ${b.ageUp} et accélère les voisins de ${Math.round(b.aura.bonus * 100)} %` : null;

export class BuildStrip implements StripDef {
  readonly id = "build";
  private category = "";
  private search = "";
  private searching = false;

  stamp({ s }: StripView): unknown {
    return [s.inventory.slots, s.age, s.unlocks.length, s.placed.length, this.category, this.search, this.searching, picturesStamp()];
  }

  private lists({ s, rules, say }: StripView): { now: BuildDef[]; later: ClosedBuild[] } {
    return buildList(rules, s.age, openBuilds(s, rules), (b) => opener(s, rules, say, b), this.search);
  }

  lead(v: StripView, again: () => void): HTMLElement[] {
    const { now } = this.lists(v), have = CATEGORIES.filter((c) => now.some((b) => categoryOf(b, v.rules.builds) === c.id));
    if (!have.some((c) => c.id === this.category)) this.category = have[0]?.id ?? CATEGORIES[0].id;
    const find = h("button", { type: "button", class: `i2-cat${this.searching ? " on" : ""}`, attrs: { title: "Chercher un bâtiment" }, dataset: { cat: "search" }, onclick: () => {
      this.searching = !this.searching;
      this.search = "";
      again();
      if (this.searching) document.querySelector<HTMLInputElement>(".i2-search input")?.focus();
    } }, icon("search"));
    const cats = h("div", { class: "i2-cats" }, find, ...(this.searching ? [] : have).map((c) =>
      h("button", { type: "button", class: `i2-cat${c.id === this.category ? " on" : ""}`, dataset: { cat: c.id }, attrs: { title: c.label }, onclick: () => {
        this.category = c.id;
        again();
      } }, icon(c.icon), h("small", {}, c.label))));
    if (!this.searching) return [cats];
    const field = h("input", { type: "text", value: this.search, attrs: { placeholder: "Nom du bâtiment", "aria-label": "Nom du bâtiment" } }) as HTMLInputElement;
    field.addEventListener("input", () => {
      const at = field.selectionStart;
      this.search = field.value;
      again();
      const next = document.querySelector<HTMLInputElement>(".i2-search input");
      next?.setSelectionRange(at, at);
    });
    return [cats, h("label", { class: "i2-search" }, field)];
  }

  body(v: StripView): HTMLElement[] {
    const { s, rules, on, tool } = v, { now, later } = this.lists(v), here = (b: BuildDef) => !!this.search || categoryOf(b, rules.builds) === this.category;
    const cards = now.filter(here).map((b) => {
      const lacks = missing(s, rules, b.cost);
      // a monument says what it is for, above its price
      const more = isViaduct(rules, b.id) ? viaductGives(rules) : [], note = monumentNote(b), under = note ? h("span", {}, h("span", { class: "i2-card-line" }, note), price(s, rules, b.cost)) : price(s, rules, b.cost);
      const made = card({ id: b.id, name: b.name, picture: picture(buildPicture(b, s.age)), under, poor: !!lacks, on: tool === b.id, title: [b.name, b.grows ? "Peut grandir" : null, note, ...more.map((t) => t.replace(/\.$/, "")), lacks].filter(Boolean).join(". "), press: () => on.build(b.id) });
      if (b.grows) made.append(h("span", { class: "i2-grows", attrs: { "aria-label": "Peut grandir" } }, icon("plus")));
      return made;
    });
    const shut = later.filter((c) => here(c.def)).slice(0, LATER).map((c) => card({ id: c.def.id, name: c.def.name, picture: picture(buildPicture(c.def, c.def.age)), closed: c.why }));
    if (!cards.length && !shut.length) return [h("p", { class: "i2-empty" }, this.search ? "Aucun bâtiment avec ce nom." : "Rien à bâtir ici pour l'instant.")];
    return [...cards, ...shut];
  }
}
