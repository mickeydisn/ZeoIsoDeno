/** Those who carry: relays in reach of the workshops, carters at the mines and the harvests. */
import type { Placed, Point } from "../../types.ts";
import { placesOf } from "../../conf.ts";
import type { Act } from "../act/option.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { gatesOf, waysTo } from "../place/gates.ts";
import { single } from "./posts.ts";
import { served } from "./trains.ts";
import { dist } from "../../common.ts";


/** More carriers, in reach of `at`: a building of their own in the rules that have one, else a block of a storage quarter. */
export function relay(k: Knowledge, at?: Placed): Act | null {
  const { p } = k, def = p.def("relay");
  if (k.open("relay")) return single(k, def, at && { x: at.x, y: at.y });
  const ways = waysTo(p.rules, def), near = (q: Point) => !at || dist(q, at) < HABITS.lever.relayReach;
  const stores = ways.flatMap((w) => p.quarters.of(w.grow.id).map((q) => ({ w, q }))), close = at && stores.find((x) => near(x.q));
  // all waits on carrying: the part in a storehouse that stands comes before a new quarter, and is paid before what is kept
  for (const { w, q } of short(k) ? [...stores].sort((a, b) => at ? dist(a.q, at) - dist(b.q, at) : 0) : []) {
    const act = p.quarters.within(q, [w.kind.id]);
    if (act?.do === "pay") return { ...act, first: true };
  }
  if (close) return p.quarters.within(close.q, [close.w.kind.id]) ?? p.quarters.more(ways, HABITS.lever.carriersMost, at);
  const live = ways.filter((w) => gatesOf(p, w)?.length === 0).sort((a, b) => b.grow.age - a.grow.age)[0];
  // one still without its carriers comes first: the next one goes where they do not reach
  const waits = stores.some(({ w, q }) => !p.quarters.count(q, w.kind.id));
  return at && live && stores.length && !waits && stores.length < HABITS.lever.relayPlaces ? p.quarters.place(live.grow, undefined, at) : p.quarters.more(ways, HABITS.lever.carriersMost, at);
}

/** Clearly more carriers wanted than there are places, and as many people idle. */
function short(k: Knowledge): boolean {
  const { p } = k, places = p.role("relay").filter((q) => !p.def(q.build).carry && !p.land.isOutpost(q)).reduce((n, q) => n + placesOf(p.def(q.build), q), 0) + p.quarters.coming((kind) => kind.gives?.work && p.def(kind.gives.work.build).role === "relay" ? 1 : 0);
  return Math.min(k.demand.carriers() - places, p.s.citizens.filter((z) => z.job === null).length) >= HABITS.lever.shortPlaces;
}

/**
 * Carriers for the workshops of a trade: beside the one farthest from them. Places of carriers that stay empty want
 * people first. `fresh`: lets go what did not help.
 */
export function serve(k: Knowledge, trade: string, fresh: (act: Act | null) => Act | null): Act | null {
  const { p } = k, relays = p.role("relay").filter((q) => q.built && !p.land.isOutpost(q));
  if (k.demand.carriers() - relays.reduce((n, q) => n + k.crew(q), 0) >= HABITS.lever.emptyPlaces) return { do: "wait", what: "people come" };
  const away = (q: Placed) => Math.min(Infinity, ...p.role("relay").map((r) => dist(r, q)));
  const shop = p.s.placed.filter((q) => q.build === trade && q.built && !p.land.isOutpost(q)).sort((a, b) => away(b) - away(a))[0];
  // carriers in reach that find nothing to carry: more of them would wait too
  if (shop && k.unladen() && away(shop) < 2 * HABITS.lever.relayReach) return { do: "wait", what: "carriers free" };
  return shop ? fresh(relay(k, shop)) : null;
}

/** Do half the carters that work find nothing to take away already? One more would wait too. */
export function idleCarters({ p }: Knowledge): boolean {
  const posts = new Set(p.s.placed.filter((q) => q.built && p.def(q.build).carry).map((q) => q.id)), crew = p.s.citizens.filter((z) => z.job !== null && posts.has(z.job));
  return crew.length > 1 && 2 * crew.filter((z) => z.why?.code === "nothing_to_carry").length >= crew.length;
}

/** Somebody who only carries what a mine or a harvest gives to the reserve; a text: there is no place for one. */
export function carter(k: Knowledge, id: number, fresh: (act: Act | null) => Act | null): Act | string | null {
  const { p } = k, q = p.at(id), kinds = q && p.def(q.build).grows?.kinds.filter((x) => x.gives?.work && p.def(x.gives.work.build).carry) || [];
  if (!q || !kinds.length || kinds.every((x) => p.def(x.gives!.work!.build).age > p.s.age) || p.quarters.count(q, kinds[0].id) || idleCarters(k) || served(p.s).has(id)) return null;
  return fresh(p.quarters.within(q, kinds.map((x) => x.id))) ?? "aucune place pour un transporteur dans ce quartier";
}
