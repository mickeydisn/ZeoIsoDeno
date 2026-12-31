/// <reference lib="dom" />
/** The first view, by tabs: the lines, the trains, the depots with their waiting trains and the building of a new one. */
import type { Mono, MonoStation, MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { apart, button, note, plural, row, say, stack, tabBar, title, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { depotFor, type Page, type Panel, stationAt, stopsList } from "./panel.ts";
import { lineCard } from "./ribbon.ts";
import { act, dot, lineName, lookAt, monoOf, part, rename } from "./shared.ts";
import { sell, trainList, wagonsOf } from "./trainViews.ts";
import { builder } from "./wagons.ts";

/** Waiting in a depot, free to be changed. */
const idle = (m: Mono, t: MonoTrain) => t.depot !== undefined && (!!t.home || !m.lines.some((l) => l.id === t.line));

function idleCard(v: Panel, m: Mono, t: MonoTrain): HTMLElement {
  return part(`train-${t.id}`, well(stack(
    apart(row(h("b", {}, t.name), h("small", {}, stationAt(m, t.depot)?.name ?? "")), sell(v, t)),
    wagonsOf(v, t),
    h("small", {}, m.lines.length ? "Mettre sur un trajet" : "Crée un trajet pour l'envoyer."),
    h("div", { class: "ui-row wrap" }, ...m.lines.map((l) => {
      const b = button({ text: lineName(v.rules, m, l), mini: true, data: { mono: `put:${t.id}:${l.id}`, part: `put-${l.id}` }, press: () => void v.send({ op: "assign", id: t.id, line: l.id }) });
      b.insertBefore(dot(l), b.firstChild);
      return b;
    })))));
}

function depotCard(v: Panel, m: Mono, d: MonoStation): HTMLElement {
  const parked = m.trains.filter((t) => t.depot === d.id).length;
  return say([rename(v, "station", d.id, d.name), h("small", {}, ` ${parked ? `${plural(parked, "train")} au dépôt` : "vide"}`)], "", {
    picture: icon("depot"), data: { part: `depot-${d.id}` },
    actions: [act("Voir", `see:${d.id}`, () => lookAt(v, d)), act("Retirer", `remove-station:${d.id}`, () => void v.send({ op: "removeStation", id: d.id }), parked > 0)],
  });
}

function depots(v: Panel, m: Mono): HTMLElement[] {
  const list = m.stations.filter((x) => x.kind === "depot"), free = m.trains.filter((t) => idle(m, t));
  const home = depotFor(m, stopsList(m).map((s) => s.id), v.ui.depot) ?? stationAt(m, v.ui.depot) ?? list[0];
  return [
    ...list.map((d) => depotCard(v, m, d)),
    title("Au dépôt, libres"), ...free.map((t) => idleCard(v, m, t)), ...(free.length ? [] : [part("no-free", note("Aucun train libre."))]),
    title("Construire un train"),
    builder(v, "Construire", "buy", home ? "" : "Pose d'abord un dépôt.", (wagons) => void v.send({ op: "train", depot: home!.id, wagons })),
  ];
}

export function depotView(v: Panel): Page {
  const m = monoOf(v.s), tab = v.ui.tab;
  const tabs = tabBar([{ id: "lines", label: "Trajets" }, { id: "trains", label: "Trains" }, { id: "depots", label: "Dépôts" }], tab, (id) => v.set({ tab: id }));
  if (tab === "trains") return { tabs, body: [trainList(v)] };
  if (tab === "depots") return { tabs, body: depots(v, m) };
  return {
    tabs,
    body: [...m.lines.map((l) => lineCard(v, l)), m.lines.length ? null : part("none", note("Aucun trajet. Crée le premier."))],
    foot: [button({ text: "Nouveau trajet", icon: "plus", kind: "go", wide: true, data: { mono: "new" }, press: () => v.set({ view: "new", from: null, to: null, take: [] }) })],
  };
}
