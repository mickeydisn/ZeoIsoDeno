/// <reference lib="dom" />
/** The page "Améliorer" of the bag: one line a ladder, the next step with its picture, price and gain. */
import { stockOf } from "@iso-engine/game/roads/roads.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { itemPicture, price } from "../kit/goods.ts";
import { button, say, stack } from "../kit/pieces.ts";
import { toolSteps, type ToolStep } from "./toolSteps.ts";

/** The picture of a ladder when there is no tool to show (the bag, the carriers). */
const PICTURE: Record<ToolStep["id"], string> = { axe: "axe", pickaxe: "pickaxe", bag: "basket", cart: "wheel" };

export function toolLadder(s: GameState, rules: Rules, act: (a: Action) => void): HTMLElement {
  const have = (id: string) => stockOf(s, rules, id);
  return stack(...toolSteps(s, rules).map((t) => {
    const next = t.next, name = h("b", {}, t.name, h("small", {}, ` ${t.now}`));
    const picture = itemPicture(next && (t.id === "axe" || t.id === "pickaxe") ? next.picture : PICTURE[t.id]);
    if (!next) return say([name, h("small", {}, "Au plus haut !")], "", { picture, data: { part: t.id } });
    const off = next.locked || next.cost.some((c) => have(c.id) < c.n) && "Il manque quelque chose";
    return say([name, h("small", {}, `${next.name} `, h("span", { class: "ok" }, next.gain))], next.locked ?? "", {
      picture,
      data: { part: t.id },
      actions: [price(rules, next.cost, { have }), button({ text: "Obtenir", kind: "go", off, data: { tool: t.id }, press: () => act(next.action) })],
    });
  }));
}
