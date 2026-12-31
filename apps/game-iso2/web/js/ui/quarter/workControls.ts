/// <reference lib="dom" />
/** What is done to one workshop where its work is shown: its people, on or off, its place in line, which recipes it makes. */
import { isOff, placesOf, priorityOf, wantedOf } from "@iso-engine/game/conf.ts";
import { itemAge } from "@iso-engine/game/sites/levels.ts";
import { say } from "@iso-engine/game/rules.ts";
import { GRADE_NAMES, gradeOf } from "@iso-engine/game/research/skills.ts";
import { tableRecipes } from "@iso-engine/game/work/tableWork.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { button, crew as people, toggle } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { whyNobody } from "../../../../../../libs/web/gameUi/windows/machine.ts";
import { tickRecipe } from "./growOrder.ts";
import type { Win } from "../parts/win.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";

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
  const here = v.s.citizens.filter((z) => z.job === q.id), at = here.filter((z) => !z.stuck).length, wanted = wantedOf(def, q);
  const doing = (z: typeof here[number]) => z.why ? say(v.rules, z.why.code, z.why.vars) : z.carry?.n ? v.say("ui_carries", { n: z.carry.n, item: nameOf(v.rules, z.carry.id) }) : v.say(z.phase === "toPost" ? "ui_on_way" : "ui_at_work");
  // the click is read by the window (`data`)
  const el = people({ now: at, want: wanted, max: places, ask: () => {}, data });
  const buttons = [...el.children].filter((b) => (b as HTMLElement).dataset && Object.keys((b as HTMLElement).dataset).length) as HTMLButtonElement[];
  buttons.forEach((b, i) => {
    b.disabled = off || b.disabled;
    // above a dozen there are only − and +
    if (places > buttons.length) return;
    const k = i + 1, z = here[i], coming = k > at && k <= wanted;
    const title = [k === wanted ? "Un de moins" : `${k} au travail`, ...(z ? [`${z.name}, ${GRADE_NAMES[gradeOf(z, q.build)]} : ${doing(z)}`] : coming ? [v.s.citizens.length ? whyNobody(v.s, v.rules) || v.say("ui_waiting") : v.say("ui_nobody")] : [])].join(" · ");
    b.title = title;
    b.setAttribute("aria-label", title);
    b.setAttribute("aria-pressed", String(k <= wanted));
  });
  return el;
}

/** The switch of one workshop. `data-focus`: the keyboard stays on it once it has changed. */
export function runSwitch(q: Placed, name: string): HTMLElement {
  const off = isOff(q), said = `${name} : ${off ? "arrêté, reprendre" : "en marche, arrêter"}`;
  return toggle(!off, said, () => {}, { set: off ? "off:0" : "off:1", focus: "run" });
}

/** The three places in line, said the same way everywhere, and their signs. */
export const PRIORITY_WORDS = ["Après", "Comme les autres", "Avant"], PRIORITY_MARKS = ["▼", "=", "▲"];

/** Its place in line: a click goes to the next of the three. Only where people work. `room`: said in words. */
export function priorityButton(v: Win, q: Placed, room = false): HTMLElement | null {
  if (!placesOf(v.rules.builds.find((b) => b.id === q.build)!, q)) return null;
  const first = priorityOf(q), said = `Priorité : ${PRIORITY_WORDS[first]}. Toucher pour changer`;
  return button({ text: room ? `Priorité : ${PRIORITY_WORDS[first]}` : PRIORITY_MARKS[first], mini: true, title: said, attrs: { "aria-label": said }, data: { set: `priority:${(first + 1) % 3}`, focus: "priority" } });
}

/** The recipes as small squares, a click makes it or not; null when there is no choice. */
export function recipePicker(v: Win, q: Placed): HTMLElement | null {
  const list = tableRecipes(v.rules, v.s, q);
  // what a later age makes, or is made of, is not shown before its time
  const ageOf = (id: string) => itemAge(v.rules, id);
  const seen = list.filter((r) => r.on || Math.max(ageOf(r.item), ...v.rules.recipes.find((x) => x.id === r.id)!.in.map((i) => ageOf(i.id))) <= v.s.age);
  if (seen.length < 2) return null;
  return squares(seen.map((r) => {
    const last = r.on && !tickRecipe(list, r.id);
    const takes = v.rules.recipes.find((x) => x.id === r.id)!.in.map((i) => `${i.n} ${nameOf(v.rules, i.id).toLowerCase()}`).join(", ");
    const title = `${r.name} (${takes}) : ${r.on ? "fabriquée" : "pas fabriquée"}${last ? ". La dernière recette choisie : choisis-en une autre avant" : ""}`;
    const el = square({ id: r.item, title, on: r.on, cls: r.on ? "" : "off", data: { do: `tick:${r.id}`, recipe: r.id, focus: `tick:${r.id}` } });
    el.setAttribute("aria-pressed", String(r.on));
    el.setAttribute("aria-disabled", String(last));
    return el;
  }), { across: "line" });
}
