/// <reference lib="dom" />
/** A line at a glance: its card, its state in words, its stops with the trains at their place. */
import { lineRoute } from "../../../../../../libs/engine/game/mono/route.ts";
import { orderOf } from "../../../../../../libs/engine/game/mono/run.ts";
import { ANY, type Mono, type MonoLine, type MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { itemPicture } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { grow, pickButton, plural, row, stack } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { trainLabel } from "./lineColours.ts";
import { type Panel, stationAt } from "./panel.ts";
import { colourOf, doing, isStuck, lineName, monoOf, part } from "./shared.ts";

/** The colour a state is said in. */
export const toneOf = (t: MonoTrain): string =>
  isStuck(t) || (t.waiting && t.why === "stores_full") ? "bad" : t.held || t.why === "signal" || t.why === "no_goods" ? "gold" : t.depot !== undefined ? "dim" : "ok";

export const trainState = (m: Mono, t: MonoTrain): HTMLElement => h("span", { class: toneOf(t), dataset: { part: "state" } }, doing(m, t));

export function lineState(m: Mono, l: MonoLine): HTMLElement {
  const trains = m.trains.filter((t) => t.line === l.id), out = trains.filter((t) => !(t.depot !== undefined && t.home));
  const bad = out.find((t) => isStuck(t) || (t.waiting && t.why === "stores_full"));
  const still = out.length > 0 && out.every((t) => t.held || t.why === "no_goods") ? out[0] : undefined;
  const [tone, text] = l.orders.length < 2 ? ["dim", "Il manque un arrêt"] : !trains.length ? ["dim", "Aucun train"] : !out.length ? ["dim", "Au dépôt"]
    : bad ? ["bad", doing(m, bad)] : still ? ["gold", doing(m, still)] : ["ok", "Roule bien"];
  return h("span", { class: tone, dataset: { part: "state" } }, text);
}

/** Where a train stands on its line: the stop it left or stands at, and how far to the next one (0 to 1). Null: not on it. */
export function placeOn(m: Mono, l: MonoLine, t: MonoTrain): { leg: number; part: number } | null {
  const n = l.orders.length;
  if (t.depot !== undefined || t.home || t.turn || !n || !orderOf(m, t)) return null;
  const to = t.order < n ? t.order : 0;
  if (t.waiting || n < 2) return { leg: to, part: 0 };
  const leg = (to - 1 + n) % n, path = lineRoute(m, l.orders)[leg];
  if (!path || path.length < 2) return null;
  const head = t.tiles[Math.max(0, Math.min(t.tiles.length - 1, Math.ceil(t.at - 0.5)))], i = path.indexOf(head);
  const done = i >= 0 ? i / (path.length - 1) : 1 - (t.tiles.length - 1 - t.at) / (path.length - 1);
  return { leg, part: Math.max(0, Math.min(1, done)) };
}

const percent = (x: number): string => `${Math.round(x * 1000) / 10}%`;

/** Two stops: from one end to the other and back. More: all of them in a row, then the first again. */
export function ribbon(v: Panel, l: MonoLine): HTMLElement {
  const m = monoOf(v.s), n = l.orders.length, names = l.orders.map((o) => stationAt(m, o.station)?.name ?? "?");
  if (!n) return h("small", { dataset: { part: "ribbon" } }, "Aucun arrêt.");
  const points = n > 2 ? [...names, `↺ ${names[0]}`] : names;
  const trains = m.trains.filter((t) => t.line === l.id).flatMap((t) => {
    const at = placeOn(m, l, t);
    if (!at) return [];
    const x = n > 2 ? (at.leg + at.part) / n : n < 2 ? 0 : at.leg ? 1 - at.part : at.part;
    return [h("b", { title: `${t.name} : ${doing(m, t)}`, dataset: { part: `m${t.id}` }, style: { left: percent(x) } }, trainLabel(t))];
  });
  return part("ribbon", stack(
    h("div", { class: "tr-rib" }, ...points.map((_, i) => h("i", { style: { left: percent(points.length < 2 ? 0 : i / (points.length - 1)) } })), ...trains),
    h("div", { class: "ui-row apart" }, ...points.map((name, i) => h("small", { dataset: { part: `n${i}` } }, name)))));
}

/** Its number in the list, in its colour. */
export const chip = (m: Mono, l: MonoLine): HTMLElement => h("b", { class: "tr-chip" }, String(m.lines.indexOf(l) + 1));

export function lineCard(v: Panel, l: MonoLine): HTMLElement {
  const m = monoOf(v.s), n = m.trains.filter((t) => t.line === l.id).length;
  const goods = [...new Set(l.orders.flatMap((o) => Array.isArray(o.take) ? o.take : []))].filter((id) => id !== ANY).slice(0, 3);
  return pickButton({ dataset: { mono: `line:${l.id}`, part: `line-${l.id}` }, style: { "--c": colourOf(l) }, onclick: () => v.set({ view: "line", line: l.id, sub: "stops", adding: false }) },
    stack(row(chip(m, l), grow(h("b", {}, lineName(v.rules, m, l))), ...goods.map(itemPicture), h("small", {}, plural(n, "train")), lineState(m, l)), ribbon(v, l)));
}
