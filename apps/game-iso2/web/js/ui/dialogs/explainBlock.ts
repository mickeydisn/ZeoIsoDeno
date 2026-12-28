/// <reference lib="dom" />
/** Why a quarter goes faster or slower: its bonuses in green, its lacks in red (quarterBonus.ts). */
import { explain } from "@iso-engine/game/quarterBonus.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";

export function explainBlock(s: GameState, rules: Rules, id: number): HTMLElement[] {
  const list = explain(s, rules, id);
  if (!list.length) return [];
  return [h("div", { class: "i2-q-explain" }, ...list.map(({ reason, n }) => {
    // more eaten is a loss, less a gain
    const good = /nourriture/i.test(reason) ? n < 0 : n > 0;
    return h("p", { class: good ? "good" : "bad" }, h("span", {}, reason), h("b", {}, `${n > 0 ? "+" : "−"} ${Math.abs(Math.round(n))} %`));
  }))];
}
