/// <reference lib="dom" />
/** Tab "Dépôts": each depot, the trains inside, set there, and a new train in the chosen one. */
import { bill } from "../../../../../../libs/engine/game/mono/lay.ts";
import type { Mono, MonoStation } from "../../../../../../libs/engine/game/mono/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { prices } from "./cards.ts";
import { button, lineChips, lookAt, monoOf, type MonoView, nextId, rename, trainRow } from "./monoShared.ts";
import { trainSheet } from "./monoTrainsTab.ts";
import { note } from "./squares.ts";
import { choices } from "./three.ts";

function newTrain(v: MonoView, m: Mono, depot: MonoStation): HTMLElement[] {
  const set = v.rules.settings.mono!, wagons = Math.min(v.ui.wagons, set.maxWagons), line = m.lines.find((l) => l.id === v.ui.to)?.id;
  return [
    h("h3", {}, "Nouveau train"),
    note("Combien de wagons ?"),
    choices("Wagons", Array.from({ length: set.maxWagons + 1 }, (_, n) => ({ label: String(n), on: n === wagons, data: { mono: `wagons:${n}` }, press: () => (v.ui.wagons = n, v.redraw()) }))),
    note("Sur quelle ligne ?"),
    lineChips(m, line, "to", (id) => (v.ui.to = id, v.redraw())),
    h("div", { class: "i2-mono-row" }, prices(v.rules, bill([set.train, 1], [set.wagon, wagons]), v.s, "Coût :")!,
      button("Mettre en service", "new-train", () => {
        const id = nextId(m);
        if (v.host.send({ op: "train", depot: depot.id, wagons, ...(line === undefined ? {} : { line }) })) v.ui.train = id, v.redraw();
      })),
  ];
}

export function monoDepotsTab(v: MonoView): HTMLElement[] {
  const m = monoOf(v.s), depots = m.stations.filter((x) => x.kind === "depot");
  if (!depots.length) return [note("Pose un dépôt depuis la barre Monorail, hors des quartiers.")];
  const chosen = depots.find((d) => d.id === v.ui.depot) ?? depots[0];
  return depots.map((d) => {
    const inside = m.trains.filter((t) => t.depot === d.id), on = d === chosen;
    return h("div", { class: `i2-box i2-mono-sheet${on ? " i2-mono-sel" : ""}`, dataset: { part: `depot-${d.id}` } },
      h("div", { class: "i2-mono-row" }, rename(v.host, "station", d.id, d.name), button("Voir", `see-station:${d.id}`, () => lookAt(v.host, d))),
      ...(inside.length ? inside.flatMap((t) => {
        const open = v.ui.train === t.id, row = trainRow(m, v.rules, t, `inside:${t.id}`, () => (v.ui.train = open ? null : t.id, v.redraw()), open);
        return open ? [row, trainSheet(v, m, t)] : [row];
      }) : [note("Aucun train à l'intérieur.")]),
      ...(on ? newTrain(v, m, d) : [button("Nouveau train ici", `depot:${d.id}`, () => (v.ui.depot = d.id, v.redraw()))]),
      button("Retirer le dépôt", `remove-station:${d.id}`, () => void (v.host.send({ op: "removeStation", id: d.id }) && v.redraw())));
  });
}
