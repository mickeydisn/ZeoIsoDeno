/// <reference lib="dom" />
/** The trains: the table of them all, the card of one on its line, the view of one. */
import type { Mono, MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { apart, bareButton, choices, grow, note, plural, row, stack, table, title, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { trainLabel } from "./lineColours.ts";
import type { Page, Panel } from "./panel.ts";
import { lineCard, trainState } from "./ribbon.ts";
import { act, colourOf, dot, isStuck, lineName, lookTrain, monoOf, part, rename } from "./shared.ts";
import { drawnTrain, wagonPicker } from "./wagons.ts";

export const HINT = "Ajoute une voie d'évitement avec un feu à chaque bout, ou des voies à sens unique.";

/** Holds a train, lets it go; calls it home, sends it out. */
const orders = (v: Panel, t: MonoTrain): HTMLElement[] => [
  act(t.held ? "Repartir" : "Retenir", `hold:${t.id}`, () => void v.send({ op: "hold", id: t.id, held: !t.held })),
  act(t.home ? "Remettre en route" : "Rentrer au dépôt", `home:${t.id}`, () => void v.send({ op: "home", id: t.id, home: !t.home })),
];

export const sell = (v: Panel, t: MonoTrain): HTMLElement => act("Vendre", `sell:${t.id}`, () => {
  if (v.send({ op: "removeTrain", id: t.id }) && v.ui.view === "train") v.set({ view: "depot", tab: "trains" });
});

/** In a depot its wagons are changed; on the way they are only seen. */
export const wagonsOf = (v: Panel, t: MonoTrain): HTMLElement => t.depot === undefined
  ? drawnTrain(v, t)
  : wagonPicker(v, t.wagons, `set-wagons:${t.id}`, (n) => void v.send({ op: "wagons", id: t.id, wagons: n }));

export function trainCard(v: Panel, m: Mono, t: MonoTrain): HTMLElement {
  return part(`train-${t.id}`, well(stack(
    apart(row(dot(m.lines.find((l) => l.id === t.line)), h("b", {}, t.name)), trainState(m, t)),
    drawnTrain(v, t),
    row(grow(), act("Ouvrir", `train:${t.id}`, () => v.set({ view: "train", train: t.id })), ...orders(v, t)),
    isStuck(t) ? note(HINT, "bad") : null)));
}

/** Every train, those that need the player first. */
export function trainList(v: Panel): HTMLElement {
  const m = monoOf(v.s), list = [...m.trains].sort((a, b) => Number(isStuck(b)) - Number(isStuck(a)) || a.id - b.id);
  if (!list.length) return part("no-train", note("Aucun train. Construis-en un à un dépôt."));
  return part("trains", table("auto minmax(0, 1fr) auto", null, ...list.map((t) => {
    const l = m.lines.find((x) => x.id === t.line);
    // line name above its state, both readable in one column
    return bareButton({ title: t.name, dataset: { mono: `train:${t.id}`, part: `train-${t.id}` }, style: { "--c": colourOf(l) }, onclick: () => v.set({ view: "train", train: t.id }) },
      h("b", { class: "tr-chip" }, trainLabel(t)), h("span", { class: "tr-info" }, h("span", {}, l ? lineName(v.rules, m, l) : "Sans trajet"), trainState(m, t)), drawnTrain(v, t, true));
  })));
}

export function trainView(v: Panel, t: MonoTrain): Page {
  const m = monoOf(v.s), l = m.lines.find((x) => x.id === t.line);
  const assign = (id: string) => void v.send({ op: "assign", id: t.id, line: id === "assign:none" ? null : Number(id.split(":")[1]) });
  return {
    body: [
      part("top", row(act("‹ Trains", "back", () => v.set({ view: "depot", tab: "trains" })), rename(v, "train", t.id, t.name), act("Voir", `see-train:${t.id}`, () => lookTrain(v, m, t)))),
      part("now", well(stack(
        apart(trainState(m, t), h("small", {}, plural(t.wagons, "wagon") + (t.wagons ? `, ${t.wagons * v.rules.settings.mono!.wagonCap} pièces` : ""))),
        wagonsOf(v, t)))),
      isStuck(t) ? part("hint", note(HINT, "bad")) : null,
      t.depot === undefined ? part("wagons", note("Pour changer ses wagons, fais-le rentrer au dépôt.")) : null,
      title("Son trajet"),
      l ? lineCard(v, l) : part("no-line", note("Sans trajet.")),
      t.depot !== undefined && m.lines.length
        ? choices([...m.lines.map((x) => ({ id: `assign:${x.id}`, label: lineName(v.rules, m, x) })), { id: "assign:none", label: "Aucun" }], l ? `assign:${l.id}` : "assign:none", assign, "mono")
        : null,
    ],
    foot: [...orders(v, t), sell(v, t)],
  };
}
