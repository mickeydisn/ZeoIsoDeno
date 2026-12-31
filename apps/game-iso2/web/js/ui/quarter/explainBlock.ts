/// <reference lib="dom" />
/** Why a quarter goes faster or slower: one folded line, then its bonuses in green and its lacks in red (quarters/bonus.ts). */
import { explain, type Reason } from "@iso-engine/game/quarters/bonus.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { facts } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Win } from "../parts/win.ts";
import { foldBlock } from "./foldBlock.ts";

const signed = (n: number) => `${n < 0 ? "−" : "+"} ${Math.abs(n)} %`;
const FOOD = / : nourriture( mangée)?/;

/** The label of the fold: what the reasons add up to for the speed of the work. */
export function speedLabel(list: Reason[]): string {
  const speed = list.filter((r) => / : (vitesse|travail)( \(|$)/.test(r.reason));
  return speed.length ? `Vitesse du quartier : ${signed(Math.round(speed.reduce((n, r) => n + r.n, 0)))}` : "Bonus et manques du quartier";
}

export function speedFold(v: Win): HTMLElement[] {
  const list = explain(v.s, v.rules, v.p.id);
  if (!list.length) return [];
  return foldBlock(v, "speed", speedLabel(list), [facts(list.map(({ reason, n }) => {
    const food = FOOD.test(reason), much = Math.abs(Math.round(n));
    // more eaten is a loss, less a gain: said in words, a sign would contradict the colour
    const good = food ? n < 0 : n > 0;
    return [reason.replace(FOOD, ""), h("b", { class: good ? "end ok" : "end bad" }, food ? `Mange ${much} % de ${n > 0 ? "plus" : "moins"}` : signed(Math.round(n)))];
  }))]);
}
