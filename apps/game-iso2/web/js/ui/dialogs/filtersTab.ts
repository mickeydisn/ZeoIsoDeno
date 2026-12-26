/// <reference lib="dom" />
/** What a storage takes: the known items in squares, the quantities of the one picked, what the carriers do. */
import { keptOf, priorityOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { itemAge } from "@iso-engine/game/levels.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { holdsAge, overAge, STORE_STACK, stacksTotal, stacksUsed, storageFor } from "@iso-engine/game/stacks.ts";
import { carriersReach } from "@iso-engine/game/storeFlow.ts";
import { relayWords } from "../../../../../../libs/web/gameUi/research/text.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { nextKeep } from "../../../../../../libs/web/gameUi/machine.ts";
import { note, square, squares, title } from "./squares.ts";
import { choices, FLOW_ART, RANK_ART } from "./three.ts";
import type { Win } from "./win.ts";

const FLOW = {
  normal: ["Laisser faire", "Ils ne déplacent rien exprès entre vos réserves."],
  in: ["Remplir ici", "Ils apportent ici ce que vos autres réserves ont."],
  out: ["Vider d'ici", "Ils emportent ce qui est ici vers vos autres réserves."],
} as const;

/** "Passe avant les autres ?", for a storage or a workshop. */
export const rankChoice = (first: number): HTMLElement[] => [
  h("h3", {}, "Passe avant les autres ?"),
  choices("Passe avant les autres ?", ["Après", "Comme les autres", "Avant"].map((label, n) => ({ label, on: first === n, drawing: RANK_ART[n], data: { set: `priority:${n}` } }))),
];

/** Why one more stack of this item cannot be given; empty: it can. */
export function noStack(v: Win, item: string): string {
  const { rules, p, def } = v, stacks = p.conf?.stacks ?? {}, age = itemAge(rules, item);
  if (!holdsAge(rules, p, item)) return `Aucune place pour l'âge ${age} ici. Il faut : ${storageFor(rules, age, [p])}.`;
  if (stacksUsed(p) >= stacksTotal(def, p)) return "Toutes les piles sont données : retires-en une.";
  const over = overAge(rules, p, { ...stacks, [item]: (stacks[item] ?? 0) + 1 });
  return over ? `Les ${over.total} piles de l'âge ${age} sont données : retires-en une.` : "";
}

function stepper(name: string, value: string, less: (() => void) | null, more: (() => void) | null, why = ""): HTMLElement {
  const button = (cls: string, text: string, said: string, press: (() => void) | null) =>
    h("button", { type: "button", class: cls, title: said, attrs: { "aria-label": said }, disabled: !press, ...(press ? { onclick: press } : {}) }, text);
  return h("div", { class: "i2-step" }, h("span", {}, name),
    button("less", "−", `${name} : moins`, less), h("b", {}, value), button("more", "+", why || `${name} : plus`, more));
}

function picked(v: Win, item: string): HTMLElement {
  const { rules, p } = v, stacks = p.conf?.stacks ?? {}, n = stacks[item] ?? 0, keep = keptOf(p, item), why = noStack(v, item);
  const set = (by: number) => {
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
  return h("div", { class: "i2-box", dataset: { item } },
    title(nameOf(rules, item), h("small", {}, n ? `jusqu'à ${n * STORE_STACK} pièces` : Object.keys(stacks).length ? "refusé" : "pris, sans maximum")),
    stepper("Quantité maximum", n ? String(n * STORE_STACK) : Object.keys(stacks).length ? "0" : "∞", n ? () => set(-1) : null, why ? null : () => set(1), why),
    stepper("Toujours en laisser", String(keep), below === undefined ? null : () => keeping(below), nextKeep(keep) > keep ? () => keeping(nextKeep(keep)) : null),
    ...(why ? [note(why, "bad")] : []));
}

export function filtersTab(v: Win, carriers: HTMLElement[] = []): HTMLElement[] {
  const { s, rules, p, def, ui } = v, stacks = p.conf?.stacks ?? {}, chosen = Object.keys(stacks).length > 0;
  // the items known so far: made, carried, stored or already chosen
  const known = rules.items.filter((i) => !i.tool && (i.id in stacks || holdsAge(rules, p, i.id) && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || s.placed.some((q) => q.store.some((x) => x.id === i.id)))));
  if (ui.item && !known.some((i) => i.id === ui.item)) ui.item = null;
  const grid = squares(known.map((i) => {
    const n = stacks[i.id] ?? 0, keep = keptOf(p, i.id), takes = chosen ? n > 0 : holdsAge(rules, p, i.id);
    const said = `${i.name} : ${takes ? n ? `gardé jusqu'à ${n * STORE_STACK}` : "gardé" : "refusé"}${keep ? `, toujours ${keep} laissés` : ""}`;
    return square({
      id: i.id, title: said, n: n ? n * STORE_STACK : undefined, badge: keep ? `≥${keep}` : "",
      cls: `${!takes ? "off" : chosen ? "yes" : ""}${ui.item === i.id ? " sel" : ""}`, data: { choose: i.id },
      press: () => (ui.item = ui.item === i.id ? null : i.id, v.redraw()),
    });
  }));
  const flow = p.conf?.flow ?? "normal";
  return [
    title("Ce que la réserve garde", h("small", {}, `${stacksUsed(p)} / ${stacksTotal(def, p)} piles données`)),
    grid,
    note(chosen ? "Elle ne prend que ce qui a un cadre vert." : def.archive ? "Aucun choix : elle garde ce qui sert à la recherche." : "Aucun choix : elle prend de tout."),
    ...(ui.item ? [picked(v, ui.item)] : [note("Touche un objet pour choisir ses quantités.")]),
    h("h3", {}, "Les porteurs"),
    choices("Les porteurs", (["normal", "in", "out"] as const).map((f) => ({ label: FLOW[f][0], on: flow === f, drawing: FLOW_ART[f], data: { set: `flow:${f}` } }))),
    note(FLOW[flow][1]),
    ...(carriersReach(s, rules, p) ? [] : [note(`Aucun porteur ne passe ici : ${relayWords(s, rules) ?? "bâtis un relais de porteurs"}.`, "bad")]),
    ...carriers,
    ...rankChoice(priorityOf(p)),
  ];
}
