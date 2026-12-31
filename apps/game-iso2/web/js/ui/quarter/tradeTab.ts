/// <reference lib="dom" />
/** The tab "Commerce" of a storage quarter that has its trading post: one card for each open route. */
import { revealed } from "@iso-engine/game/land/fog.ts";
import { outpostViews } from "@iso-engine/game/trade/outposts.ts";
import { isPost } from "@iso-engine/game/trade/routes.ts";
import type { OutpostView } from "@iso-engine/game/trade/types.ts";
import type { Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { duration, outpostButton, SIZES, tradeWhy } from "../../../../../../libs/web/gameUi/build/tradeText.ts";
import { apart, button, crew, note, row, say } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { type DealHost, type DealLimit, dealCards } from "../outpost/dealCards.ts";
import { foldBlock } from "./foldBlock.ts";
import type { GrowView } from "./growView.ts";

export const TRADE_TAB = "echanges";

/** The trading post among the parts of a quarter, once built. */
export const postAmong = (rules: Rules, parts: Placed[]): Placed | undefined => parts.find((q) => q.built && isPost(rules, q));

function routeCard(v: GrowView, host: DealHost, post: Placed, o: OutpostView): HTMLElement {
  const mine = o.posts.find((p) => p.id === post.id), most = v.rules.settings.trade!.most;
  const workers = mine?.workers ?? 0;
  const merchants = o.by === "train" ? note("Servi par le train", "ok") : row(h("small", {}, "Marchands"), crew({
    now: mine?.hired ?? 0, want: workers, max: Math.max(most, workers),
    ask: (n) => host.act({ type: "tradeRoute", id: post.id, village: o.id, workers: n }),
    data: (n) => ({ trade: `${o.id}:crew:${n}`, focus: `${o.id}:crew:${n}` }),
  }));
  const road = mine?.away
    ? h("small", { class: "ok" }, `${mine.away} en route · retour dans ${duration(mine.next!)}`)
    : o.why ? h("small", { class: "warn" }, tradeWhy(o.why)) : null;
  const work = v.s.tradeRoads?.[o.id]?.work, building = !!work && !!v.s.roadWorks?.list.some((w) => w.id === work);
  const box = (...list: (HTMLElement | null)[]) => h("div", { class: "ui-stack", dataset: { village: o.id, part: o.id } }, ...list);
  if (o.linked || building) return box(apart(h("b", {}, o.name), outpostButton(o.id)), merchants, road, ...dealCards(host, o));
  // the road is closed: the neighbour is folded to one line
  const [head, inside] = foldBlock(v, `road:${o.id}`, `${o.name} · Pas de chemin`, [outpostButton(o.id), merchants, ...dealCards(host, o)]);
  const relay = button({ text: "Relancer", mini: true, off: o.noOpen && tradeWhy(o.noOpen), data: { relay: o.id, focus: `${o.id}:relay` }, press: () => host.act({ type: "openRoute", id: o.id }) });
  return box(apart(head, relay), inside);
}

/** `limit` opens the small panel of one number (limitEdit.ts). */
export function tradeTab(v: GrowView, post: Placed, limit: (of: DealLimit) => void): HTMLElement[] {
  const { s, rules } = v;
  const all = outpostViews(s, rules, v.land, post), open = all.filter((o) => o.open);
  const host: DealHost = { s, rules, limit, act: (a) => (v.on.act(a), v.redraw()), redraw: () => v.redraw() };
  if (open.length) return open.map((o) => routeCard(v, host, post, o));
  const known = all.filter((o) => revealed(s, rules, o.at.x, o.at.y));
  return [
    note("Aucune route ouverte"),
    ...(known.length
      ? known.map((o) => say(o.name, SIZES[o.size - 1], { actions: [outpostButton(o.id)], data: { part: o.id } }))
      : [note("Aucun village trouvé.")]),
  ];
}
