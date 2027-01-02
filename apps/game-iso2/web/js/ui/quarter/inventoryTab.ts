/// <reference lib="dom" />
/**
 * The tab "Réserve" of a storage: what it holds in squares, the bag under it; a click moves a stack across. The switch
 * « Régler les filtres » turns the squares into a choice: a click picks a good, and its rule is set under them.
 */
import { capacityOf, itemAge } from "@iso-engine/game/sites/levels.ts";
import { say } from "@iso-engine/game/rules.ts";
import { ageWhy, chosenItems, misplaced, placesByAge, placesName, refuses, roomFor, stacksTotal, stacksUsed, STORE_STACK } from "@iso-engine/game/goods/stacks.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bar, button, choices, note, plural, title, toggle } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Win } from "../parts/win.ts";
import { bagFoot } from "../bag/bagFoot.ts";
import { knownGoods, ruleCard, ruleCount, ruleLook, storeShare } from "./storeRules.ts";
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
  if (refuses(v.p, item) || only && !only.includes(item)) return "les filtres la refusent";
  const max = v.p.conf?.stacks?.[item];
  return max && (v.p.store.find((x) => x.id === item)?.n ?? 0) >= max * STORE_STACK ? "la quantité maximum est atteinte" : "il n'y a plus de place";
}

/** The reason without its leading item name (some rule texts start with it). */
const reasonOf = (rules: Win["rules"], id: string, why: string): string => {
  const name = `${nameOf(rules, id)} : `;
  return why.startsWith(name) ? why.slice(name.length) : why;
};

export function reserveTab(v: Win): HTMLElement[] {
  const { p, def, rules, ui } = v;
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
  const good = (id: string) => {
    const n = here.find((x) => x.id === id)?.n, name = nameOf(rules, id), look = ruleLook(v, id), ruled = look.badge ? ` : ${look.said}` : "";
    return setting
      ? square({ id, n, title: `Régler : ${name}${n ? ` (${n})` : ""}, ${look.said}`, badge: look.badge, cls: look.cls, on: ui.item === id, data: { choose: id }, press: pick(id) })
      : square({ id, n, title: `Prendre : ${name} (${n})${ruled}`, badge: look.badge, move: p.id, data: { take: id } });
  };
  const stored = squares((setting ? [...order, ...unstocked] : order).filter((id) => ui.age === null || itemAge(rules, id) === ui.age).map((id) => good(id)), { least: 14 });
  const rules_ = ruleCount(v), used = stacksUsed(p), total = stacksTotal(def, p), chosen = !!p.conf?.stacks;
  const rule = rules_ ? `${rules_} règle${rules_ > 1 ? "s" : ""}` : def.archive ? "Prend ce qui sert à la recherche" : "Prend tout";
  const flip = () => {
    ui.open = setting ? ui.open.filter((k) => k !== "rules") : [...ui.open, "rules"];
    v.redraw();
  };
  const stock = here.find((x) => x.id === ui.item)?.n;
  const settings = !setting ? [] : [
    storeShare(v),
    note(`Touche un objet pour le régler. ${chosen ? "La réserve ne prend que ce qui a un cadre vert." : ""}`.trim()),
    ...(chosen ? [note(used > total ? `${plural(used, "bien")} se partagent ${plural(total, "pile")}` : `${used} / ${plural(total, "pile")} données`)] : []),
    ...(ui.item ? [ruleCard(v, ui.item, ...(stock ? [button({ text: "Prendre dans le sac", kind: "go", data: { take: ui.item } })] : []))] : []),
  ];
  if (setting) stored.className += " store-setting";
  const lines = sorts.map((x) => {
    const free = Math.max(0, Math.min(x.places - x.held, capacity - held));
    return `${placesName(rules, p, x)} : ${x.held} / ${x.places} pièces, ${free ? `${free} libre${free > 1 ? "s" : ""}` : "plein"}`;
  });

  const lost = misplaced(rules, p);
  const ages = [{ id: "", label: "Tout" }, ...aged.map((x) => ({ id: String(x.age), label: `Âge ${x.age}` }))];
  const gauge = bar(capacity ? held / capacity : 0, "Réserve");
  gauge.title = lines.join("\n");
  return [
    apart(h("span", {}, "Place utilisée"), h("small", { title: lines.join("\n") }, `${held} / ${capacity} pièces`)),
    gauge,
    ...(aged.length > 1 ? [choices(ages, String(ui.age ?? ""), (id) => (ui.age = id ? Number(id) : null, v.redraw()), "age")] : []),
    // a label: the words click the switch too
    title("En réserve", h("label", { class: "ui-row store-filters" }, h("small", {}, "Régler les filtres"), toggle(setting, "Régler les filtres", flip, { do: "rules" }))),
    note(rule),
    stored,
    ...(lost.length ? [note(`Plus de place pour leur âge ici, à ranger ailleurs : ${lost.map((x) => `${nameOf(rules, x.id)} (${x.n})`).join(", ")}.`, "warn")] : []),
    ...settings,
    ...bagFoot(v, { why: (id) => reasonOf(rules, id, refusal(v, id)), store: true }),
  ];
}
