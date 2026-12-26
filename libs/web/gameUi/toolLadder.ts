/// <reference lib="dom" />
/** The page "Outils" of the bag: one card a ladder, the next step with its picture, price and gain. */
import { stockOf } from "@iso-engine/game/roads.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../dom.ts";
import { iconUrl } from "../itemIcons.ts";
import { nameOfItem, toolSteps, type ToolStep } from "./toolSteps.ts";

/** The picture of a ladder when there is no tool to show (the bag, the carriers). */
const PICTURE: Record<ToolStep["id"], string> = { axe: "axe", pickaxe: "pickaxe", bag: "basket", cart: "wheel" };

export function toolLadder(s: GameState, rules: Rules, act: (a: Action) => void): HTMLElement {
  const pic = (id: string) => h("i", { class: "pic", style: { "background-image": `url(${iconUrl(id)})` } });
  return h("div", { class: "ladder" }, ...toolSteps(s, rules).map((t) => {
    const head = h("div", { class: "head" }, pic(t.next && (t.id === "axe" || t.id === "pickaxe") ? t.next.picture : PICTURE[t.id]), h("b", {}, t.name), h("small", {}, t.now));
    if (!t.next) return h("div", { class: "step" }, head, h("span", { class: "gain" }, "Au plus haut !"));
    const next = t.next;
    const enough = next.cost.every((c) => stockOf(s, rules, c.id) >= c.n);
    const button = h("button", { type: "button", class: "bx-change fix", dataset: { tool: t.id }, onclick: () => act(next.action) }, "Obtenir");
    button.disabled = !enough || !!next.locked;
    return h("div", { class: "step" }, head, h("span", {}, `➜ ${next.name}`), h("span", { class: "gain" }, next.gain),
      h("div", { class: "bx-prices" }, ...next.cost.map((c) => h("span", { class: "bx-price", title: nameOfItem(rules, c.id) }, pic(c.id), h("b", {}, `${Math.min(stockOf(s, rules, c.id), c.n)}/${c.n}`)))),
      next.locked ? h("span", { class: "bx-why" }, next.locked) : null, button);
  }));
}
