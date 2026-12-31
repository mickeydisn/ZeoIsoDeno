/// <reference lib="dom" />
/** The trains of a quarter: its stations are built, named and removed here; the rest is set in the panel of the trains. */
import { monoClosed, stationKindFor } from "../../../../../../libs/engine/game/mono/look.ts";
import { platformsOf } from "../../../../../../libs/engine/game/mono/way.ts";
import type { MonoStation, StationKind } from "../../../../../../libs/engine/game/mono/types.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { bill } from "../../../../../../libs/engine/game/mono/lay.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button, note, say, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile, tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import { lookAt, type MonoHost, monoOf, rename } from "../trains/shared.ts";
import type { TrainsAt } from "../trains/trainsWindow.ts";
import type { Win } from "../parts/win.ts";

/** What the tab asks of the window and the page. */
export interface TrainsHost extends MonoHost {
  /** The station in hand, the window shut. */
  arm(of: number, kind: StationKind, two: boolean): void;
  /** The window "Trains". */
  trains(at?: TrainsAt): void;
}

export const hasTrains = (s: GameState, rules: Rules, p: Placed): boolean => !monoClosed(s, rules) && !!stationKindFor(rules, p);

const act = (label: string, what: string, press: () => void) => button({ text: label, mini: true, data: { mono: what }, press });

function stationCard(host: TrainsHost, st: MonoStation, two: boolean): HTMLElement {
  return say([rename(host, "station", st.id, st.name), h("small", {}, two ? "Deux quais" : "Un quai")], "", {
    picture: icon("train"), data: { part: `station-${st.id}` },
    actions: [act("Voir", `see-station:${st.id}`, () => lookAt(host, st)), act("Retirer", `remove-station:${st.id}`, () => void host.send({ op: "removeStation", id: st.id }))],
  });
}

function buildCard(v: Win, host: TrainsHost, kind: StationKind, have: number): HTMLElement {
  const set = v.rules.settings.mono!, full = have >= set.perQuarter;
  return tiles([true, false].map((two) => tile({
    name: two ? "Gare à deux quais" : "Quai simple",
    picture: icon("train"),
    note: `${have} / ${set.perQuarter}, sans la voie ni les feux`,
    why: full ? "Ce quartier les a déjà toutes." : "",
    cost: price(v.rules, two ? bill([set[kind], 2]) : set[kind], { s: v.s }),
    disabled: full,
    data: { mono: two ? "build-two" : "build" },
    press: () => host.arm(v.p.id, kind, two),
  })));
}

export function trainsTab(v: Win, host: TrainsHost): HTMLElement[] {
  const kind = stationKindFor(v.rules, v.p)!, m = monoOf(v.s);
  const here = m.stations.filter((x) => x.of === v.p.id && x.with === undefined);
  const open = act("Voir les trajets", "open-trains", () => host.trains(here.length ? { station: here[0].id } : undefined));
  if (!here.length) return [title("Gares"), buildCard(v, host, kind, 0), note("Pose une gare pour que les trains s'arrêtent ici."), open];
  return [
    title("Gares", h("small", {}, `${here.length} / ${v.rules.settings.mono!.perQuarter}`)),
    ...here.map((st) => stationCard(host, st, platformsOf(m, st.id).length > 1)),
    note("Deux quais : les trains arrivent par une voie et repartent par l'autre. Relie les deux bouts au réseau."),
    buildCard(v, host, kind, here.length),
    note("Les trajets et les trains se règlent dans le panneau Trains."),
    open,
  ];
}
