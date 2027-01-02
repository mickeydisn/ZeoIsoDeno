/// <reference lib="dom" />
/** What the window of the trains and the trains of a quarter share: the state read, the words, a few small pieces. */
import { lineOfTrain, orderOf } from "../../../../../../libs/engine/game/mono/run.ts";
import { ANY, type Mono, type MonoLine, type MonoOp, type MonoStation, type MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { button, textField } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { StationPlace } from "../../play/things/stationPlace.ts";
import { LINE_CSS, NO_LINE_CSS } from "./lineColours.ts";

/** What a window of the trains asks of the page. */
export interface MonoHost {
  /** Does the action; false: it was refused (and said). */
  send(op: MonoOp): boolean;
  look(x: number, y: number): void;
}

/** The one way an action of the trains leaves: the refusal in words, or "". */
export function monoSend(station: StationPlace | null, on: HudHandlers, op: MonoOp): string {
  const a: Action = { type: "mono", ...op };
  return station?.send ? station.send(a) : (on.act(a), "");
}

export const monoOf = (s: GameState): Mono => (s as { mono?: Mono }).mono ?? { track: {}, signals: {}, stations: [], trains: [], lines: [] };

/** The number the rules give the next station, line or train (actions.ts). */
export const nextId = (m: Mono): number => 1 + Math.max(0, ...m.stations.map((x) => x.id), ...m.trains.map((x) => x.id), ...m.lines.map((x) => x.id));

/** What makes a window drawn again: not each step of the trains. */
export const monoStamp = (s: GameState): unknown => {
  const m = (s as { mono?: Mono }).mono;
  return m && [m.stations, m.lines, Object.keys(m.track).length, m.trains.map((t) => [t.id, t.name, t.wagons, t.line, t.home, t.depot, t.order, t.why, t.by, t.waiting, t.held, t.cargo])];
};

/** Held where it is: it needs the player. */
export const isStuck = (t: MonoTrain): boolean => t.why === "stuck" || t.why === "no_way";

/** What a train does now, in words, with the places. */
export function doing(m: Mono, t: MonoTrain): string {
  const name = (id?: number) => m.stations.find((x) => x.id === id)?.name, to = name(orderOf(m, t)?.station);
  const by = m.trains.find((x) => x.id === t.by)?.name;
  if (t.held) return "Retenu";
  if (t.why === "no_way") return `Pas de chemin vers ${to ?? "un dépôt"}`;
  if (t.why === "stuck") return by ? `Bloqué par ${by}` : "Bloqué";
  if (t.why === "signal") return by ? `Au feu, attend ${by}` : "Au feu";
  if (t.depot !== undefined) return t.why === "no_orders" ? "Au dépôt, trajet sans arrêt" : !t.home && !lineOfTrain(m, t) ? "Au dépôt, sans trajet" : "Au dépôt";
  if (t.waiting) {
    const more = t.why === "no_goods" ? ", rien à charger" : t.why === "stores_full" ? ", réserve pleine" : t.why === "no_orders" ? ", un seul arrêt" : "";
    return `À quai à ${to ?? "la gare"}${more}`;
  }
  if (t.turn) return "Va faire demi-tour au dépôt";
  if (t.home) return "Rentre au dépôt";
  if (!lineOfTrain(m, t)) return "Sans trajet";
  return to ? `En route vers ${to}` : "Trajet sans arrêt";
}

/** The middle of a station's line. */
export function lookAt(host: { look(x: number, y: number): void }, st: MonoStation): void {
  host.look(st.x + (st.turn === 0 ? 1 : st.turn === 2 ? -1 : 0), st.y + (st.turn === 1 ? 1 : st.turn === 3 ? -1 : 0));
}

export function lookTrain(host: { look(x: number, y: number): void }, m: Mono, t: MonoTrain): void {
  const depot = m.stations.find((x) => x.id === t.depot);
  if (depot) return lookAt(host, depot);
  const head = t.tiles[Math.max(0, Math.min(t.tiles.length - 1, Math.ceil(t.at - 0.5)))];
  if (!head) return;
  const [x, y] = head.split(",").map(Number);
  host.look(x, y);
}

/** A name nobody typed: given by the rules or the mayor. */
const AUTO = /^Ligne \d+$|^(navette|train|comptoir)\b.*\d+-\d+/;

/** A line's name as shown: what it carries and where it stops, unless somebody named it. The stored name stays. */
export function lineName(rules: Rules, m: Mono, l: MonoLine): string {
  if (!AUTO.test(l.name)) return l.name;
  const stops = [...new Set(l.orders.flatMap((o) => m.stations.find((x) => x.id === o.station)?.name ?? []))];
  if (!stops.length) return l.name;
  const made = /^train (\S+) \d/.exec(l.name)?.[1];
  const goods = [...new Set([...(made ? [made] : []), ...l.orders.flatMap((o) => Array.isArray(o.take) ? o.take : [])])].filter((id) => id !== ANY);
  const what = goods.slice(0, 2).map((id) => nameOf(rules, id)).join(", ") + (goods.length > 2 ? "…" : "");
  const where = stops.slice(0, 3).join(", ") + (stops.length > 3 ? "…" : "");
  return what ? `${what} : ${where}` : where;
}

/** A small button named `data-mono`. */
export const act = (text: string, what: string, press: () => void, off = false): HTMLButtonElement =>
  button({ text, mini: true, off: off && "impossible", data: { mono: what, part: what }, press });

/** Named so that a drawing keeps the element. */
export const part = <T extends HTMLElement>(name: string, e: T): T => (e.dataset.part = name, e);

export function rename(host: { send(op: MonoOp): boolean }, what: "station" | "train" | "line", id: number, name: string): HTMLElement {
  // `value` as an attribute: a drawing does not take back what is being typed
  return textField({
    type: "text",
    class: "ui-grow",
    dataset: { part: `name-${what}-${id}` },
    attrs: { value: name, maxlength: "24", "aria-label": what === "train" ? "Nom du train" : what === "line" ? "Nom du trajet" : "Nom de la gare" },
    onchange: (e: Event) => void host.send({ op: "rename", what, id, name: (e.target as HTMLInputElement).value }),
  });
}

export const colourOf = (line?: MonoLine): string => line ? LINE_CSS[line.colour] : NO_LINE_CSS;

export const dot = (line?: MonoLine): HTMLElement => h("i", { class: "ui-dot", style: { "--c": colourOf(line) } });
