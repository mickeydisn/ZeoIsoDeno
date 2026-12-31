/// <reference lib="dom" />
/** Why a quarter goes faster or slower: its bonuses in green, its lacks in red (quarterBonus.ts). */
import { explain } from "@iso-engine/game/quarters/bonus.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { facts } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

export function explainBlock(s: GameState, rules: Rules, id: number): HTMLElement[] {
  const list = explain(s, rules, id);
  if (!list.length) return [];
  return [facts(list.map(({ reason, n }) => {
    // more eaten is a loss, less a gain
    const good = /nourriture/i.test(reason) ? n < 0 : n > 0;
    return [reason, h("b", { class: good ? "end ok" : "end bad" }, `${n > 0 ? "+" : "−"} ${Math.abs(Math.round(n))} %`)];
  }))];
}
