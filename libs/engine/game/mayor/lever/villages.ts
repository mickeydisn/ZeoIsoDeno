/**
 * An outpost as a source: what is still to be paid before it gives (its route, its size, a trading post), weighed
 * against the city's own way for the same good. One count for both: the work in each piece, the work in the price
 * shared between the pieces that lack, and the time before the first one comes. No good and no village is preferred.
 */
import { asked, tradePosts } from "../../trade/routes.ts";
import { dealKey, dealsOf } from "../../trade/deals.ts";
import { nameOf } from "../../rules/lookup.ts";
import type { Action, Stack } from "../../types.ts";
import type { OutpostSize } from "../../types/world.ts";
import type { Act, Pay } from "../act/option.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Offer } from "../know/trades.ts";
import type { Answer } from "./lever.ts";
import { kinds } from "./posts.ts";
import { makersOf } from "../know/forecast.ts";
import { waitsFor } from "../place/quarters/circle.ts";

/** An order to a village, its price paid from the reserves and the bag: what lies elsewhere or is made by hand is fetched first. */
export function order(k: Knowledge, id: string, what: string, cost: Stack[], action: Action): Pay {
  const { p } = k, short = () => cost.filter((c) => p.held(c.id) + p.stored(c.id) < c.n);
  const run = function* () {
    for (const c of short()) yield* p.fetch(c.id, c.n);
    if (p.send(action).some((e) => e.type === "refused")) return false;
    k.memory.mark(`village ${id}`);
    return true;
  };
  return { do: "pay", sort: "village", what, cost, ...(short().length ? {} : { order: true as const }), run };
}

export const growth = (k: Knowledge, { id, name }: { id: string; name: string }, now: OutpostSize): Pay =>
  order(k, id, `agrandir ${name}`, k.p.rules.settings.trade!.grow[now - 1], { type: "growOutpost", id });

/** Has a trading post a place for a merchant of this village? */
const seat = ({ p }: Knowledge, id: string): boolean =>
  tradePosts(p.s, p.rules).some((q) => !q.conf?.off && (q.trade?.some((r) => r.village === id && r.workers) || asked(q) < p.rules.settings.trade!.postMost));

/** One trading post more, in a storage quarter. */
const post = (k: Knowledge): Act | null =>
  kinds(k, (kind) => !!kind.gives?.work && k.p.def(kind.gives.work.build).role === "trade", () => 0, 1);

/** All that is still to be done for this exchange, in order; "wait": it is on its way; null: it cannot be had. */
function steps(k: Knowledge, o: Offer): Act[] | "wait" | null {
  const { p, trades } = k, { village } = o, { id, name } = village, out: Act[] = [], paid = !!p.s.tradeRoads?.[id];
  if (!paid) out.push(order(k, id, `route vers ${name}`, village.road, { type: "openRoute", id }));
  else if (!trades.linked(id) && !trades.rail(id)) return "wait";
  for (let size = o.now; size < o.size; size++) out.push(growth(k, village, size as OutpostSize));
  if (!trades.rail(id) && !seat(k, id)) {
    const act = post(k);
    if (!act || act.do === "study") return null;
    if (act.do === "wait") return "wait";
    out.push(act);
  }
  if (paid && !dealsOf(p.s, p.rules, id).some((d) => d.key === o.deal && d.on)) {
    out.push(order(k, id, `échange ${o.want} contre ${o.give} avec ${name}`, [], { type: "setDeal", village: id, deal: o.deal, on: true, mayor: true }));
  }
  return out;
}

/** All is there and its merchants cannot bring enough: the next size, which carries more. */
function larger(k: Knowledge, o: Offer): Offer | null {
  const { trades, p } = k, size = o.now + 1, short = trades.lack(o.give) / HABITS.demand.minutes > o.flow;
  if (!o.crowded || !short || size > trades.most(o.village.id) || p.s.age < p.rules.settings.trade!.growFrom) return null;
  return trades.offer(o.village, o.village.exchanges.find((x) => dealKey(x) === o.deal)!, size as OutpostSize);
}

/** Minutes of work in each piece, its share of the price counted; more when the price or the first piece takes long to come. */
function burden(k: Knowledge, pieces: number, each: number, first: Stack[], minutes: number): number {
  // (what the city cannot make costs no work, only the wait)
  const price = first.reduce((n, c) => n + (k.trades.work(c.id) < Infinity ? c.n * k.trades.work(c.id) : 0), 0);
  return (each + price / Math.max(1, pieces)) * (1 + (k.daily.wait(first) + 60 * minutes) / HABITS.lever.patience);
}

/** What the city's own answer costs for each piece that lacks; Infinity: it has none. */
function alone(k: Knowledge, item: string, pieces: number, own: Act | string): number {
  if (typeof own === "string") return Infinity;
  const { setupMinutes, studyMinutes } = HABITS.know, each = k.trades.work(item);
  if (own.do === "study") return burden(k, pieces, each, own.gates.flatMap((u) => u.cost), setupMinutes + studyMinutes * own.gates.length);
  return own.do === "pay" ? burden(k, pieces, each, own.cost, own.sort === "hand" ? 0 : setupMinutes) : Infinity;
}

/**
 * The next step towards an outpost that brings `item` at less cost than `own`, the city's answer. Undefined: the city
 * does better alone; null: the outpost is on its way, nothing more to do. `fresh`: may this act be tried?
 */
export function venture(k: Knowledge, item: string, own: Answer, fresh: (act: Act) => boolean): Pay | null | undefined {
  const { trades } = k, lack = trades.lack(item);
  // (the city's answer is in hand already, or only time lacks: its pieces cost their work and no price, the outpost must do better than that)
  const city = lack <= 0 ? 0 : own === null ? trades.work(item) : alone(k, item, lack, own);
  if (own === null && city === Infinity) return undefined;
  const stands = makersOf(k, item).some((q) => q.built);
  let best: { act: Pay | null; cost: number } | undefined;
  for (const was of lack > 0 ? trades.offers(item) : []) {
    let o = was, list = steps(k, o);
    if (list && !list.length) {
      const more = larger(k, o);
      list = more && [growth(k, o.village, o.now)], o = more ?? o;
    }
    // (one that is long in coming holds nobody back any more)
    if (!list || (list === "wait" && !k.memory.rests(`village ${o.village.id}`, HABITS.lever.proof))) continue;
    const act = list === "wait" ? null : list[0] as Pay;
    if (act && !fresh(act)) continue;
    const first = list === "wait" ? [] : list.flatMap((x) => (x as Pay).cost);
    // (a price that waits for the very thing it would bring is none)
    if (!stands && waitsFor(k.p, first, new Set([item]))) continue;
    const build = list === "wait" || first.length ? HABITS.know.setupMinutes : 0;
    const cost = burden(k, Math.min(lack, o.flow * HABITS.demand.minutes), o.work, first, build + o.minutes);
    if (cost < (best?.cost ?? city)) best = { act: act && { ...act, because: said(k, o, cost, city) }, cost };
  }
  return best?.act === undefined ? undefined : best.act;
}

const round = (n: number): string => n.toFixed(1).replace(".", ",");

function said(k: Knowledge, o: Offer, cost: number, city: number): string {
  const { rules } = k.p, trip = `${Math.round(o.load)} × ${nameOf(rules, o.give)} contre ${Math.round(o.pays)} × ${nameOf(rules, o.want)} par voyage`;
  return `${trip} ; ${city < Infinity ? `${round(cost)} min de travail par pièce, prix et attente comptés, au lieu de ${round(city)} en ville` : "la ville n'a pas d'autre moyen"}`;
}
