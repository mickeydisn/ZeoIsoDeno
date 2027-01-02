/** Places for the things: reserves, where they go, and halls for more hands. */
import { placesOf } from "../../conf.ts";
import type { GrowKind } from "../../growing/types.ts";
import { itemAge } from "../../sites/levels.ts";
import { ageWorkOf } from "../../rules/ageBands.ts";
import { bandStuck, depotsOf, hubOf, relayWays, storeFor } from "../know/bands.ts";
import { STORE_STACK } from "../../goods/stacks.ts";
import type { BuildDef, Placed, Point, Stack } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { isLarder } from "../know/keep.ts";
import { makersOf } from "../know/forecast.ts";
import { type Knowledge } from "../know/knowledge.ts";
import { allWays, gatesOf } from "../place/gates.ts";
import { kinds, single } from "./posts.ts";
import { HABITS, STOCKS } from "../know/habits.ts";
import { dist } from "../../common.ts";
import { bedsNear, walkSpan } from "../know/lodging.ts";

/** Does this kind of block take `item`, a thing of this age? */
const takesIt = (item: string, age: number) => (k: GrowKind): boolean => !!k.gives?.capacity && (k.accepts ? k.accepts.includes(item) : (k.gives.storeAge ?? age) === age);

/** Places for one item: a block that lists it, else one of its age (quarterRoom.ts, `accepts`). */
export function store(k: Knowledge, item: string): Act | null {
  const { p } = k, age = itemAge(p.rules, item);
  // only the places that take this item count, and no more than what is kept of it (know/keep.ts)
  if (k.roomShort(item) <= 0 && !bandStuck(k, item)) return null;
  // no block that stands takes it, and the one that does is not known yet: its research first
  const learn = !!STOCKS.on && !!ageWorkOf(p.rules) && k.unplaced(item);
  const act = kinds(k, takesIt(item, age), (w) => (w.grow.archive ? -5000 : 0) + (w.kind.cost.every((c) => p.have(c.id) >= c.n) ? 1000 : 0) + w.kind.gives!.capacity! / 10, 2, learn);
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
    const near = depots.filter((d) => dist(d, at) < HABITS.lever.storeNear).sort((a, b) => dist(a, at) - dist(b, at));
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
      if (act.do === "pay" && !k.memory.rests(key, HABITS.every.storeByPost)) return { ...act, run: () => (k.memory.mark(key), act.run()) };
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
  const { p } = k;
  const holds = (id?: string) => !!id && ["depot", "relay"].includes(p.def(id).role);
  // a storage of one age: by those who make and take its things
  if (ageWorkOf(p.rules) && relayWays(k).some((w) => w.grow.id === def.id)) {
    k.posts.look();
    const band = k.posts.bands.get(def.id), hub = band && hubOf(k, band, depotsOf(k, def.id));
    if (hub) return hub.at;
  }
  if (!def.grows?.kinds.some((k) => k.gives?.capacity || holds(k.gives?.work?.build))) return;
  const id = k.daily.worst(), worst = p.s.placed.find((q) => q.id === id && !p.land.isOutpost(q));
  if (p.s.age >= HABITS.from.young || (worst && dist(worst, p.land.camp) <= HABITS.from.youngReach)) return worst;
  // young city: by the quarter that works the farthest from any reserve
  const stores = p.role("depot"), away = (q: Placed) => Math.min(Infinity, ...stores.map((d) => walkSpan(p, d, q)));
  return p.s.placed.filter((q) => q.grow?.grown.length && dist(q, p.land.camp) <= HABITS.from.youngReach && p.parts(q.id).some((x) => p.def(x.build).workshop || p.def(x.build).extractor)).sort((a, b) => away(b) - away(a))[0];
}

/**
 * How far a place is from all a workshop works with, in tiles of walk for each link: where its inputs are made or a reserve
 * holds much of them (what nobody makes yet counts for what it is made of), and where its goods are worked on.
 */
export function chain(k: Knowledge, kind: GrowKind): ((at: Placed) => number) | undefined {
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
  // by age, everything goes through the storage of its age: the way is to there, not to the other workshop
  if (ageWorkOf(p.rules)) {
    for (const { id } of [...shop.in, ...shop.out]) {
      const def = storeFor(k, id), at = def ? depotsOf(k, def.id) : [];
      if (at.length) from.push(at);
    }
  }
  if (!from.length) {
    look(shop.in, 2);
    for (const { id } of shop.out) {
      const users = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).workshop?.in.some((i) => i.id === id));
      if (users.length) from.push(users);
    }
  }
  if (!from.length) return;
  const known = new Map<Placed, number>();
  return (q) => known.get(q) ?? known.set(q, from.reduce((n, at) => n + Math.min(...at.map((x) => walkSpan(p, q, x))), 0) / from.length).get(q)!;
}

/** A new quarter for this workshop: beside the quarter nearest to all that it works with, and rather one with free beds. */
export function feeds(k: Knowledge, kind: GrowKind): Point | undefined {
  const { p } = k, way = chain(k, kind);
  if (!way) return;
  let best: Placed | undefined, least = Infinity;
  for (const q of p.s.placed) {
    if (!q.grow?.grown.length || p.land.isOutpost(q)) continue;
    const n = way(q) + (bedsNear(p, q) ? 0 : p.rules.settings.sleepReach ?? 40);
    if (n < least) best = q, least = n;
  }
  return best;
}
