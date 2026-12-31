/// <reference lib="dom" />
/** The part "Train" of the window of an outpost: the steps left, and one button for the next one. */
import { monoClosed } from "../../../../../../libs/engine/game/mono/look.ts";
import type { OutpostView } from "@iso-engine/game/trade/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button, choices, note, say, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { monoOf } from "../trains/shared.ts";
import type { TrainsAt } from "../trains/trainsWindow.ts";
import { type DealHost, stocked } from "./dealCards.ts";

export interface TrainSteps extends DealHost {
  /** The station of the outpost in hand. */
  arm(village: string): void;
  trains(at?: TrainsAt): void;
  /** The station of a reserve picked for the line. */
  from: number | null;
  pick(id: number): void;
}

const step = (text: string, done: boolean, under = ""): HTMLElement =>
  say(text, under, { picture: icon(done ? "check" : "lock"), data: { part: `step:${text}` } });

export function outpostTrain(v: TrainSteps, o: OutpostView): HTMLElement[] {
  const { s, rules } = v;
  if (o.size < 2 || !rules.settings.mono || monoClosed(s, rules)) return [];
  if (o.by === "train") return [title("Train"), note("Le train remplace les marchands", "ok")];
  const towns = monoOf(s).stations.filter((x) => x.kind === "station" && x.village === undefined && x.with === undefined);
  const { station, line, trains } = o.rail, from = towns.find((x) => x.id === v.from) ?? towns[0];
  const go = (text: string, what: string, press: () => void) => button({ text, kind: "go", data: { do: what, focus: what }, press });
  const next = station === null
    ? [price(rules, rules.settings.mono.station, { have: stocked(v) }), go("Poser la gare", "station", () => v.arm(o.id))]
    : !from
    ? []
    : line === null
    ? [
      towns.length > 1 ? choices(towns.map((x) => ({ id: String(x.id), label: x.name })), String(from.id), (id) => v.pick(Number(id))) : null,
      go("Créer la ligne", "line", () => v.act({ type: "tradeLine", id: o.id, from: from.id })),
    ]
    : [go("Ouvrir les trains", "trains", () => v.trains({ line }))];
  return [
    title("Train"),
    step("Gare de l’avant-poste", station !== null),
    step("Gare d’une réserve", !!from, from ? "" : "Dans l’onglet Transport d’une réserve."),
    step("La ligne", line !== null),
    step("Un train", trains > 0),
    h("div", { class: "ui-row wrap" }, ...next),
  ];
}
