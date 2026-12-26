/// <reference lib="dom" />
/** What is done to one workshop where its work is shown: its people, on or off, its place in line, which recipes it makes. */
import { isOff, placesOf, priorityOf, wantedOf } from "@iso-engine/game/conf.ts";
import { itemAge } from "@iso-engine/game/levels.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { GRADE_NAMES, gradeOf } from "@iso-engine/game/skills.ts";
import { tableRecipes } from "@iso-engine/game/tableWork.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { whyNobody } from "../../../../../../libs/web/gameUi/machine.ts";
import { tickRecipe } from "./growOrder.ts";
import { man } from "./growView.ts";
import type { Win } from "./win.ts";

/** It may be stopped: it makes something, or people work there. */
export function canStop(v: Win, q: Placed): boolean {
  const def = v.rules.builds.find((b) => b.id === q.build)!;
  return !!def.workshop || !!def.extractor || !!def.tableOf || placesOf(def, q) > 0;
}

/**
 * The places of a workshop as little persons, their names on hover. A click sets how many work there; `data` is what
 * the button of the `k`th one asks for. Nothing when it has no place.
 */
export function crew(v: Win, q: Placed, data: (k: number) => Record<string, string>, off = false): HTMLElement | null {
  const def = v.rules.builds.find((b) => b.id === q.build)!, places = placesOf(def, q);
  if (!places) return null;
  const people = v.s.citizens.filter((z) => z.job === q.id), here = people.filter((z) => !z.stuck).length, wanted = wantedOf(def, q);
  const doing = (z: typeof people[number]) => z.why ? say(v.rules, z.why.code, z.why.vars) : z.carry?.n ? v.say("ui_carries", { n: z.carry.n, item: nameOf(v.rules, z.carry.id) }) : v.say(z.phase === "toPost" ? "ui_on_way" : "ui_at_work");
  return h("div", { class: "i2-grow-crew", attrs: { role: "group", "aria-label": `Au travail : ${Math.max(wanted, here)} sur ${places}` } }, ...Array.from({ length: places }, (_, i) => {
    const k = i + 1, z = people[i], coming = k > here && k <= wanted;
    const title = [k === wanted ? "Un de moins" : `${k} au travail`, ...(z ? [`${z.name}, ${GRADE_NAMES[gradeOf(z, q.build)]} : ${doing(z)}`] : coming ? [v.s.citizens.length ? whyNobody(v.s, v.rules) || v.say("ui_waiting") : v.say("ui_nobody")] : [])].join(" · ");
    const el = h("button", { type: "button", title, attrs: { "aria-label": title, "aria-pressed": String(k <= wanted) }, dataset: data(k) },
      man(k <= Math.max(wanted, here) ? "var(--i2-green-light)" : null, "", coming ? "coming" : ""));
    el.disabled = off;
    return el;
  }));
}

/** The switch of one workshop. `data-focus`: the keyboard stays on it once it has changed. */
export function runSwitch(q: Placed, name: string): HTMLElement {
  const off = isOff(q), said = `${name} : ${off ? "arrêté, reprendre" : "en marche, arrêter"}`;
  return h("button", { type: "button", class: `i2-switch${off ? "" : " on"}`, title: said, attrs: { role: "switch", "aria-checked": String(!off), "aria-label": said }, dataset: { set: off ? "off:0" : "off:1", focus: "run" } }, h("i"));
}

const PRIORITY = ["après les autres", "comme les autres", "avant les autres"];

/** Its place in line, in three bars: a click goes to the next of the three. Only where people work. */
export function priorityButton(v: Win, q: Placed): HTMLElement | null {
  if (!placesOf(v.rules.builds.find((b) => b.id === q.build)!, q)) return null;
  const first = priorityOf(q), said = `Passe ${PRIORITY[first]} : toucher pour changer`;
  // shown when it is not the usual one, or when the row is under the hand (recipes.css)
  return h("button", { type: "button", class: `i2-grow-mini${first === 1 ? " usual" : ""}`, title: said, attrs: { "aria-label": said }, dataset: { set: `priority:${(first + 1) % 3}`, focus: "priority" } },
    h("span", { class: `i2-grow-prio p${first}` }, h("i"), h("i"), h("i")));
}

/** The recipes as small squares, a click makes it or not; null when there is no choice. */
export function recipePicker(v: Win, q: Placed): HTMLElement | null {
  const list = tableRecipes(v.rules, v.s, q);
  // what a later age makes, or is made of, is not shown before its time
  const ageOf = (id: string) => itemAge(v.rules, id);
  const seen = list.filter((r) => r.on || Math.max(ageOf(r.item), ...v.rules.recipes.find((x) => x.id === r.id)!.in.map((i) => ageOf(i.id))) <= v.s.age);
  if (seen.length < 2) return null;
  return h("div", { class: "i2-picker", attrs: { role: "group", "aria-label": "Recettes" } }, ...seen.map((r) => {
    const last = r.on && !tickRecipe(list, r.id);
    const takes = v.rules.recipes.find((x) => x.id === r.id)!.in.map((i) => `${i.n} ${nameOf(v.rules, i.id).toLowerCase()}`).join(", ");
    const title = `${r.name} (${takes}) : ${r.on ? "fabriquée" : "pas fabriquée"}${last ? ". La dernière recette choisie : choisis-en une autre avant" : ""}`;
    return h("button", { type: "button", class: `i2-tick${r.on ? " on" : ""}`, title, attrs: { "aria-label": title, "aria-pressed": String(r.on), "aria-disabled": String(last) }, dataset: { do: `tick:${r.id}`, recipe: r.id, focus: `tick:${r.id}` } },
      h("i", { style: { "background-image": `url(${iconUrl(r.item)})` } }));
  }));
}
