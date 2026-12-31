/// <reference lib="dom" />
/**
 * The tab "Réserve" of a storage: what it holds in squares, the bag under it; a click moves a stack across. The line of
 * the rules opens the setting mode: a click on a good then picks it, and its rule is set under the squares.
 */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { capacityOf, itemAge } from "@iso-engine/game/sites/levels.ts";
import { say } from "@iso-engine/game/rules.ts";
import { ageWhy, chosenItems, misplaced, placesByAge, placesName, roomFor, stacksTotal, stacksUsed, STORE_STACK } from "@iso-engine/game/goods/stacks.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bar, button, choices, note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Win } from "../parts/win.ts";
import { foldBlock } from "./foldBlock.ts";
import { knownGoods, ruleCard, ruleCount, ruleLook } from "./storeRules.ts";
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

export function reserveTab(v: Win): HTMLElement[] {
  const { s, p, def, rules, ui } = v;
  const held = p.store.reduce((n, x) => n + x.n, 0), capacity = capacityOf(def, p);
  const sorts = placesByAge(rules, p).filter((x) => x.accepts || x.age !== Infinity), aged = sorts.filter((x) => !x.accepts);
  if (ui.age !== null && !aged.some((x) => x.age === ui.age)) ui.age = null;
  const before = places.get(p.id) ?? [], here = p.store.filter((x) => x.n > 0);
  const order = [...before.filter((id) => here.some((x) => x.id === id)), ...here.map((x) => x.id).filter((id) => !before.includes(id))];
  places.set(p.id, order);
  const setting = ui.open.includes("rules"), known = knownGoods(v), stacked = here.map((x) => x.id);
  const unstocked = known.filter((id) => !stacked.includes(id));
  if (ui.item && !known.includes(ui.item) && !stacked.includes(ui.item)) ui.item = null;
  const pick = (id: string) => () => (ui.item = ui.item === id ? null : id, v.redraw());
  const good = (id: string, set = setting) => {
    const n = here.find((x) => x.id === id)?.n, name = nameOf(rules, id), look = ruleLook(v, id), ruled = look.badge ? ` : ${look.said}` : "";
    return set
      ? square({ id, n, title: `Régler : ${name}${n ? ` (${n})` : ""}, ${look.said}`, badge: look.badge, cls: look.cls, on: ui.item === id, data: { choose: id }, press: pick(id) })
      : square({ id, n, title: `Prendre : ${name} (${n})${ruled}`, badge: look.badge, data: { take: id } });
  };
  const stored = squares(order.filter((id) => ui.age === null || itemAge(rules, id) === ui.age).map((id) => good(id)), { least: 14 });
  const rules_ = ruleCount(v), chosen = chosenItems(p) !== null;
  const rule = rules_ ? `${rules_} règle${rules_ > 1 ? "s" : ""}` : def.archive ? "Prend : ce qui sert à la recherche" : "Prend : tout";
  const stock = here.find((x) => x.id === ui.item)?.n;
  const settings = foldBlock(v, "rules", rule, [
    note(`Touche un objet pour le régler. ${chosen ? "La réserve ne prend que ce qui a un cadre vert." : ""}`.trim()),
    ...(unstocked.length ? [squares(unstocked.map((id) => good(id, true)))] : []),
    note(`${stacksUsed(p)} / ${stacksTotal(def, p)} piles données`),
    ...(ui.item ? [ruleCard(v, ui.item, ...(stock ? [button({ text: "Prendre dans le sac", kind: "go", data: { take: ui.item } })] : []))] : []),
  ]);
  const lines = sorts.map((x) => {
    const free = Math.max(0, Math.min(x.places - x.held, capacity - held));
    return `${placesName(rules, p, x)} : ${x.held} / ${x.places} pièces, ${free ? `${free} libre${free > 1 ? "s" : ""}` : "plein"}`;
  });

  const ids = [...new Set(s.inventory.slots.flatMap((x) => x ? [x.id] : []))];
  const bag = ids.map((id) => ({ id, n: count(s.inventory, id), why: refusal(v, id) }));
  const refused = bag.filter((x) => x.why), open = bag.filter((x) => !x.why);
  const lost = misplaced(rules, p);
  const ages = [{ id: "", label: "Tout" }, ...aged.map((x) => ({ id: String(x.age), label: `Âge ${x.age}` }))];
  const gauge = bar(capacity ? held / capacity : 0, "Réserve");
  gauge.title = lines.join("\n");
  return [
    apart(h("span", {}, "Place utilisée"), h("small", { title: lines.join("\n") }, `${held} / ${capacity} pièces`)),
    gauge,
    ...(aged.length > 1 ? [choices(ages, String(ui.age ?? ""), (id) => (ui.age = id ? Number(id) : null, v.redraw()), "age")] : []),
    stored,
    ...(lost.length ? [note(`Plus de place pour leur âge ici, à ranger ailleurs : ${lost.map((x) => `${nameOf(rules, x.id)} (${x.n})`).join(", ")}.`, "warn")] : []),
    ...settings,
    title("Ton sac", button({ text: "Tout ranger ici", kind: "go", off: !open.length && "rien à ranger", press: () => open.forEach((x) => v.on.deposit(p.id, x.id, x.n)) })),
    squares(bag.map(({ id, n, why }) => square({ id, n, title: why ? `${nameOf(rules, id)} (${n}) : ${reasonOf(rules, id, why)}` : `Ranger ici : ${nameOf(rules, id)} (${n})`, disabled: !!why, cls: why ? "off" : "", data: { deposit: id } })), { least: 7 }),
    ...(refused.length ? [note(refused.length > 1 ? `${refused.length} objets n'entrent pas ici` : "1 objet n'entre pas ici")] : []),
  ];
}
