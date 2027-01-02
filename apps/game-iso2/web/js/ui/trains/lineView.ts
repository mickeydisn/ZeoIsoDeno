/// <reference lib="dom" />
/** One line: its name, where its goods are, its stops or its trains. */
import { type Mono, ANY, type MonoLine, type MonoOrder, type MonoStation } from "../../../../../../libs/engine/game/mono/types.ts";
import { takes } from "../../../../../../libs/engine/game/mono/slots.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { itemPicture } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, button, choices, cols, figure, grow, note, row, stack, title, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { depotFor, type Page, type Panel, stationAt, stopsList } from "./panel.ts";
import { pickStation } from "./newLine.ts";
import { lineState, ribbon } from "./ribbon.ts";
import { act, colourOf, lineName, lookAt, monoOf, part, rename } from "./shared.ts";
import { goodsAt, held, stationPicture } from "./stationGoods.ts";
import { places } from "./places.ts";
import { trainCard } from "./trainViews.ts";
import { builder } from "./wagons.ts";

const MOST = 12;

/** A new stop: a storage takes what the train brings, the others fill it. */
export const newOrder = (st: MonoStation): MonoOrder =>
  st.kind === "station" ? { station: st.id, drop: true, take: "none", until: "done" } : { station: st.id, drop: false, take: "all", until: "full" };

function stopCard(v: Panel, m: Mono, l: MonoLine, o: MonoOrder, i: number): HTMLElement | null {
  const st = stationAt(m, o.station);
  if (!st) return null;
  const n = l.orders.length, send = (list: MonoOrder[]) => void v.send({ op: "orders", id: l.id, orders: list });
  const set = (next: Partial<MonoOrder>) => send(l.orders.map((x, j) => (j === i ? { ...x, ...next } : x)));
  const move = (by: number) => {
    const list = [...l.orders];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    send(list);
  };
  const seconds = o.seconds ?? 10, wait = (s: number) => set({ seconds: Math.max(5, Math.min(120, s)) });
  const wagons = Math.max(...m.trains.filter((t) => t.line === l.id).map((t) => t.wagons), 0) || Math.max(1, v.ui.wagons);
  return part(`order-${i}`, well(stack(
    apart(row(stationPicture(v, st), h("b", {}, st.name), h("small", {}, n === 2 ? (i ? "Arrivée" : "Départ") : `Arrêt ${i + 1}`)), act("Voir", `see-stop:${i}`, () => lookAt(v, st))),
    ...places(v, st, o.take, wagons, `${l.id}-${i}`, String(i), "Le train charge :", (take) => set({ take })),
    choices([{ id: `drop-on:${i}`, label: "Il dépose sa cargaison" }, { id: `drop-off:${i}`, label: "Il garde tout" }], o.drop ? `drop-on:${i}` : `drop-off:${i}`, (id) => set({ drop: id.startsWith("drop-on") }), "mono"),
    h("small", {}, "Il repart :"),
    choices([{ id: `until-done:${i}`, label: "Sans attendre" }, { id: `until-full:${i}`, label: "Quand il est plein" }, { id: `until-time:${i}`, label: `Après ${seconds} s` }],
      `until-${o.until}:${i}`, (id) => id.startsWith("until-time") ? set({ until: "time", seconds }) : set({ until: id.startsWith("until-done") ? "done" : "full" }), "mono"),
    o.until === "time" ? part("wait", row(h("small", {}, "Attente"), act("−", `less:${i}`, () => wait(seconds - 5), seconds <= 5), h("b", {}, `${seconds} s`), act("+", `more:${i}`, () => wait(seconds + 5), seconds >= 120))) : null,
    row(grow(), act("▲", `up:${i}`, () => move(-1), i === 0), act("▼", `down:${i}`, () => move(1), i === n - 1), act("Retirer l'arrêt", `drop-stop:${i}`, () => send(l.orders.filter((_, j) => j !== i)))))));
}

/** For each good of the line: at its start, in its trains, at its end. */
function stock(v: Panel, l: MonoLine): HTMLElement[] {
  const m = monoOf(v.s), trains = m.trains.filter((t) => t.line === l.id), n = l.orders.length;
  const goods = new Set<string>();
  for (const o of l.orders) {
    const st = stationAt(m, o.station);
    if (st) for (const id of o.take === "all" ? goodsAt(v, st) : Array.isArray(o.take) ? o.take : []) if (id !== ANY) goods.add(id);
  }
  for (const t of trains) for (const c of t.cargo) goods.add(c.id);
  if (!goods.size || !n) return [part("no-goods", note("Ce trajet ne transporte rien : choisis une marchandise à un arrêt."))];
  const room = trains.reduce((sum, t) => sum + t.wagons, 0) * v.rules.settings.mono!.wagonCap;
  return [...goods].map((id) => {
    const start = Math.max(0, l.orders.findIndex((o) => takes(o.take, id)));
    const after = Array.from({ length: n - 1 }, (_, i) => (start + 1 + i) % n);
    const end = after.find((i) => l.orders[i].drop && !(Array.isArray(l.orders[i].take) && l.orders[i].take.includes(id))) ?? after[0] ?? start;
    const a = stationAt(m, l.orders[start].station), b = stationAt(m, l.orders[end].station);
    const on = trains.reduce((sum, t) => sum + t.cargo.reduce((x, c) => x + (c.id === id ? c.n : 0), 0), 0);
    return h("div", { class: "ui-row", dataset: { part: `stock-${id}` }, attrs: { role: "group", "aria-label": nameOf(v.rules, id) } }, itemPicture(id), grow(cols(3,
      figure(a?.name ?? "?", String(a ? held(v, a, id) : 0)),
      figure(trains.length > 1 ? `Dans ${trains.length} trains` : "Dans le train", String(on), room ? `place : ${room}` : ""),
      figure(b?.name ?? "?", String(b ? held(v, b, id) : 0)))));
  });
}

export function lineView(v: Panel, l: MonoLine): Page {
  const m = monoOf(v.s), ui = v.ui, trains = m.trains.filter((t) => t.line === l.id);
  const home = depotFor(m, l.orders.map((o) => o.station), ui.depot), any = home ?? m.stations.find((x) => x.kind === "depot");
  const stops = () => [
    ...l.orders.map((o, i) => stopCard(v, m, l, o, i)),
    l.orders.length < 2 ? part("two", note("Il faut deux arrêts pour que les trains roulent.", "bad")) : null,
    button({ text: "+ Ajouter un arrêt", wide: true, on: ui.adding, off: l.orders.length >= MOST && "c'est le plus d'arrêts", data: { mono: "add-stop" }, press: () => v.set({ adding: !ui.adding }) }),
    ...(ui.adding ? stopsList(m).map((st) => pickStation(v, st, `stop:${st.id}`, "Gare", false, () => {
      v.set({ adding: false });
      v.send({ op: "orders", id: l.id, orders: [...l.orders, newOrder(st)] });
    })) : []),
    act("Supprimer le trajet", "remove-line", () => {
      if (v.send({ op: "removeLine", id: l.id })) v.set({ view: "depot", tab: "lines", line: null });
    }),
  ];
  const its = () => [
    ...trains.map((t) => trainCard(v, m, t)),
    trains.length ? null : part("none", note("Aucun train sur ce trajet.")),
    title("Ajouter un train"),
    builder(v, "Construire et lancer", "add-train", any ? "" : "Pose d'abord un dépôt.", (wagons) => void v.send({ op: "train", depot: any!.id, wagons, line: l.id })),
    any && !home ? part("far", note("Aucun dépôt n'est relié à ce trajet par la voie.", "bad")) : null,
  ];
  return {
    body: [
      part("top", row(act("‹ Trajets", "back", () => v.set({ view: "depot", tab: "lines" })), rename(v, "line", l.id, lineName(v.rules, m, l)), lineState(m, l))),
      part("rib", h("div", { class: "ui-well", style: { "--c": colourOf(l) } }, ribbon(v, l))),
      title("Où est la marchandise"), ...stock(v, l),
      choices([{ id: "stops", label: "Arrêts" }, { id: "its", label: `Trains (${trains.length})` }], ui.sub === "stops" ? "stops" : "its", (id) => v.set({ sub: id === "stops" ? "stops" : "trains" }), "tab"),
      ...(ui.sub === "stops" ? stops() : its()),
    ],
  };
}
