/// <reference lib="dom" />
/** The inventory of a storage: what it holds in squares, the bag under it; a click moves a stack across. */
import { count } from "@iso-engine/game/inventory.ts";
import { capacityOf, itemAge } from "@iso-engine/game/levels.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { ageWhy, chosenItems, misplaced, placesByAge, placesName, roomFor, STORE_STACK } from "@iso-engine/game/stacks.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { bar, line, note, square, squares, title } from "./squares.ts";
import type { Win } from "./win.ts";

/** The order the items were first shown in, for each storage: a square keeps its place. */
const places = new Map<number, string[]>();

/** Why this storage takes none of an item now; empty: it takes some. */
export function refusal(v: Win, item: string): string {
  if (roomFor(v.rules, v.p, item) > 0) return "";
  const age = ageWhy(v.rules, [v.p], item);
  if (age) return say(v.rules, age.code, age.vars);
  if (v.def.archive && !v.def.archive.includes(item)) return "elle ne sert pas à la recherche";
  const only = chosenItems(v.p);
  if (only && !only.includes(item)) return "les filtres la refusent";
  const max = v.p.conf?.stacks?.[item];
  return max && (v.p.store.find((x) => x.id === item)?.n ?? 0) >= max * STORE_STACK ? "la quantité maximum est atteinte" : "il n'y a plus de place";
}

export function inventoryTab(v: Win): HTMLElement[] {
  const { s, p, def, rules, ui } = v;
  const held = p.store.reduce((n, x) => n + x.n, 0), capacity = capacityOf(def, p);
  const sorts = placesByAge(rules, p).filter((x) => x.accepts || x.age !== Infinity), aged = sorts.filter((x) => !x.accepts);
  if (ui.age !== null && !aged.some((x) => x.age === ui.age)) ui.age = null;
  const before = places.get(p.id) ?? [], here = p.store.filter((x) => x.n > 0);
  const order = [...before.filter((id) => here.some((x) => x.id === id)), ...here.map((x) => x.id).filter((id) => !before.includes(id))];
  places.set(p.id, order);
  const stored = squares(order.filter((id) => ui.age === null || itemAge(rules, id) === ui.age).map((id) => {
    const n = here.find((x) => x.id === id)!.n;
    return square({ id, title: `Prendre : ${nameOf(rules, id)} (${n})`, n, data: { take: id } });
  }), 14);

  const ids = [...new Set(s.inventory.slots.flatMap((x) => x ? [x.id] : []))];
  const bag = ids.map((id) => ({ id, n: count(s.inventory, id), why: refusal(v, id) }));
  const refused = bag.filter((x) => x.why), open = bag.filter((x) => !x.why);
  const lost = misplaced(rules, p);
  const chip = (age: number | null, text: string) => h("button", { type: "button", class: ui.age === age ? "on" : "", attrs: { "aria-pressed": String(ui.age === age) }, onclick: () => (ui.age = age, v.redraw()) }, text);
  return [
    line("Place utilisée", `${held} / ${capacity} pièces`),
    bar(capacity ? held / capacity : 0, "Réserve"),
    ...sorts.map((x) => {
      const free = Math.max(0, Math.min(x.places - x.held, capacity - held));
      return note(`${placesName(rules, p, x)} : ${x.held} / ${x.places} pièces, ${free ? `${free} libre${free > 1 ? "s" : ""}` : "plein"}`);
    }),
    ...(aged.length > 1 ? [h("div", { class: "i2-chips" }, chip(null, "Tout"), ...aged.map((x) => chip(x.age, `Âge ${x.age}`)))] : []),
    stored,
    ...(lost.length ? [note(`Plus de place pour leur âge ici, à ranger ailleurs : ${lost.map((x) => `${nameOf(rules, x.id)} (${x.n})`).join(", ")}.`, "bad")] : []),
    title("Votre sac", h("button", { type: "button", class: "i2-go", disabled: !open.length, onclick: () => open.forEach((x) => v.on.deposit(p.id, x.id, x.n)) }, "Tout ranger ici")),
    squares(bag.map(({ id, n, why }) => square({ id, n, title: why ? `${nameOf(rules, id)} (${n}) : ${why}` : `Ranger ici : ${nameOf(rules, id)} (${n})`, disabled: !!why, cls: why ? "off" : "", data: { deposit: id } })), 7, "bag"),
    ...refused.map((x) => note(`${nameOf(rules, x.id)} : ${x.why}`)),
    note("Toucher un objet le fait passer de la réserve au sac, ou du sac à la réserve."),
  ];
}
