/// <reference lib="dom" />
/** One station: what it holds, the trains to come, the lines that stop there. */
import { orderOf } from "../../../../../../libs/engine/game/mono/run.ts";
import type { Mono, MonoStation, MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { platformsOf } from "../../../../../../libs/engine/game/mono/way.ts";
import { apart, button, grow, note, row, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { type Page, type Panel, stationAt } from "./panel.ts";
import { lineCard } from "./ribbon.ts";
import { act, colourOf, dot, isStuck, lookAt, monoOf, part } from "./shared.ts";
import { goodsAt, goodSquare, stationPicture } from "./stationGoods.ts";
import { drawnTrain } from "./wagons.ts";

/** The trains that will stop at the station, the nearest first. `seconds` null: no time can be said. */
function coming(v: Panel, m: Mono, st: MonoStation): { t: MonoTrain; said: string; seconds: number | null }[] {
  const here = new Set(platformsOf(m, st.id).map((p) => p.id));
  return m.trains.flatMap((t) => {
    const l = m.lines.find((x) => x.id === t.line);
    if (!l?.orders.some((o) => here.has(o.station)) || t.home) return [];
    const next = orderOf(m, t)?.station, bound = next !== undefined && here.has(next);
    if (bound && t.waiting) return [{ t, said: "à quai", seconds: 0 }];
    if (t.depot !== undefined) return [{ t, said: "au dépôt", seconds: null }];
    if (!bound) return [{ t, said: `d'abord ${stationAt(m, next)?.name ?? "ailleurs"}`, seconds: null }];
    const end = m.track[t.tiles.at(-1) ?? ""]?.station, speed = v.rules.settings.mono!.speed;
    const seconds = !t.held && !t.turn && !isStuck(t) && end !== undefined && here.has(end) && speed > 0 ? Math.max(1, Math.ceil((t.tiles.length - 1 - t.at) / speed)) : null;
    return [{ t, said: seconds === null ? "en route" : `dans environ ${seconds} s`, seconds }];
  }).sort((a, b) => (a.seconds ?? Infinity) - (b.seconds ?? Infinity) || a.t.id - b.t.id);
}

export function stationView(v: Panel, st: MonoStation): Page {
  const m = monoOf(v.s), here = new Set(platformsOf(m, st.id).map((p) => p.id));
  const goods = goodsAt(v, st), lines = m.lines.filter((l) => l.orders.some((o) => here.has(o.station)));
  const next = coming(v, m, st).map(({ t, said }) => {
    const l = m.lines.find((x) => x.id === t.line);
    return h("button", { type: "button", class: "ui-pick", dataset: { mono: `train:${t.id}`, part: `train-${t.id}` }, style: { "--c": colourOf(l) }, onclick: () => v.set({ view: "train", train: t.id }) },
      stack(row(dot(l), grow(h("b", {}, t.name)), h("span", { class: "dim" }, said)), drawnTrain(v, t, true)));
  });
  return {
    body: [
      part("top", apart(row(act("‹ Trajets", "back", () => v.set({ view: "depot", tab: "lines" })), stationPicture(v, st), h("b", {}, st.name)), act("Voir", `see:${st.id}`, () => lookAt(v, st)))),
      title(st.village === undefined ? "En réserve ici" : "Sur leur quai"),
      goods.length ? part("goods", squares(goods.map((id) => goodSquare(v, st, id, `held:${id}`)), { across: "line" })) : part("no-goods", note("Rien pour le moment.")),
      title("Prochains trains"), ...next, next.length ? null : part("no-train", note("Aucun train ne s'arrête ici.")),
      title("Trajets qui passent ici"), ...lines.map((l) => lineCard(v, l)), lines.length ? null : part("no-line", note("Aucun trajet.")),
    ],
    foot: [button({ text: "Nouveau trajet d'ici", icon: "plus", kind: "go", wide: true, data: { mono: "new-here" }, press: () => v.set({ view: "new", from: st.id, to: null, take: [] }) })],
  };
}
