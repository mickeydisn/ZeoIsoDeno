/// <reference lib="dom" />
/**
 * The build list (key B): what can be built now, a big picture with its name and price; what is still closed waits
 * behind one "Plus tard" button with how many there are. A search by name looks in both.
 */
import { h } from "../../dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../itemIcons.ts";

/** The order of the list: tables and fires, homes and reserves, posts, workshops, then the rest. */
const ORDER: readonly (readonly BuildDef["role"][])[] = [["table", "fire", "totem", "relay"], ["home", "house", "depot", "decor"], ["post"], ["workshop"]];
const rank = (b: BuildDef) => (ORDER.findIndex((roles) => roles.includes(b.role)) + 1) || ORDER.length + 1;

/** A name without its capitals and accents, so that "ecole" finds "École". */
export const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export interface ClosedBuild {
  def: BuildDef;
  /** Why it is closed, in the player's words. */
  why: string;
}

/**
 * What the list shows. `open`: what can be placed now; `why`: what closes a building ("": nothing to tell, it is
 * not listed). Closed buildings of later ages than the next one are only counted (`far`).
 */
export function buildList(rules: Rules, age: number, open: readonly BuildDef[], why: (b: BuildDef) => string, search: string): { now: BuildDef[]; later: ClosedBuild[]; far: number } {
  const known = new Set(open.map((b) => b.id)), asked = plain(search);
  const match = (b: BuildDef) => !asked || plain(b.name).includes(asked);
  const now = open.filter(match).sort((a, b) => rank(a) - rank(b));
  const closed = rules.builds.filter((b) => !b.hidden && !known.has(b.id) && match(b)).map((def) => ({ def, why: why(def) })).filter((c) => c.why);
  const later = closed.filter((c) => c.def.age <= age + 1 || asked).sort((a, b) => a.def.age - b.def.age || rank(a.def) - rank(b.def));
  return { now, later, far: closed.length - later.length };
}

function price(s: GameState, rules: Rules, b: BuildDef): HTMLElement {
  return h("span", { class: "price" }, ...b.cost.map((c) =>
    h("span", { class: count(s.inventory, c.id) >= c.n ? "ok" : "no", title: nameOf(rules, c.id) }, `${c.n}`, h("i", { style: { "background-image": `url(${iconUrl(c.id)})` } }))));
}

const picture = (url: string) => h("i", { class: "pic", style: { "background-image": `url(${url})` } });

/** The cards of the list. `url` gives the picture of a building. */
export function buildCards(s: GameState, rules: Rules, list: ReturnType<typeof buildList>, url: (b: BuildDef) => string, showLater: boolean, withPath: boolean): HTMLElement[] {
  const card = (b: BuildDef) =>
    h("button", { type: "button", class: "bcard", dataset: { build: b.id } }, picture(url(b)), h("b", {}, b.name), price(s, rules, b));
  const path = withPath ? [h("button", { type: "button", class: "bcard", dataset: { path: "1" } }, picture(iconUrl("ui_path")), h("b", {}, "Sentier"), h("span", { class: "price" }, "Gratuit"))] : [];
  const hidden = list.later.length + list.far;
  const closed = showLater
    ? [...list.later.map((c) => h("div", { class: "bcard closed", dataset: { closed: c.def.id } }, picture(url(c.def)), h("b", {}, c.def.name), h("span", { class: "why" }, `🔒 ${c.why}`))),
      ...(list.far ? [h("p", { class: "help" }, `Et ${list.far} autres, pour des âges plus lointains.`)] : [])]
    : [];
  return [
    ...(list.now.length || path.length ? [h("div", { class: "blist" }, ...path, ...list.now.map(card))] : [h("p", { class: "help" }, "Rien à bâtir avec ce nom pour l'instant.")]),
    ...(hidden ? [h("button", { type: "button", class: "later", dataset: { later: "1" } }, showLater ? "Cacher « Plus tard »" : `Plus tard (${hidden})`)] : []),
    ...(closed.length ? [h("div", { class: "blist" }, ...closed)] : []),
  ];
}
