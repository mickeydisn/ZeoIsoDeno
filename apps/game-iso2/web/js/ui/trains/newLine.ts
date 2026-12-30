/// <reference lib="dom" />
/** A new line: its start, its end, then what its first train loads. */
import { stationRoute } from "../../../../../../libs/engine/game/mono/route.ts";
import type { MonoStation } from "../../../../../../libs/engine/game/mono/types.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { button, grow, note, plural, row, stack, title, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { depotFor, type Page, type Panel, stationAt, stopsList } from "./panel.ts";
import { places } from "./places.ts";
import { monoOf, nextId, part } from "./shared.ts";
import { goodName, goodsAt, stationPicture } from "./stationGoods.ts";
import { lacks, trainPrice, wagonPicker } from "./wagons.ts";

/** A station to pick in a list. */
export function pickStation(v: Panel, st: MonoStation, what: string, under: string, off: boolean, press: () => void): HTMLElement {
  return h("button", { type: "button", class: `ui-pick${off ? " dim" : ""}`, disabled: off, dataset: { mono: what, part: what }, onclick: press },
    row(stationPicture(v, st), grow(h("b", {}, st.name), h("small", {}, ` ${under}`))));
}

/** What a line from `from` starts with. */
export const firstGoods = (v: Panel, from: number): string[] => {
  const st = stationAt(monoOf(v.s), from);
  return st ? goodsAt(v, st).slice(0, 1) : [];
};

export function newLine(v: Panel): Page {
  const m = monoOf(v.s), ui = v.ui, list = stopsList(m);
  const from = stationAt(m, ui.from), to = from && stationAt(m, ui.to), step = !from ? 0 : !to ? 1 : 2;
  const steps = part("steps", row(...["Départ", "Arrivée", "Marchandise"].map((text, i) => h("span", { class: i === step ? "gold" : i < step ? "ok" : "dim" }, `${i < step ? "✓ " : `${i + 1}. `}${text}`))));
  const back = button({ text: "Retour", data: { mono: "back" }, press: () => v.set(to ? { to: null } : from ? { from: null } : { view: "depot", tab: "lines" }) });
  if (step < 2) {
    const pick = (st: MonoStation) => {
      const way = from ? stationRoute(m, from.id, st.id) : null;
      const off = from ? !way : !list.some((o) => o.id !== st.id && stationRoute(m, st.id, o.id));
      const under = off ? "Pas de voie jusqu'ici" : way ? `${plural(way.length - 1, "case")} de voie` : "Gare";
      return pickStation(v, st, `pick:${st.id}`, under, off, () => v.set(from ? { to: st.id, take: firstGoods(v, from.id) } : { from: st.id }));
    };
    return {
      body: [
        steps,
        from ? part("from", well(`Départ : ${from.name}`)) : null,
        title(from ? "Où va le train ?" : "D'où part le train ?"),
        part("hint", note("Clique une gare ici ou sur la carte.")),
        ...list.filter((st) => st.id !== from?.id).map(pick),
        list.length < 2 ? part("few", note("Il faut deux gares. Pose-les depuis l'onglet Trains d'un quartier.", "bad")) : null,
      ],
      foot: [back],
    };
  }
  const take = ui.take;
  const home = depotFor(m, [from!.id, to!.id], ui.depot), any = home ?? m.stations.find((x) => x.kind === "depot");
  const wagons = Math.min(ui.wagons, v.rules.settings.mono!.maxWagons);
  const why = !any ? "Pose d'abord un dépôt." : !(take === "all" || take.length) ? "Choisis une marchandise." : lacks(v, wagons);
  const launch = () => {
    const id = nextId(m), what = take === "all" ? "Marchandises" : goodName(v, take[0]);
    const made = v.send({ op: "newLine", name: `${what} vers ${to!.name}`.slice(0, 24), orders: [
      { station: from!.id, drop: false, take: take === "all" ? "all" : [...take], until: "full" },
      { station: to!.id, drop: true, take: "none", until: "done" },
    ] });
    if (!made) return;
    // a refused train keeps the line: the refusal is said in it
    v.set({ view: "line", line: id, sub: "trains", from: null, to: null, take: [] });
    v.send({ op: "train", depot: any!.id, wagons, line: id });
  };
  return {
    body: [
      steps,
      part("preview", well(row(stationPicture(v, from), h("b", {}, from!.name), grow("→"), h("b", {}, to!.name), stationPicture(v, to)))),
      title("Son premier train"),
      part("first", well(stack(wagonPicker(v, wagons, "wagons", (n) => v.set({ wagons: n })), price(v.rules, trainPrice(v, wagons), { s: v.s })))),
      title("Que charge-t-il au départ ?"),
      ...places(v, from!, take === "all" || take.length ? take : "none", wagons, "new", "new", "", (next) => v.set({ take: next === "none" ? [] : next })),
      why ? part("why", note(why, "bad")) : null,
      any && !home ? part("far", note("Aucun dépôt n'est relié à ces gares par la voie.", "bad")) : null,
    ],
    foot: [back, button({ text: "Lancer le trajet", kind: "go", wide: true, off: why, data: { mono: "launch" }, press: launch })],
  };
}
