/// <reference lib="dom" />
/** The trains of a quarter: its stations, the lines that stop there; the rest is set in the window "Trains". */
import { monoClosed, stationKindFor } from "../../../../../../libs/engine/game/mono/look.ts";
import { platformsOf } from "../../../../../../libs/engine/game/mono/way.ts";
import type { Mono, MonoLine, MonoStation, StationKind } from "../../../../../../libs/engine/game/mono/types.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { bill } from "../../../../../../libs/engine/game/mono/lay.ts";
import { icon } from "../icons.ts";
import { card, cards, prices } from "./cards.ts";
import { button, doing, dot, lookAt, type MonoHost, monoOf, nextId, rename, stopsOf } from "./monoShared.ts";
import type { TrainsAt } from "./monoWindow.ts";
import { note, title } from "./squares.ts";
import { newOrder } from "./trainOrdersTab.ts";
import type { Win } from "./win.ts";

/** What the tab asks of the window and the page. */
export interface TrainsHost extends MonoHost {
  /** The station in hand, the window shut. */
  arm(of: number, kind: StationKind, two: boolean): void;
  /** The window "Trains". */
  trains(at?: TrainsAt): void;
}

export const hasTrains = (s: GameState, rules: Rules, p: Placed): boolean => !monoClosed(s, rules) && !!stationKindFor(rules, p);

function stationCard(host: TrainsHost, st: MonoStation, two: boolean): HTMLElement {
  return h("div", { class: "i2-box i2-mono-row", dataset: { part: `station-${st.id}` } },
    icon("train"),
    rename(host, "station", st.id, st.name),
    button("Voir", `see-station:${st.id}`, () => lookAt(host, st)),
    h("small", {}, two ? "Deux quais" : "Un quai"),
    button("Retirer", `remove-station:${st.id}`, () => void host.send({ op: "removeStation", id: st.id })));
}

function buildCard(v: Win, host: TrainsHost, kind: StationKind, have: number): HTMLElement {
  const set = v.rules.settings.mono!, full = have >= set.perQuarter;
  return cards([true, false].map((two) => card({
    name: two ? "Gare à deux quais" : "Quai simple",
    picture: icon("train"),
    note: `${have} / ${set.perQuarter}`,
    reason: full ? "Ce quartier les a déjà toutes." : "",
    cost: prices(v.rules, two ? bill([set[kind], 2]) : set[kind], v.s, two ? "Coût, sans la voie ni les feux :" : "Coût :"),
    disabled: full,
    data: { mono: two ? "build-two" : "build" },
    press: () => host.arm(v.p.id, kind, two),
  })));
}

function lineBox(m: Mono, l: MonoLine): HTMLElement {
  const trains = m.trains.filter((t) => t.line === l.id);
  return h("div", { class: "i2-box i2-mono-sheet", dataset: { part: `line-${l.id}` } },
    h("div", { class: "i2-mono-row" }, dot(l), h("b", {}, l.name), h("small", {}, stopsOf(m, l))),
    ...(trains.length ? trains.map((t) => h("div", { class: "i2-line", dataset: { part: `train-${t.id}` } }, h("span", {}, t.name), h("small", {}, doing(m, t)))) : [note("Aucun train.")]));
}

export function trainsTab(v: Win, host: TrainsHost): HTMLElement[] {
  const kind = stationKindFor(v.rules, v.p)!, m = monoOf(v.s);
  const here = m.stations.filter((x) => x.of === v.p.id && x.with === undefined), mine = new Set(here.map((x) => x.id));
  const open = button("Ouvrir les trains", "open-trains", () => host.trains());
  if (!here.length) return [h("h3", {}, "Gares"), buildCard(v, host, kind, 0), note("Pose une gare pour que les trains s'arrêtent ici."), open];
  const lines = m.lines.filter((l) => l.orders.some((o) => mine.has(o.station)));
  return [
    title("Gares", h("small", {}, `${here.length} / ${v.rules.settings.mono!.perQuarter}`)),
    ...here.map((st) => stationCard(host, st, platformsOf(m, st.id).length > 1)),
    note("Deux quais : les trains arrivent par une voie et repartent par l'autre. Relie les deux bouts au réseau."),
    buildCard(v, host, kind, here.length),
    h("h3", {}, "Lignes qui passent ici"),
    ...(lines.length ? lines.map((l) => lineBox(m, l)) : [note("Aucune ligne ne s'arrête ici.")]),
    h("div", { class: "i2-mono-row" }, open, button("Nouvelle ligne depuis cette gare", "new-line-here", () => {
      const id = nextId(m);
      if (host.send({ op: "newLine", orders: [newOrder(here[0])] })) host.trains({ line: id });
    })),
  ];
}
