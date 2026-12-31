/// <reference lib="dom" />
/** The wagons of a train: what their places carry, how many there are, building one. */
import { bill } from "../../../../../../libs/engine/game/mono/lay.ts";
import { count } from "../../../../../../libs/engine/game/goods/inventory.ts";
import { placeCap, seats } from "../../../../../../libs/engine/game/mono/slots.ts";
import { type MonoTrain, PLACES } from "../../../../../../libs/engine/game/mono/types.ts";
import type { Stack } from "@iso-engine/game/types.ts";
import { nameOf, wordOf } from "@iso-engine/game/rules/lookup.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { price, square } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, button, note, row, stack, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Panel } from "./panel.ts";
import { monoOf, part } from "./shared.ts";

/** One wagon: its places side by side. */
export const wagon = (n: number, ...places: HTMLElement[]): HTMLElement =>
  h("span", { class: "tr-wagon", dataset: { part: `w${n}` }, attrs: { role: "group", "aria-label": `Wagon ${n + 1}` } }, ...places);

/** A train: its wagons, with what each of their places carries. */
export function drawnTrain(v: Panel, t: MonoTrain, small = false): HTMLElement {
  const cap = placeCap(v.rules.settings.mono!.wagonCap), orders = monoOf(v.s).lines.find((l) => l.id === t.line)?.orders ?? [], n = orders.length;
  // the stop that filled it: the last one that loads
  const from = Array.from({ length: n }, (_, i) => orders[(t.order - (t.waiting ? 0 : 1) - i + 2 * n) % n]).find((o) => o.take !== "none");
  const at = seats(from?.take ?? "all", t.wagons, t.cargo);
  return h("span", { class: `tr-train${small ? " small" : ""}` }, ...Array.from({ length: t.wagons }, (_, w) =>
    wagon(w, ...at.slice(w * PLACES, (w + 1) * PLACES).map((x) =>
      x ? square({ id: x.id, title: `${nameOf(v.rules, x.id)} : ${x.n} / ${cap}`, n: x.n }) : h("span", { class: "ui-sq empty", title: "Vide" })))));
}

/** One button a wagon the rules allow: a click asks for that many; on the last one, one less. */
export function wagonPicker(v: Panel, now: number, what: string, pick: (n: number) => void): HTMLElement {
  const max = v.rules.settings.mono!.maxWagons;
  return h("div", { class: "ui-row wrap", attrs: { role: "group", "aria-label": "Wagons" } }, h("span", { class: "dim" }, "Wagons"),
    ...Array.from({ length: max }, (_, i) => {
      const n = i + 1, to = n === now ? n - 1 : n, said = `${to} wagon${to > 1 ? "s" : ""}`;
      return button({ text: String(n), mini: true, on: n <= now, title: said, attrs: { "aria-label": said }, data: { mono: `${what}:${n}`, part: `w${n}` }, press: () => pick(to) });
    }));
}

export const trainPrice = (v: Panel, wagons: number): Stack[] => bill([v.rules.settings.mono!.train, 1], [v.rules.settings.mono!.wagon, wagons]);
/** "lingot de fer", ten of them: "lingots de fer". */
const some = (word: string, n: number): string => n < 2 ? word : word.replace(/^\S+/, (w) => /[sxz]$/.test(w) ? w : /(au|eu)$/.test(w) ? `${w}x` : `${w}s`);

/** "Il manque 10 lingots de fer", or "". */
export function lacks(v: Panel, wagons: number): string {
  const list = trainPrice(v, wagons).map((c) => ({ id: c.id, n: c.n - count(v.s.inventory, c.id) })).filter((c) => c.n > 0);
  return list.length ? `Il manque ${list.map((c) => `${c.n} ${some(wordOf(v.rules, c.id), c.n)}`).join(", ")}` : "";
}

/** Picks the wagons, says the price, builds. `off`: why it cannot be. */
export function builder(v: Panel, label: string, what: string, off: string, build: (wagons: number) => void): HTMLElement {
  const wagons = Math.min(v.ui.wagons, v.rules.settings.mono!.maxWagons), why = off || lacks(v, wagons);
  return part(what, well(stack(
    wagonPicker(v, wagons, "wagons", (n) => v.set({ wagons: n })),
    apart(price(v.rules, trainPrice(v, wagons), { s: v.s }), row(button({ text: label, kind: "go", off: why, data: { mono: what }, press: () => build(wagons) }))),
    why ? note(why) : null)));
}
