/** Places for the things: reserves, where they go, and halls for more hands. */
import { placesOf } from "../../conf.ts";
import type { GrowKind } from "../../growing/types.ts";
import { itemAge } from "../../sites/levels.ts";
import { stocked } from "../../goods/limits.ts";
import { STORE_STACK } from "../../goods/stacks.ts";
import type { BuildDef, Placed, Point, Stack } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { isLarder } from "../know/dry.ts";
import { makersOf } from "../know/forecast.ts";
import { BY_POST, type Knowledge, STORE_NEAR } from "../know/knowledge.ts";
import { allWays, gatesOf } from "../place/gates.ts";
import { kinds, single } from "./posts.ts";
import { beside } from "./power.ts";
import { HABITS } from "../know/habits.ts";
import { dist } from "../../common.ts";

/** Before this age the first reserves stand by those who walk the most, no farther out than this. */
const YOUNG = 4, YOUNG_REACH = 60;

/** Does this kind of block take `item`, a thing of this age? */
const takesIt = (item: string, age: number) => (k: GrowKind): boolean => !!k.gives?.capacity && (k.accepts ? k.accepts.includes(item) : (k.gives.storeAge ?? age) === age);

/** Places for one item: a block that lists it, else one of its age (quarterRoom.ts, `accepts`). */
export function store(k: Knowledge, item: string): Act | null {
  const { p } = k, age = itemAge(p.rules, item);
  // enough places for what is made: more only when not one is left for this item, or when the reserves of the city are all but full
  const city = k.reserves().filter((d) => !isLarder(d)), full = p.space(city) < HABITS.lever.nearlyFull * p.capacity(city);
  if (p.roomOf(item) > 0 && (p.roomOf(item) >= STORE_STACK || !full) && stocked(p.s, p.rules)) return null;
  const act = kinds(k, takesIt(item, age), (w) => (w.grow.archive ? -5000 : 0) + (w.kind.cost.every((c) => p.have(c.id) >= c.n) ? 1000 : 0) + w.kind.gives!.capacity! / 10, 2);
  // a few piles of its own, no more: full ones are emptied by what is made next. Not one place left and nothing
  // to pay a store with: more piles, or nothing more can be put away
  const stuck = p.roomOf(item) < STORE_STACK && !!act && act.do === "pay" && !!p.lacks(act.cost);
  const own = k.open("woodpile") && p.all("woodpile").filter((d) => !isLarder(d)).length < (p.roomOf(item) < STORE_STACK ? 3 * HABITS.lever.piles : HABITS.lever.piles);
  return own && (stuck || !act) ? single(k, p.def("woodpile")) : act;
}

/** Places for `item` where those who bring it go, when the reserves there are full though others are not. */
export function storeBy(k: Knowledge, item: string): Act | null {
  const { p } = k, age = itemAge(p.rules, item), depots = k.reserves(), takes = takesIt(item, age);
  for (const at of p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item)) {
    const near = depots.filter((d) => dist(d, at) < STORE_NEAR).sort((a, b) => dist(a, at) - dist(b, at));
    if (near.some((d) => p.roomOf(item, [d]) >= STORE_STACK)) continue;
    const homes = [...new Set(near.map((d) => p.at(d.part?.of ?? d.id)!))].filter((q) => q?.grow);
    if (homes.some((q) => q.grow!.order?.units.some((u) => p.def(q.build).grows!.kinds.some((k) => k.id === u.kind && takes(k))))) return null;
    for (const q of homes) {
      const act = p.quarters.within(q, p.def(q.build).grows!.kinds.filter(takes).map((k) => k.id));
      if (act?.do === "pay") return act;
    }
    // no reserve there takes more: one of its own beside the post, once
    const own = allWays(p.rules).find((w) => takes(w.kind) && !w.grow.archive && gatesOf(p, w)?.length === 0);
    if (own && homes.length < 2 && !p.s.placed.some((q) => q.grow && !q.grow.grown.length && q.build === own.grow.id)) {
      // (the ground may only take it a little too far: it is not tried again and again)
      const act = p.quarters.place(own.grow, undefined, at), key = `store by ${at.id}`;
      if (act.do === "pay" && !k.memory.rests(key, BY_POST)) return { ...act, run: () => (k.memory.mark(key), act.run()) };
    }
  }
  return null;
}

/** Halls: places for more hands at the workshops of a quarter whose trades are all taken. */
export function halls(k: Knowledge): Act | null {
  const { p } = k;
  const busy = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q)).filter((q) => {
    const parts = p.parts(q.id).filter((x) => p.def(x.build).workshop || p.def(x.build).extractor);
    return parts.length > 0 && parts.every((x) => (x.part!.hands ?? 0) === 0 || k.crew(x) >= placesOf(p.def(x.build), x));
  });
  const ways = busy.flatMap((q) => p.def(q.build).grows!.kinds.filter((k) => k.gives?.hands).map((kind) => ({ grow: p.def(q.build), kind })));
  const act = ways.length ? p.quarters.more(ways, 0) : null;
  return act?.do === "pay" ? act : null;
}

/** The reserves and their carriers go to the workshops that wait for them. */
export function pulls(k: Knowledge, def: BuildDef): Point | undefined {
  const { p } = k, lamp = beside(p, def);
  if (lamp) return lamp;
  const holds = (id?: string) => !!id && ["depot", "relay"].includes(p.def(id).role);
  if (!def.grows?.kinds.some((k) => k.gives?.capacity || holds(k.gives?.work?.build))) return;
  const id = k.daily.worst(), worst = p.s.placed.find((q) => q.id === id && !p.land.isOutpost(q));
  if (p.s.age >= YOUNG || (worst && dist(worst, p.land.camp) <= YOUNG_REACH)) return worst;
  // young city: by the quarter that works the farthest from any reserve
  const stores = p.role("depot"), away = (q: Placed) => Math.min(Infinity, ...stores.map((d) => dist(d, q)));
  return p.s.placed.filter((q) => q.grow?.grown.length && dist(q, p.land.camp) <= YOUNG_REACH && p.parts(q.id).some((x) => p.def(x.build).workshop || p.def(x.build).extractor)).sort((a, b) => away(b) - away(a))[0];
}

/**
 * A new quarter for this workshop: the quarter of the city with the shortest way to all that it works with, where that
 * is made or where a reserve holds much of it. What nobody makes yet counts for what it is made of itself.
 */
export function feeds(k: Knowledge, kind: GrowKind): Point | undefined {
  const { p } = k, shop = kind.gives?.work && p.def(kind.gives.work.build).workshop;
  if (!HABITS.lever.feeds || !shop || p.s.age < HABITS.lever.feeds) return;
  const from: Placed[][] = [], stores = k.reserves();
  const look = (list: Stack[], deep: number) => {
    for (const { id } of list) {
      const at = [...makersOf(k, id).filter((q) => q.built), ...stores.filter((d) => (d.store?.find((s) => s.id === id)?.n ?? 0) >= HABITS.lever.feedsHeld)];
      if (at.length) from.push(at);
      else if (deep) look(p.rules.builds.find((b) => b.workshop?.out.some((o) => o.id === id))?.workshop?.in ?? [], deep - 1);
    }
  };
  look(shop.in, 2);
  if (!from.length) return;
  const way = (q: Point) => from.reduce((n, at) => n + Math.min(...at.map((x) => dist(x, q))), 0);
  let best: Placed | undefined, least = Infinity;
  for (const q of p.s.placed) {
    if (!q.grow?.grown.length || p.land.isOutpost(q)) continue;
    const n = way(q);
    if (n < least) best = q, least = n;
  }
  return best;
}
