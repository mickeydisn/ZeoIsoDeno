/** The goods: the list with a small curve each, and the two large curves of the one chosen. */
import { itemsOf, seriesOf } from "../../../libs/engine/game/history/read.ts";
import { h } from "../../../libs/web/dom.ts";
import { legend, lineChart, SERIES, type Series, sparkline } from "../../../libs/web/chart/chart.ts";
import { itemPicture } from "../../../libs/web/gameUi/kit/goods.ts";
import { choice, type Ctx } from "./histoire.ts";

export interface Good {
  id: string;
  made: number;
  used: number;
  stock: number;
  moving: number;
  rise: number;
  emptied: number;
  stocks: number[];
}

export function goodsOf(c: Ctx): Good[] {
  return itemsOf(c.h).map((id) => {
    const list = seriesOf(c.h, id), last = list.at(-1)!;
    const at = list.findLastIndex((p, i) => i > 0 && !p.stock && list[i - 1].stock > 0);
    return {
      id, stock: last.stock, moving: last.moving,
      made: list.reduce((n, p) => n + p.made, 0),
      used: list.reduce((n, p) => n + p.used, 0),
      rise: last.stock - list[Math.floor(list.length / 2)].stock,
      emptied: at < 0 || last.stock ? 0 : list[at].t,
      stocks: list.map((p) => p.stock),
    };
  });
}

const SORTS: Record<string, [string, (a: Good, b: Good) => number]> = {
  made: ["Les plus produites", (a, b) => b.made - a.made],
  rise: ["Stock qui monte", (a, b) => b.rise - a.rise],
  emptied: ["Vidées récemment", (a, b) => b.emptied - a.emptied],
  name: ["Nom", () => 0],
};

/** Pieces a minute over the real span of each sample. */
export function rateSeries(c: Ctx, id: string): { xs: number[]; made: Series; used: Series; stock: Series; moving: Series } {
  const list = seriesOf(c.h, id), per = (n: number, dt: number) => dt ? n * 60 / dt : 0;
  return {
    xs: list.map((p) => p.t),
    made: { name: "produit par minute", color: SERIES[0], values: list.map((p) => per(p.made, p.dt)) },
    used: { name: "utilisé par minute", color: SERIES[1], values: list.map((p) => per(p.used, p.dt)) },
    stock: { name: "en réserve", color: SERIES[2], values: list.map((p) => p.stock) },
    moving: { name: "en route", color: SERIES[1], values: list.map((p) => p.moving) },
  };
}

export function large(c: Ctx, id: string, pick?: number): Node[] {
  const s = rateSeries(c, id), base = { xs: s.xs, domain: c.domain, xLabel: c.at, marks: c.marks, group: c.group, pick };
  return [
    h("h3", { class: "good-title" }, itemPicture(id), c.name(id)),
    legend([s.made, s.used]), lineChart({ ...base, series: [s.made, s.used], step: true }),
    legend([s.stock, s.moving]), lineChart({ ...base, series: [s.stock, s.moving], height: 150 }),
  ];
}

export function goodsPart(c: Ctx): HTMLElement {
  const goods = goodsOf(c), list = h("div", { class: "goods-list" }), chart = h("div", { class: "goods-chart" });
  if (!goods.some((g) => g.id === choice.item)) choice.item = [...goods].sort(SORTS.made[1])[0]?.id ?? "";
  const pick = choice.deed >= 0 ? c.h.log[choice.deed]?.[0] : undefined;
  const draw = () => {
    const found = goods.filter((g) => c.name(g.id).toLowerCase().includes(choice.search.toLowerCase()))
      .sort((a, b) => SORTS[choice.sort][1](a, b) || c.name(a.id).localeCompare(c.name(b.id), "fr"));
    list.replaceChildren(...found.map((g) => {
      const b = h("button", { type: "button", class: `good${g.id === choice.item ? " on" : ""}` },
        itemPicture(g.id),
        h("span", null, h("b", null, c.name(g.id)), h("small", null, `produit ${g.made}, utilisé ${g.used}, réserve ${g.stock}, en route ${g.moving}${g.emptied ? `, vide depuis ${c.at(g.emptied)}` : ""}`)));
      b.append(sparkline(g.stocks, SERIES[2]));
      b.addEventListener("click", () => (choice.item = g.id, c.redraw()));
      return b;
    }));
  };
  draw();
  if (choice.item) chart.replaceChildren(...large(c, choice.item, pick));
  const search = h("input", { type: "search", placeholder: "Chercher une ressource", value: choice.search });
  search.addEventListener("input", () => (choice.search = search.value, draw()));
  const sort = h("select", null, ...Object.entries(SORTS).map(([id, [label]]) => h("option", { value: id }, label)));
  sort.value = choice.sort;
  sort.addEventListener("change", () => (choice.sort = sort.value, draw()));
  return h("div", { class: "goods" }, h("div", null, h("div", { class: "row" }, search, sort), h("p", { class: "quiet" }, "Petite courbe : la réserve."), list), chart);
}
