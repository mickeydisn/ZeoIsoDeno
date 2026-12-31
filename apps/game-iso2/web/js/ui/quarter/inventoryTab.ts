/// <reference lib="dom" />
/** The inventory of a storage: what it holds in squares, the bag under it; a click moves a stack across. */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { capacityOf, itemAge } from "@iso-engine/game/sites/levels.ts";
import { say } from "@iso-engine/game/rules.ts";
import { ageWhy, chosenItems, misplaced, placesByAge, placesName, roomFor, STORE_STACK } from "@iso-engine/game/goods/stacks.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bar, button, choices, note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Win } from "../parts/win.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";

/** The order the items were first shown in, for each storage: a square keeps its place. */
const places = new Map<number, string[]>();

/** Why this storage takes none of an item now; empty: it takes some. */
export function refusal(v: Win, item: string): string {
  if (roomFor(v.rules, v.p, item) > 0) return "";
  const age = ageWhy(v.rules, [v.p], item);
  if (age) return say(v.rules, age.code, age.vars);
  if (v.def.archive && !v.def.archive.includes(item)) return "pas pour la recherche";
  const only = chosenItems(v.p);
  if (only && !only.includes(item)) return "les filtres la refusent";
  const max = v.p.conf?.stacks?.[item];
  return max && (v.p.store.find((x) => x.id === item)?.n ?? 0) >= max * STORE_STACK ? "la quantité maximum est atteinte" : "il n'y a plus de place";
}

/** The reason without its leading item name (some rule texts start with it). */
const reasonOf = (rules: Win["rules"], id: string, why: string): string => {
  const name = `${nameOf(rules, id)} : `;
  return why.startsWith(name) ? why.slice(name.length) : why;
};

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
  }), { least: 14 });

  const ids = [...new Set(s.inventory.slots.flatMap((x) => x ? [x.id] : []))];
  const bag = ids.map((id) => ({ id, n: count(s.inventory, id), why: refusal(v, id) }));
  const refused = bag.filter((x) => x.why), open = bag.filter((x) => !x.why);
  // one line per reason, its items listed together
  const byWhy = new Map<string, string[]>();
  for (const x of refused) byWhy.set(reasonOf(rules, x.id, x.why), [...(byWhy.get(reasonOf(rules, x.id, x.why)) ?? []), nameOf(rules, x.id)]);
  const lost = misplaced(rules, p);
  const ages = [{ id: "", label: "Tout" }, ...aged.map((x) => ({ id: String(x.age), label: `Âge ${x.age}` }))];
  return [
    apart(h("span", {}, "Place utilisée"), h("small", {}, `${held} / ${capacity} pièces`)),
    bar(capacity ? held / capacity : 0, "Réserve"),
    ...sorts.map((x) => {
      const free = Math.max(0, Math.min(x.places - x.held, capacity - held));
      return note(`${placesName(rules, p, x)} : ${x.held} / ${x.places} pièces, ${free ? `${free} libre${free > 1 ? "s" : ""}` : "plein"}`);
    }),
    ...(aged.length > 1 ? [choices(ages, String(ui.age ?? ""), (id) => (ui.age = id ? Number(id) : null, v.redraw()), "age")] : []),
    stored,
    ...(lost.length ? [note(`Plus de place pour leur âge ici, à ranger ailleurs : ${lost.map((x) => `${nameOf(rules, x.id)} (${x.n})`).join(", ")}.`, "bad")] : []),
    title("Votre sac", button({ text: "Tout ranger ici", kind: "go", off: !open.length && "rien à ranger", press: () => open.forEach((x) => v.on.deposit(p.id, x.id, x.n)) })),
    squares(bag.map(({ id, n, why }) => square({ id, n, title: why ? `${nameOf(rules, id)} (${n}) : ${reasonOf(rules, id, why)}` : `Ranger ici : ${nameOf(rules, id)} (${n})`, disabled: !!why, cls: why ? "off" : "", data: { deposit: id } })), { least: 7 }),
    ...[...byWhy].map(([why, names]) => note(`${names.join(", ")} : ${why}`)),
    note("Un clic fait passer un objet de la réserve au sac, ou du sac à la réserve."),
  ];
}
