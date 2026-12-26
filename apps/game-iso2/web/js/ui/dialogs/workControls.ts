/// <reference lib="dom" />
/** What is done to one workshop where its work is shown: on or off, its place in line, which of its recipes it makes. */
import { isOff, placesOf, priorityOf } from "@iso-engine/game/conf.ts";
import { itemAge } from "@iso-engine/game/levels.ts";
import { productLimits } from "@iso-engine/game/limits.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { tableBuilds, tableRecipes } from "@iso-engine/game/tableWork.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { missingInput } from "@iso-engine/game/workshops.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { tickRecipe } from "./growOrder.ts";
import type { Win } from "./win.ts";

/** It may be stopped: it makes something, or people work there. */
export function canStop(v: Win, q: Placed): boolean {
  const def = v.rules.builds.find((b) => b.id === q.build)!;
  return !!def.workshop || !!def.extractor || !!def.tableOf || placesOf(def, q) > 0;
}

/** The switch of one workshop. `data-focus`: the keyboard stays on it once it has changed. */
export function runSwitch(q: Placed, name: string): HTMLElement {
  const off = isOff(q), said = off ? "Arrêté" : "En marche";
  return h("button", { type: "button", class: `i2-switch${off ? "" : " on"}`, title: `${name} : ${off ? "reprendre" : "arrêter"}`, attrs: { role: "switch", "aria-checked": String(!off), "aria-label": `${name} : ${said}` }, dataset: { set: off ? "off:0" : "off:1", focus: "run" } },
    h("span", {}, said), h("i"));
}

const PRIORITY = ["après les autres", "comme les autres", "avant les autres"];

/** Its place in line, in three bars: a click goes to the next of the three. Only where people work. */
export function priorityButton(v: Win, q: Placed): HTMLElement | null {
  if (!placesOf(v.rules.builds.find((b) => b.id === q.build)!, q)) return null;
  const first = priorityOf(q), said = `Passe ${PRIORITY[first]} : toucher pour changer`;
  return h("button", { type: "button", class: "i2-grow-mini", title: said, attrs: { "aria-label": said }, dataset: { set: `priority:${(first + 1) % 3}`, focus: "priority" } },
    h("span", { class: `i2-grow-prio p${first}` }, h("i"), h("i"), h("i")));
}

/** The recipes as small squares, a click makes it or not; nothing when there is no choice. */
export function recipeSquares(v: Win, q: Placed): HTMLElement[] {
  const list = tableRecipes(v.rules, v.s, q);
  // what a later age makes, or is made of, is not shown before its time
  const ageOf = (id: string) => itemAge(v.rules, id);
  const seen = list.filter((r) => r.on || Math.max(ageOf(r.item), ...v.rules.recipes.find((x) => x.id === r.id)!.in.map((i) => ageOf(i.id))) <= v.s.age);
  if (seen.length < 2) return [];
  const builds = tableBuilds(v.rules, q), limited = new Map(productLimits(v.s, v.rules, q, undefined, true).map((l) => [l.item, l]));
  return [h("div", { class: "i2-recipes", attrs: { role: "group", "aria-label": "Recettes" } }, ...seen.map((r) => {
    const w = builds.find((b) => b.id.endsWith(`~${r.id}`))!.workshop!;
    const last = r.on && !tickRecipe(list, r.id), lacking = missingInput(q, w);
    const state = r.on && limited.get(r.item)!.enough ? "limite atteinte" : lacking ? `il manque ${nameOf(v.rules, lacking).toLowerCase()}` : r.now && !isOff(q) ? "en cours" : "";
    const takes = w.in.map((i) => `${i.n} ${nameOf(v.rules, i.id).toLowerCase()}`).join(", ");
    const title = `${r.name} (${takes}) : ${r.on ? "fabriquée" : "pas fabriquée"}${state ? `, ${state}` : ""}${last ? ". La dernière recette choisie : choisis-en une autre avant" : ""}`;
    return h("button", { type: "button", class: `i2-recipe${r.on ? " on" : ""}`, title, attrs: { "aria-label": title, "aria-pressed": String(r.on), "aria-disabled": String(last) }, dataset: { do: `tick:${r.id}`, recipe: r.id, focus: `tick:${r.id}` } },
      h("i", { style: { "background-image": `url(${iconUrl(r.item)})` } }));
  }))];
}
