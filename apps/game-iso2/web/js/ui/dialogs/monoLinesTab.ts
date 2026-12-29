/// <reference lib="dom" />
/** Tab "Lignes": the lines; under the chosen one, its name, its stops and its trains. */
import type { Mono, MonoLine } from "../../../../../../libs/engine/game/mono/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { button, dot, monoOf, type MonoView, nextId, rename, stopsOf, trainRow } from "./monoShared.ts";
import { note } from "./squares.ts";
import { stopEditor } from "./trainOrdersTab.ts";

function sheet(v: MonoView, m: Mono, l: MonoLine): HTMLElement {
  const trains = m.trains.filter((t) => t.line === l.id);
  return h("div", { class: "i2-box i2-mono-sheet", dataset: { part: `line-sheet-${l.id}` } },
    h("div", { class: "i2-mono-row" }, dot(l), rename(v.host, "line", l.id, l.name)),
    ...stopEditor(v, l),
    h("h3", {}, "Ses trains"),
    ...(trains.length ? trains.map((t) => trainRow(m, v.rules, t, `goto:${t.id}`, () => (v.ui.train = t.id, v.ui.tab = "trains", v.redraw()))) : [note("Aucun train. Choisis cette ligne dans la fiche d'un train.")]),
    button("Supprimer la ligne", "remove-line", () => {
      if (v.host.send({ op: "removeLine", id: l.id })) v.ui.line = null, v.redraw();
    }));
}

export function monoLinesTab(v: MonoView): HTMLElement[] {
  const m = monoOf(v.s);
  return [
    ...m.lines.flatMap((l) => {
      const on = l.id === v.ui.line, n = m.trains.filter((t) => t.line === l.id).length;
      const row = h("button", { type: "button", class: `i2-mono-item${on ? " on" : ""}`, dataset: { mono: `line:${l.id}`, part: `line-${l.id}` }, onclick: () => (v.ui.line = on ? null : l.id, v.ui.adding = false, v.redraw()) },
        dot(l), h("b", {}, l.name), h("span", { class: "state" }, stopsOf(m, l)), h("small", {}, `${n} ${n > 1 ? "trains" : "train"}`));
      return on ? [row, sheet(v, m, l)] : [row];
    }),
    ...(m.lines.length ? [] : [note("Aucune ligne.")]),
    button("Nouvelle ligne", "new-line", () => {
      const id = nextId(m);
      if (v.host.send({ op: "newLine" })) v.ui.line = id, v.ui.adding = false, v.redraw();
    }),
  ];
}
