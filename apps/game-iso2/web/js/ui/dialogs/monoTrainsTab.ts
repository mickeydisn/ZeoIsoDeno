/// <reference lib="dom" />
/** Tab "Trains": every train on a row, those that are stuck first; under the chosen one, its sheet. */
import type { Mono, MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { button, isStuck, lineChips, lookTrain, monoOf, type MonoView, rename, trainRow } from "./monoShared.ts";
import { note, square, squares } from "./squares.ts";

const HINT = "Ajoute une voie d'évitement avec un feu à chaque bout, ou des voies à sens unique.";

/** The four steps to a first train, while there is none. */
function steps(m: Mono): HTMLElement[] {
  const list: [string, boolean][] = [
    ["Une gare dans un quartier (onglet Trains du quartier).", m.stations.some((x) => x.kind !== "depot")],
    ["Un dépôt.", m.stations.some((x) => x.kind === "depot")],
    ["La voie.", Object.values(m.track).some((t) => t.station === undefined)],
    ["Une ligne et un train.", m.lines.length > 0 && m.trains.length > 0],
  ];
  return list.map(([text, done], i) => h("p", { class: `i2-note i2-mono-step${done ? " on" : ""}`, dataset: { part: `step-${i}` } }, `${done ? "✓ " : ""}${i + 1}. ${text}`));
}

/** The wagons: changed in a depot only. */
function wagons(v: MonoView, t: MonoTrain): HTMLElement {
  if (t.depot === undefined) return note("Rappelle-le au dépôt pour changer ses wagons.");
  const set = (n: number) => void (v.host.send({ op: "wagons", id: t.id, wagons: n }) && v.redraw());
  return h("div", { class: "i2-step" }, h("span", {}, "Wagons"), button("−", `wagon-less`, () => set(t.wagons - 1), t.wagons <= 0), h("b", {}, String(t.wagons)),
    button("+", `wagon-more`, () => set(t.wagons + 1), t.wagons >= v.rules.settings.mono!.maxWagons));
}

function sheet(v: MonoView, m: Mono, t: MonoTrain): HTMLElement {
  const send = (op: Parameters<MonoView["host"]["send"]>[0]) => void (v.host.send(op) && v.redraw());
  return h("div", { class: "i2-box i2-mono-sel i2-mono-sheet", dataset: { part: `sheet-${t.id}` } },
    h("div", { class: "i2-mono-row" }, rename(v.host, "train", t.id, t.name), button("Voir", `see-train:${t.id}`, () => lookTrain(v.host, m, t))),
    note("Sa ligne"),
    lineChips(m, t.line, "assign", (line) => send({ op: "assign", id: t.id, line })),
    h("div", { class: "i2-mono-row" },
      button(t.home ? "Remettre en route" : "Rappeler au dépôt", "home", () => send({ op: "home", id: t.id, home: !t.home })),
      button(t.held ? "Repartir" : "Retenir", "hold", () => send({ op: "hold", id: t.id, held: !t.held }))),
    wagons(v, t),
    t.wagons ? squares(t.cargo.map((x) => square({ id: x.id, n: x.n, title: `${nameOf(v.rules, x.id)} : ${x.n}` })), t.wagons, "small") : note("Pas de wagon : il ne porte rien."),
    ...(isStuck(t) ? [note(HINT, "why")] : []),
    button("Vendre", "sell", () => {
      if (v.host.send({ op: "removeTrain", id: t.id })) v.ui.train = null, v.redraw();
    }));
}

export function monoTrainsTab(v: MonoView): HTMLElement[] {
  const m = monoOf(v.s), list = [...m.trains].sort((a, b) => Number(isStuck(b)) - Number(isStuck(a)) || a.id - b.id);
  const rows = list.flatMap((t) => {
    const on = t.id === v.ui.train;
    const row = trainRow(m, v.rules, t, `train:${t.id}`, () => (v.ui.train = on ? null : t.id, v.redraw()), on);
    return on ? [row, sheet(v, m, t)] : [row];
  });
  return rows.length ? rows : [...steps(m), note("Aucun train. Achète-en un dans l'onglet Dépôts.")];
}
