/// <reference lib="dom" />
/** The card at the end of « Les Mauvais Coups »: won or lost, the stars of the night, the score, the takes, the three dares. */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points, starRow, xpBar } from "../ending.ts";
import type { Event } from "../noise.ts";
import type { Dare, Sum } from "./heist.ts";

export interface CityEnd { sum: Sum; dares: Dare[]; was: number; record: boolean; xp: { from: number; to: number } }
export function cityCard({ sum, dares, was, record, xp }: CityEnd, act: { again(): void; menu(): void; tell(e: Event): void }): HTMLElement {
  const title = sum.won ? "Le Grand Coup !" : "Fini pour toi", why = sum.won ? "Le magot est à la planque." : "Arrêté une fois de trop. Range plus souvent, sors de leur vue.";
  const button = (look: string, sign: string, label: string, press: () => void) => h("button", { type: "button", class: look, onclick: press }, glyph(sign), h("span", {}, label));
  const fact = (sign: string, says: string, value: string) => h("li", { class: "sure" }, glyph(sign), h("span", {}, says), h("b", {}, value));
  return h("div", { class: `final ${sum.won ? "won" : "lost"}`, attrs: { role: "dialog", "aria-label": title } },
    h("h1", {}, title), h("p", {}, why),
    starRow((1 << sum.stars) - 1),
    h("div", { class: "sum" }, h("b", {}, points(sum.score)), h("small", { class: record ? "new" : "" }, record ? was ? `Nouveau record ! Avant : ${points(was)}` : "Premier record !" : `Record : ${points(was)}`)),
    h("ul", { class: "asks" }, fact("box", "Argent mis à l’abri", points(sum.money)), fact("check", "Coups réussis", String(sum.takes)), fact("up", "Meilleur combo", `×${String(sum.best).replace(".", ",")}`), fact("shield", "Arrestations", String(sum.arrests))),
    h("ul", { class: "asks" }, ...dares.map((d) => h("li", { class: d.done ? "sure" : "lost" }, glyph(d.done ? "star" : "close"), h("span", {}, d.says)))),
    h("div", { class: "gain-xp" }, xpBar(xp.from, xp.to, act.tell, 0.5), h("small", {}, `+${xp.to - xp.from} XP`)),
    h("div", { class: "acts" }, button("main", "redo", "Rejouer", act.again), button("", "arena", "Les arènes", act.menu)));
}
