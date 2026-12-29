/// <reference lib="dom" />
/** What the window "Trains" and the trains of a quarter share: the state read, the words, a few small pieces. */
import { lineOfTrain, orderOf } from "../../../../../../libs/engine/game/mono/run.ts";
import type { Mono, MonoLine, MonoOp, MonoStation, MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import type { StationPlace } from "../../play/stationPlace.ts";
import { LINE_CSS, NO_LINE_CSS } from "./monoPlan.ts";
import type { Ui } from "./win.ts";

/** What a window of the trains asks of the page. */
export interface MonoHost {
  /** Does the action; false: it was refused (and said). */
  send(op: MonoOp): boolean;
  look(x: number, y: number): void;
}

/** What the stop editor and the tabs of the window read. */
export interface MonoView {
  s: GameState;
  rules: Rules;
  ui: Ui & { line: number | null; depot: number | null; to: number | null };
  host: MonoHost;
  redraw(): void;
}

/** The one way an action of the monorail leaves: the refusal in words, or "". */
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
  if (t.depot !== undefined) return t.why === "no_orders" ? "Au dépôt, ligne sans arrêt" : !t.home && !lineOfTrain(m, t) ? "Au dépôt, sans ligne" : "Au dépôt";
  if (t.waiting) {
    const more = t.why === "no_goods" ? ", rien à charger" : t.why === "stores_full" ? ", réserve pleine" : t.why === "no_orders" ? ", un seul arrêt" : "";
    return `À quai à ${to ?? "la gare"}${more}`;
  }
  if (t.turn) return "Va faire demi-tour au dépôt";
  if (t.home) return "Rentre au dépôt";
  if (!lineOfTrain(m, t)) return "Sans ligne";
  return to ? `En route vers ${to}` : "Ligne sans arrêt";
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

export const button = (label: string, what: string, press: () => void, off = false, more = ""): HTMLElement =>
  h("button", { type: "button", class: `i2-mono-btn ${more}`.trim(), disabled: off, dataset: { mono: what }, onclick: press }, label);

export function rename(host: { send(op: MonoOp): boolean }, what: "station" | "train" | "line", id: number, name: string): HTMLElement {
  // `value` as an attribute: a drawing does not take back what is being typed
  return h("input", {
    type: "text",
    class: "i2-mono-name",
    attrs: { value: name, maxlength: "24", "aria-label": what === "train" ? "Nom du train" : what === "line" ? "Nom de la ligne" : "Nom de la gare" },
    onchange: (e: Event) => void host.send({ op: "rename", what, id, name: (e.target as HTMLInputElement).value }),
  });
}

export const dot = (line?: MonoLine): HTMLElement => h("i", { class: "i2-mono-dot", style: { "--line": line ? LINE_CSS[line.colour] : NO_LINE_CSS } });

/** "La Mine → Le Bourg". */
export const stopsOf = (m: Mono, l: MonoLine): string => l.orders.map((o) => m.stations.find((x) => x.id === o.station)?.name).filter(Boolean).join(" → ") || "Aucun arrêt";

export function load(rules: Rules, t: MonoTrain): HTMLElement | null {
  if (!t.cargo.length) return null;
  return h("span", { class: "i2-prices" }, ...t.cargo.map((c) => h("span", { title: `${nameOf(rules, c.id)} : ${c.n}` }, h("i", { style: { "background-image": `url(${iconUrl(c.id)})` } }), String(c.n))));
}

/** One train on one line of a list. */
export function trainRow(m: Mono, rules: Rules, t: MonoTrain, what: string, press: () => void, on = false): HTMLElement {
  return h("button", { type: "button", class: `i2-mono-item${on ? " on" : ""}${isStuck(t) ? " stuck" : ""}`, dataset: { mono: what, part: what }, onclick: press },
    dot(m.lines.find((l) => l.id === t.line)), h("b", {}, t.name), h("span", { class: "state" }, doing(m, t)), load(rules, t));
}

/** The lines to put a train on, or none. */
export function lineChips(m: Mono, now: number | null | undefined, what: string, pick: (id: number | null) => void): HTMLElement {
  const chip = (label: string, id: number | null, line?: MonoLine) =>
    h("button", { type: "button", class: `i2-mono-chip${(now ?? null) === id ? " on" : ""}`, dataset: { mono: `${what}:${id ?? "none"}` }, onclick: () => pick(id) }, line ? dot(line) : null, label);
  return h("div", { class: "i2-mono-row", attrs: { role: "group", "aria-label": "Ligne" } }, ...m.lines.map((l) => chip(l.name, l.id, l)), chip("Aucune", null));
}
