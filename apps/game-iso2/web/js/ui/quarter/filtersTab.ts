/// <reference lib="dom" />
/** What a storage takes: the known items in squares, the quantities of the one picked, what it keeps back. */
import { keptOf, priorityOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { itemAge } from "@iso-engine/game/sites/levels.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { holdsAge, overAge, STORE_STACK, stacksTotal, stacksUsed, storageFor } from "@iso-engine/game/goods/stacks.ts";
import { carriersReach } from "@iso-engine/game/goods/storeFlow.ts";
import { relayWords } from "../../../../../../libs/web/gameUi/research/text.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { choices, note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { nextKeep } from "../../../../../../libs/web/gameUi/windows/machine.ts";
import { stepper } from "../parts/stepper.ts";
import type { Win } from "../parts/win.ts";

const FLOW = {
  normal: ["Laisser faire", "Ils ne déplacent rien exprès entre vos réserves."],
  in: ["Remplir ici", "Ils apportent ici ce que vos autres réserves ont."],
  out: ["Vider d'ici", "Ils emportent ce qui est ici vers vos autres réserves."],
} as const;

// the clicks of these two are read by the window (buildingClicks.ts, `data-set`)
const set = (name: string, list: [id: string, label: string][], now: string): HTMLElement[] =>
  [h("h3", {}, name), choices(list.map(([id, label]) => ({ id, label })), now, () => {}, "set")];

/** "Passe avant les autres ?", for a storage or a workshop. */
export const rankChoice = (first: number): HTMLElement[] =>
  set("Passe avant les autres ?", ["Après", "Comme les autres", "Avant"].map((label, n) => [`priority:${n}`, label]), `priority:${first}`);

/** Why one more stack of this item cannot be given; empty: it can. */
export function noStack(v: Win, item: string): string {
  const { rules, p, def } = v, stacks = p.conf?.stacks ?? {}, age = itemAge(rules, item);
  if (!holdsAge(rules, p, item)) return `Aucune place pour l'âge ${age} ici. Il faut : ${storageFor(rules, age, [p])}.`;
  if (stacksUsed(p) >= stacksTotal(def, p)) return "Toutes les piles sont données : retires-en une.";
  const over = overAge(rules, p, { ...stacks, [item]: (stacks[item] ?? 0) + 1 });
  return over ? `Les ${over.total} piles de l'âge ${age} sont données : retires-en une.` : "";
}

function picked(v: Win, item: string): HTMLElement {
  const { rules, p } = v, stacks = p.conf?.stacks ?? {}, n = stacks[item] ?? 0, keep = keptOf(p, item), why = noStack(v, item);
  const give = (by: number) => {
    const { [item]: was = 0, ...others } = stacks;
    // the item keeps its place in the order of the choice
    v.on.act({ type: "configure", id: p.id, set: { stacks: was + by > 0 ? { ...stacks, [item]: was + by } : others } });
  };
  const keeping = (next: number) => {
    const all = { ...p.conf?.keep, [item]: next };
    if (!next) delete all[item];
    v.on.act({ type: "configure", id: p.id, set: { keep: all } });
  };
  // the steps of what is kept back: 0, 10, 20, 50, 100
  const below = [0, 10, 20, 50, 100].filter((k) => k < keep).pop();
  const data = (way: string) => ({ change: way });
  return h("div", { class: "ui-well ui-stack", dataset: { item } },
    title(nameOf(rules, item), h("small", {}, n ? `jusqu'à ${n * STORE_STACK} pièces` : Object.keys(stacks).length ? "refusé" : "pris, sans maximum")),
    stepper({ name: "Quantité maximum", value: n ? String(n * STORE_STACK) : Object.keys(stacks).length ? "0" : "∞", less: n ? () => give(-1) : null, more: why ? null : () => give(1), why, data }),
    stepper({ name: "Toujours en laisser", value: String(keep), less: below === undefined ? null : () => keeping(below), more: nextKeep(keep) > keep ? () => keeping(nextKeep(keep)) : null, data }),
    why ? note(why, "warn") : null);
}

export function filtersTab(v: Win): HTMLElement[] {
  const { s, rules, p, def, ui } = v, stacks = p.conf?.stacks ?? {}, chosen = Object.keys(stacks).length > 0;
  // the items known so far: made, carried, stored or already chosen
  const known = rules.items.filter((i) => !i.tool && (i.id in stacks || holdsAge(rules, p, i.id) && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || s.placed.some((q) => q.store.some((x) => x.id === i.id)))));
  if (ui.item && !known.some((i) => i.id === ui.item)) ui.item = null;
  const grid = squares(known.map((i) => {
    const n = stacks[i.id] ?? 0, keep = keptOf(p, i.id), takes = chosen ? n > 0 : holdsAge(rules, p, i.id);
    const said = `${i.name} : ${takes ? n ? `gardé jusqu'à ${n * STORE_STACK}` : "gardé" : "refusé"}${keep ? `, toujours ${keep} laissés` : ""}`;
    return square({
      id: i.id, title: said, n: n ? n * STORE_STACK : undefined, badge: keep ? `≥${keep}` : "",
      cls: !takes ? "off" : chosen ? "yes" : "", on: ui.item === i.id, data: { choose: i.id },
      press: () => (ui.item = ui.item === i.id ? null : i.id, v.redraw()),
    });
  }));
  return [
    title("Ce que la réserve garde", h("small", {}, `${stacksUsed(p)} / ${stacksTotal(def, p)} piles données`)),
    grid,
    note(chosen ? "Elle ne prend que ce qui a un cadre vert." : def.archive ? "Aucun choix : elle garde ce qui sert à la recherche." : "Aucun choix : elle prend de tout."),
    ui.item ? picked(v, ui.item) : note("Touche un objet pour choisir ses quantités."),
  ];
}

/** The tab of transport of a storage: what its carriers do, those who carry (`rows`), and its turn. */
export function carriersPart(v: Win, rows: HTMLElement[] = []): HTMLElement[] {
  const { s, rules, p } = v, flow = p.conf?.flow ?? "normal";
  return [
    ...set("Les porteurs", (["normal", "in", "out"] as const).map((f) => [`flow:${f}`, FLOW[f][0]]), `flow:${flow}`),
    note(FLOW[flow][1]),
    ...(carriersReach(s, rules, p) ? [] : [note(`Aucun porteur ne passe ici : ${relayWords(s, rules) ?? "bâtis un relais de porteurs"}.`, "warn")]),
    ...rows,
    ...rankChoice(priorityOf(p)),
  ];
}
