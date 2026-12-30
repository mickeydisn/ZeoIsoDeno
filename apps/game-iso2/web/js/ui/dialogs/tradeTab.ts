/// <reference lib="dom" />
/**
 * The tab "Commerce" of a storage quarter that has its trading post (engine: tradeRoutes.ts): one card a village,
 * what it wants and gives, the merchants sent, the limit of each good.
 */
import { inReserve } from "@iso-engine/game/towns/cityNeeds.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { isPost, type RouteView, tradeViews } from "@iso-engine/game/trade/routes.ts";
import type { Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, button, cols, note } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { duration, traceControl, tradeWhy } from "../../../../../../libs/web/gameUi/build/tradeText.ts";
import type { GrowView } from "./growView.ts";
import { stepper } from "./stepper.ts";

export const TRADE_TAB = "commerce";

/** The trading post among the parts of a quarter, once built. */
export const postAmong = (rules: Rules, parts: Placed[]): Placed | undefined => parts.find((q) => q.built && isPost(rules, q));

export type AutoLimit = (anchor: HTMLElement, item: string, limit: number | null, set: (n: number | null) => void) => void;

/** A number with − and +. */
const counter = (key: string, name: string, n: number, least: number, most: number, set: (n: number) => void, by = 1): HTMLElement =>
  stepper({
    name, value: String(n), data: (way) => ({ trade: `${key}:${way === "less" ? "moins" : "plus"}` }),
    less: n > least ? () => set(Math.max(least, n - by)) : null, more: n < most ? () => set(Math.min(most, n + by)) : null,
  });

function limitSquare(rules: Rules, village: string, l: RouteView["limits"][number], press: (anchor: HTMLElement) => void): HTMLElement {
  // `data` makes it a button; the element kept by the next drawing takes this handler: it is read from the click
  return square({ id: l.item, title: `Limite de ${nameOf(rules, l.item).toLowerCase()}`, data: { trade: `${village}:l:${l.item}` }, press: (e) => press(e.currentTarget as HTMLElement) });
}

function card(v: GrowView, post: Placed, r: RouteView, limitOf: AutoLimit): HTMLElement {
  const { s, rules } = v, key = r.village, route = post.trade?.find((x) => x.village === r.village);
  const send = (set: { workers?: number; limits?: Record<string, number | null>; keep?: number }) => {
    v.on.act({ type: "tradeRoute", id: post.id, village: r.village, workers: r.workers, ...set });
    v.redraw();
  };
  const goods = (list: Stack[]) => squares(list.map((g) => square({ id: g.id, title: nameOf(rules, g.id), n: g.n })), { across: "line" });
  const away = (route?.trips ?? []).filter((t) => s.time < t.back);
  const soonest = Math.min(...away.map((t) => t.back - s.time));
  const waits = r.why && !["trade_no_path", "trade_no_post"].includes(r.why.code) && !(r.why.code === "trade_no_worker" && !r.workers) ? tradeWhy(r.why) : "";
  const keep = route?.keep ?? rules.settings.trade!.keep;
  const limit = (l: RouteView["limits"][number]) => h("div", { class: "ui-row" },
    limitSquare(rules, key, l, (anchor) => limitOf(anchor, l.item, l.auto ? null : l.limit, (n) => send({ limits: { [l.item]: n } }))),
    h("b", { class: "ui-num" }, `${l.have} / ${l.limit}`), h("small", {}, l.auto ? "auto" : "réglée"),
    l.auto ? null : button({ text: "Auto", mini: true, title: "Revenir à la limite automatique", data: { trade: `${key}:auto:${l.item}` }, press: () => send({ limits: { [l.item]: null } }) }));
  return h("div", { class: "ui-well ui-stack", dataset: { village: r.village, part: r.village } },
    apart(h("b", {}, r.name), h("small", { class: r.linked ? "ok" : "" }, r.linked ? `Relié · ${r.tiles} cases · aller-retour ${duration(r.seconds)}` : "Pas de chemin")),
    cols(2,
      h("div", {}, h("small", {}, "Il veut"), goods(r.wants), h("small", {}, `En réserve : ${r.wants.map((w) => inReserve(s, rules, w.id)).join(" · ")}`)),
      h("div", {}, h("small", {}, "→ Il donne par voyage"), goods(r.gives))),
    ...(!r.linked ? [traceControl(s, rules, r.village, v.land, (a) => (v.on.act(a), v.redraw()))] : [
      counter(`${key}:w`, "Marchands", r.workers, 0, Math.max(r.most, r.workers), (n) => send({ workers: n })),
      r.workers ? counter(`${key}:k`, "Garder", keep, 0, 9999, (n) => send({ keep: n }), 10) : null,
      h("small", {}, "En réserve / limite"), ...r.limits.map(limit),
      away.length ? h("small", { class: "ok" }, `${away.length} en route · retour dans ${duration(soonest)}`) : null,
      waits ? h("small", { class: "gold" }, waits) : null,
    ]));
}

/** `limitOf` opens the small panel of one limit (limitEdit.ts). */
export function tradeTab(v: GrowView, post: Placed, limitOf: AutoLimit): HTMLElement[] {
  const views = tradeViews(v.s, v.rules, post, v.land);
  if (!views.length) return [note("Aucun village connu pour l’instant.")];
  // the linked ones first
  return views.toSorted((a, b) => Number(b.linked) - Number(a.linked)).map((r) => card(v, post, r, limitOf));
}
