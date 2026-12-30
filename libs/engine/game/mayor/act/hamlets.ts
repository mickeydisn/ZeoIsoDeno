/**
 * The hamlets: what the land round the city lacks is dug far away, past all its streets. A mine on the nearest
 * deposit, homes for its people joined to it by a path, a pile; then a train (lever/trains.ts) brings it home. All is
 * loaded before leaving, for the way there takes minutes: one trip founds it, others bring what was missing.
 */
import { capacityOf } from "../../sites/levels.ts";
import { bedsOf } from "../../research/effects.ts";
import { placesOf } from "../../conf.ts";
import { growMissing } from "../../growing/pay.ts";
import type { BuildDef, Placed, Point, Stack } from "../../types.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { allWays, gatesOf, type Way } from "../place/gates.ts";
import type { Steps } from "./steps.ts";
import { growCost } from "../../growing/lookup.ts";
import { dist } from "../../common.ts";

/** How far from its mine a hamlet goes; seconds a piece may take to grow; seconds between two trips to one hamlet; the least its piles hold. */
const ROUND = 45, GROWS = 90, AGAIN = 300, PILES = 360;
/** What a court or a piece on the way may cost more than the pieces themselves. */
const SPARE: Stack[] = [{ id: "wood", n: 20 }, { id: "stone", n: 20 }, { id: "plank", n: 20 }, { id: "cutstone", n: 10 }];

const add = (to: Stack[], list: readonly Stack[], times = 1) => {
  for (const c of list) {
    const k = to.findIndex((x) => x.id === c.id);
    if (k < 0) to.push({ id: c.id, n: c.n * times });
    else to[k] = { id: c.id, n: to[k].n + c.n * times };
  }
};

export class Hamlets {
  constructor(private k: Knowledge) {}

  /** The post that digs `item`, among the blocks of this quarter. */
  private digger = (def: BuildDef, item: string) => def.grows!.kinds.find((x) => x.near === "ore" && this.k.p.def(x.gives!.work!.build).extractor?.item === item);
  private near = (at: Point): Placed[] => this.k.p.s.placed.filter((q) => dist(q, at) < ROUND);
  private beds = (at: Point): number => this.near(at).reduce((n, q) => n + (q.built ? bedsOf(this.k.p.s, this.k.p.rules, q) : 0), 0);
  private room = (at: Point): number => this.near(at).reduce((n, q) => n + (this.k.p.def(q.build).role === "depot" ? capacityOf(this.k.p.def(q.build), q) : 0), 0);

  /** The home that lodges `beds` people for the least, with what the city holds now. */
  private home(beds: number): { way: Way; n: number; cost: Stack[] } | null {
    const { p } = this.k;
    const list = allWays(p.rules).flatMap((way) => {
      const { grow, kind } = way, each = kind.gives?.beds ?? 0;
      if (each < 2 || grow.grows!.family !== "home" || grow.age > p.s.age || kind.asks || kind.branch || gatesOf(p, way)?.length !== 0) return [];
      const n = Math.ceil(beds / each), cost: Stack[] = [];
      add(cost, p.cost(grow)), add(cost, growCost(grow.grows!, [{ kind: kind.id, n }]));
      return p.lacks(cost) ? [] : [{ way, n, cost }];
    });
    const price = (x: { cost: Stack[] }) => x.cost.reduce((n, c) => n + c.n, 0);
    return list.sort((a, b) => price(a) - price(b))[0] ?? null;
  }

  /** All that founding one takes, counted before it is wished for. */
  price(def: BuildDef, item: string): Stack[] {
    const { p } = this.k, kind = this.digger(def, item), cost: Stack[] = [];
    add(cost, p.cost(def));
    if (!kind) return cost;
    add(cost, growCost(def.grows!, [{ kind: kind.id, n: HABITS.lever.hamletPosts }]));
    add(cost, this.home(this.hands(kind.gives!.work!.build))?.cost ?? []);
    add(cost, p.cost(p.def("woodpile")), PILES / 180);
    return cost;
  }

  /** Founds one on the nearest deposit of `item`. */
  *found(def: BuildDef, item: string): Steps<boolean> {
    const { p } = this.k, at = p.land.source(item, true);
    return at ? yield* this.go(def, item, at) : false;
  }

  /** Those that stand and lack posts, beds or a pile. */
  *tend(): Steps<boolean> {
    const { p, memory } = this.k;
    for (const q of p.s.placed) {
      if (!q.grow || q.part || !p.quarters.digs(q) || !p.land.beyond(q) || memory.rests(`hamlet ${q.id}`, AGAIN)) continue;
      const def = p.def(q.build), item = this.takes(q);
      if (!item) continue;
      const kind = this.digger(def, item)!, posts = p.parts(q.id).filter((x) => x.part!.kind === kind.id).reduce((n, x) => n + x.part!.n, 0);
      if (q.built && posts >= HABITS.lever.hamletPosts && this.beds(q) >= this.hands(kind.gives!.work!.build) && this.room(q) >= PILES / 2 && this.joined(q)) continue;
      return yield* this.go(def, item, q, q);
    }
    return false;
  }

  /** What this mine was founded for: what it digs, or the richest thing beside it. */
  private takes(q: Placed): string | undefined {
    const { p } = this.k, dug = p.parts(q.id).map((x) => p.def(x.build).extractor?.item).find((x) => x), aim = p.quarters.aims.get(q.id)?.kind;
    const kinds = p.def(q.build).grows!.kinds, of = (id?: string) => p.def(kinds.find((k) => k.id === id)?.gives?.work?.build ?? "")?.extractor?.item;
    return dug ?? of(aim) ?? kinds.flatMap((k) => k.near === "ore" ? of(k.id) ?? [] : []).sort((a, b) => count(b) - count(a))[0];
    function count(item: string) {
      return p.world.around(q.x, q.y, 24).filter((z) => z.item === item && p.world.view.amount?.(z.x, z.y) !== undefined).length;
    }
  }
  private hands = (build: string): number => HABITS.lever.hamletPosts * placesOf(this.k.p.def(build));
  private joined = (q: Placed): boolean => this.near(q).every((h) => h === q || !h.grow?.grown.length || h.part || this.k.p.land.meets(h, q));

  /** The way there and back, with a bag nobody else may spend. */
  private *go(def: BuildDef, item: string, at: Point, mine?: Placed): Steps<boolean> {
    const { p } = this.k;
    p.travels = true;
    try {
      return yield* this.trip(def, item, at, mine);
    } finally {
      p.travels = false;
    }
  }

  private *trip(def: BuildDef, item: string, at: Point, mine?: Placed): Steps<boolean> {
    const { k } = this, { p } = k, kind = this.digger(def, item);
    if (!kind) return false;
    const posts = HABITS.lever.hamletPosts - (mine ? p.quarters.count(mine, kind.id) : 0), beds = this.hands(kind.gives!.work!.build) - this.beds(at);
    const piles = Math.max(0, Math.ceil((PILES - this.room(at)) / 180)), home = beds > 0 ? this.home(beds) : null;
    const load: Stack[] = [];
    if (!mine) add(load, p.cost(def));
    else add(load, growMissing(p.rules, mine, mine.input));
    if (posts > 0) add(load, growCost(def.grows!, [{ kind: kind.id, n: posts }]));
    if (home) add(load, home.cost);
    if (piles) add(load, p.cost(p.def("woodpile")), piles);
    const must = load.map((c) => ({ ...c }));
    if (mine) k.memory.mark(`hamlet ${mine.id}`);
    if (p.lacks(must)) return p.note?.(`hamlet ${item}: waits for ${must.filter((c) => p.have(c.id) < c.n).map((c) => `${c.n} ${c.id}`).join(", ")}`), false;
    add(load, SPARE.filter((c) => p.have(c.id) > 4 * c.n));
    yield* p.empty(load);
    // what the city has the least of first: the carriers go on taking from the reserves meanwhile
    const rare = (c: Stack) => p.have(c.id) / c.n, short = () => must.filter((c) => p.held(c.id) < c.n);
    for (const c of [...load].sort((x, y) => rare(x) - rare(y))) yield* p.fetch(c.id, c.n);
    for (const c of short()) yield* p.fetch(c.id, c.n);
    // never so far for half a hamlet
    if (short().length) return p.note?.(`hamlet ${item}: stays, no ${short().map((c) => c.id).join(", ")} left`), k.stale(), false;
    const from = p.s.time;
    yield* p.as("trip", () => p.walkTo(at, 10));
    let q = mine;
    if (!q) {
      if (!(yield* p.raise(def.id, undefined, true, undefined, item))) return p.note?.(`hamlet ${item}: no place at ${at.x},${at.y}`), yield* this.back(), false;
      q = p.s.placed.filter((x) => x.build === def.id && !x.part).at(-1)!;
      p.quarters.aims.set(q.id, { kind: kind.id, at: p.s.time });
      k.memory.mark(`hamlet ${q.id}`);
    }
    yield* this.grow(q, kind.id, HABITS.lever.hamletPosts);
    if (home) {
      const { grow, kind: { id } } = home.way, had = p.all(grow.id).filter((x) => dist(x, q) < ROUND)[0];
      if (!had) yield* p.raise(grow.id, { x: q.x, y: q.y }, true);
      const h = p.all(grow.id).filter((x) => dist(x, q) < ROUND)[0];
      if (h) yield* this.grow(h, id, p.quarters.count(h, id) + home.n);
    }
    for (const h of this.near(q)) {
      if (h.id === q.id || h.part || !h.grow?.grown.length || p.land.meets(h, p.at(q.id)!)) continue;
      const way = p.land.between(h, p.at(q.id)!);
      if (way?.length) p.send({ type: "path", tiles: way, on: true });
      if (!p.land.meets(p.at(h.id)!, p.at(q.id)!)) p.note?.(`hamlet ${item}: no path from ${h.build} to the mine`);
    }
    for (let n = 0; n < piles; n++) if (!(yield* p.raise("woodpile", { x: q.x, y: q.y }, true))) break;
    p.note?.(`hamlet ${item} at ${q.x},${q.y}: ${p.quarters.count(p.at(q.id)!, kind.id)} posts, ${this.beds(q)} beds, room ${this.room(q)}, ${((p.s.time - from) / 60).toFixed(1)} min`);
    // home by the passes: the line can only be drawn over land somebody has seen
    if (!mine) for (const [i, t] of (p.land.pass(at) ?? []).entries()) if (i % 6 === 5) yield* p.as("trip", () => p.walkTo(t, 6));
    yield* this.back();
    return true;
  }

  private *back(): Steps {
    const { p } = this.k;
    yield* p.as("trip", () => p.walkTo(p.land.camp, 8));
    yield* p.empty([]);
    this.k.stale();
  }

  /** Orders and feeds a quarter on the spot until it has `n` of `kind`, or the bag has no more for it. */
  private *grow(q: Placed, kind: string, n: number): Steps {
    const { p } = this.k, now = () => p.at(q.id)!;
    for (let guard = 0; guard < 12; guard++) {
      for (let t = 0; t < GROWS && now().grow!.order; t++) {
        const miss = growMissing(p.rules, now(), now().input).filter((m) => p.held(m.id) > 0);
        if (miss.length) yield* p.walkTo(now(), 2);
        for (const m of miss) p.send({ type: "deposit", id: q.id, item: m.id, n: Math.min(m.n, p.held(m.id)) });
        yield* p.wait(1);
      }
      if (now().grow!.order || p.quarters.count(now(), kind) >= n) return;
      const act = p.quarters.within(now(), [kind]);
      if (act?.do === "wait") {
        yield* p.wait(5);
        continue;
      }
      if (act?.do !== "pay" || act.sort !== "piece" || act.cost.some((c) => p.held(c.id) < c.n)) return p.note?.(`hamlet ${q.build}.${kind}: ${act ? `${act.do} ${act.do === "pay" ? `${act.what}, ${act.cost.map((c) => `${p.held(c.id)}/${c.n} ${c.id}`).join(" ")}` : ""}` : "no way"}`);
      if (!(yield* act.run())) return;
    }
  }
}
