/**
 * What the villages can bring: each exchange of an outpost is one more way to have a good, counted like the others in
 * minutes of one person for one piece (the walk of the merchant, and the work in what is given for it). Their places,
 * their distance, their age and their exchanges are known from the start of the game, as the player reads them on the
 * map; one is only used from its age on. Everything comes from the rules, nothing from the name of a good. No decision
 * here: lever/villages.ts weighs an exchange against the city's own ways, act/villages.ts applies what is decided.
 */
import { placesOf } from "../../conf.ts";
import { dealAmounts, dealKey, dealsOf, outpostSize, servedByTrain, tripSeconds } from "../../trade/deals.ts";
import { canOpen } from "../../trade/outposts.ts";
import { tradeWay, villageDoor } from "../../trade/path.ts";
import type { ExchangeDef, NeighbourDef, OutpostSize } from "../../types/world.ts";
import type { GameState, Placed, Point } from "../../types.ts";
import { amountOf } from "../../goods/piles.ts";
import { takes } from "../../goods/stacks.ts";
import { dist } from "../../common.ts";
import { cut, gone, pace, spent } from "./chain.ts";
import { makersOf, sourcesOf } from "./forecast.ts";
import { HABITS } from "./habits.ts";
import type { Source } from "./ideal.ts";
import type { Knowledge } from "./knowledge.ts";
import type { Outlook } from "./outlook.ts";

/** One exchange, as a way to have what it gives. */
export interface Offer {
  village: NeighbourDef;
  deal: string;
  give: string;
  want: string;
  /** The size its outpost must have, and has. */
  size: OutpostSize;
  now: OutpostSize;
  /** What a trip brings and pays, and how many minutes it lasts. */
  load: number;
  pays: number;
  minutes: number;
  /** Minutes of one person for one piece received, what is given for it counted. */
  work: number;
  /** Pieces in a minute at most: the merchants of a full route, or a train, and what the city can give. */
  flow: number;
  /** What stops it at this size: its merchants (true), or what the city gives. */
  crowded: boolean;
}

/** An outpost of the land, whatever the age: where it stands and how far. */
export interface Village {
  def: NeighbourDef;
  at: Point;
  /** Tiles from the camp in a straight line. */
  d: number;
}

export class Trades {
  private known: { of?: Outlook | null; source?: (item: string) => Source; work: Map<string, number> } = { work: new Map() };

  /** What was worked out on this state of the game: many ask, and a state never changes. */
  private seen: { on?: GameState; of: Map<string, unknown> } = { of: new Map() };

  constructor(private k: Knowledge) {}

  private kept<T>(key: string, count: () => T): T {
    if (this.seen.on !== this.k.p.s) this.seen = { on: this.k.p.s, of: new Map() };
    const { of } = this.seen;
    if (!of.has(key)) of.set(key, count());
    return of.get(key) as T;
  }

  /** All the outposts, those of the ages to come too, the nearest first. */
  villages = (): Village[] => this.kept("villages", () => {
    const { p } = this.k;
    if (!p.rules.settings.trade || p.s.planet) return [];
    return (p.rules.neighbours ?? []).map((def) => {
      const at = villageDoor(p.s, p.rules, def.id, p.world.view)!;
      return { def, at, d: dist(at, p.land.camp) };
    }).sort((a, b) => a.d - b.d);
  });

  /** Those of the ages reached, their route paid. */
  open = (): NeighbourDef[] => this.villages().filter((v) => v.def.age <= this.k.p.s.age && this.k.p.s.tradeRoads?.[v.def.id]).map((v) => v.def);

  linked = (id: string): boolean => !!tradeWay(this.k.p.s, this.k.p.rules, null, id, this.k.p.world.view);
  rail = (id: string): boolean => servedByTrain(this.k.p.s, this.k.p.rules, id);

  /** The reserves of a quarter, those of its parts with them. */
  private depots = (q: Placed): Placed[] => this.k.p.parts(q.id).concat(q).filter((x) => x.built && this.k.p.def(x.build).role === "depot");
  /** Pieces of `item` in this quarter: a train loads nothing from elsewhere. */
  holds = (q: Placed, item: string): number => this.depots(q).reduce((n, x) => n + amountOf(x.store, item), 0);
  /** May a train that stops at this quarter do this exchange? A reserve only holds the things of its ages: it must take both. */
  serves(q: Placed, x: { give: string; want: string }): boolean {
    const list = this.depots(q), { rules } = this.k.p;
    return [x.give, x.want].every((id) => list.some((d) => takes(rules, d, id)));
  }
  /** The quarter where the line of an outpost stops in town. */
  private home(id: string): Placed | undefined {
    const { mono } = this.k.p.s, line = mono?.lines.find((l) => l.trade === id);
    return line && line.orders.flatMap((o) => mono!.stations.find((x) => x.id === o.station && x.village === undefined) ?? []).map((x) => this.k.p.at(x.of)).find((q) => q) || undefined;
  }

  /** Minutes of one person in one piece the city makes, all it is made of counted; Infinity: it cannot make it. */
  work(item: string, path: string[] = []): number {
    if (this.known.of !== this.k.outlook || !this.known.source) this.known = { of: this.k.outlook, source: sourcesOf(this.k), work: new Map() };
    const { work, source } = this.known, was = work.get(item);
    if (was !== undefined) return was;
    if (path.includes(item)) return Infinity;
    const from = source!(item);
    const n = !from.def && !from.hand ? Infinity : from.minutes / HABITS.know.realPace + from.takes.reduce((a, c) => a + c.n * this.work(c.id, [...path, item]), 0);
    // (what a ring of the graph cut short is not the last word on this thing)
    if (!path.length || n < Infinity) work.set(item, n);
    return n;
  }

  /** Pieces that lack: what the goals still take, or what is kept. */
  lack = (item: string): number => Math.max(0, this.k.bill.need.get(item) ?? 0, this.k.keep(item) - this.k.p.have(item));

  /** Pieces in a minute the city can give away: what it holds over what it keeps, and what its makers can do over what the goals take. */
  spare = (item: string): number => this.kept(`spare ${item}`, () => this.over(item));
  /** Pieces in a minute that only sleep in the reserves: neither kept nor asked by the goals. Their work is done: given away, they cost no more. */
  private asleep = (item: string): number => this.kept(`asleep ${item}`, () => this.lack(item) || this.k.low(item) ? 0 : Math.max(0, this.k.p.stored(item) - this.k.keep(item)) / HABITS.demand.minutes);
  private over(item: string): number {
    const { k } = this, { p } = k;
    if (k.low(item)) return 0;
    const over = Math.max(0, p.stored(item) - k.keep(item)) / HABITS.demand.minutes;
    const live = makersOf(k, item).filter((q) => q.built && !spent(p, q) && !gone(p, q) && !cut(p, q));
    // (what is made of a thing that lacks is not to spare)
    const free = live.filter((q) => !p.def(q.build).workshop?.in.some((c) => k.low(c.id) && k.bill.need.has(c.id)));
    const makes = free.reduce((n, q) => n + placesOf(p.def(q.build), q) * pace(k, p.def(q.build), item), 0);
    return over + Math.max(0, makes - (k.outlook?.links.find((l) => l.item === item)?.want ?? 0));
  }

  /** Is this exchange set by the player? */
  hand = (id: string, deal: string): boolean => !!this.k.p.s.neighbours?.[id]?.deals?.[deal]?.hand;

  /** An exchange counted; `size`: that of its outpost, at least what it asks for. */
  offer(village: NeighbourDef, x: ExchangeDef, size: OutpostSize = Math.max(x.size ?? 1, outpostSize(this.k.p.s, village.id)) as OutpostSize): Offer {
    const { k } = this, { p } = k, set = p.rules.settings.trade!, view = p.world.view, now = outpostSize(p.s, village.id);
    const { want, give } = dealAmounts(p.s, p.rules, village.id, x), load = give.n * size / now, pays = want.n * size / now;
    const tiles = HABITS.know.straight * dist(villageDoor(p.s, p.rules, village.id, view)!, p.land.camp), rail = this.rail(village.id);
    const minutes = tripSeconds(p.s, set, village.id, tradeWay(p.s, p.rules, null, village.id, view) ?? { points: [], tiles, dirt: tiles }) / 60;
    const walked = rail ? Infinity : set.most * HABITS.know.awake / minutes * load, given = this.spare(want.id) * load / pays;
    // (what sleeps goes first, only the rest is to be made again)
    const flow = Math.min(walked, given), again = flow > 0 ? Math.max(0, 1 - this.asleep(want.id) * load / pays / flow) : 1, each = this.work(want.id) * again;
    return {
      village, deal: dealKey(x), give: give.id, want: want.id, size, now, load, pays, minutes,
      // (what nobody can make again is only left over: it cost what it cost)
      work: (rail ? 0 : minutes / HABITS.know.awake / load) + (each < Infinity ? each * pays / load : 0),
      flow, crowded: walked < given,
    };
  }

  /** The exchanges that could bring `item` at this age, the least work first. Those the player set are his. */
  offers(item: string): Offer[] {
    const { p } = this.k, { s, rules } = p, view = p.world.view, set = rules.settings.trade;
    return this.villages().flatMap(({ def }) => {
      const list = def.age <= s.age ? def.exchanges.filter((x) => x.give.id === item && !this.hand(def.id, dealKey(x))) : [];
      if (!list.length) return [];
      const no = s.tradeRoads?.[def.id] ? null : canOpen(s, rules, def.id, view), now = outpostSize(s, def.id), most = this.most(def.id);
      if (no && no.code !== "not_enough") return [];
      // (its merchants stay home while a train serves it)
      const home = this.rail(def.id) ? this.home(def.id) : undefined;
      return list.filter((x) => (x.size ?? 1) <= now || ((x.size ?? 1) <= most && s.age >= set!.growFrom)).map((x) => this.offer(def, x)).filter((o) => o.flow > 0 && (!home || this.serves(home, o)));
    }).sort((a, b) => a.work - b.work);
  }

  /** The largest size of an outpost: what its ground takes, and what the rules have a price for. */
  most = (id: string): number => Math.min(this.k.p.world.view.outpostAt?.(id)?.most ?? 3, 1 + this.k.p.rules.settings.trade!.grow.length);

  /** The exchanges that are on at an outpost. */
  running = (village: NeighbourDef): Offer[] => this.kept(`run ${village.id}`, () => {
    const on = new Set(dealsOf(this.k.p.s, this.k.p.rules, village.id).filter((d) => d.on && d.open).map((d) => d.key));
    return village.exchanges.filter((x) => on.has(dealKey(x))).map((x) => this.offer(village, x));
  });

  /** Pieces in a minute awaited of this exchange: what lacks, shared between the outposts that bring it, as far as the city can give. */
  private asked(o: Offer): number {
    const same = this.open().filter((v) => this.running(v).some((x) => x.give === o.give)).length;
    return Math.min(this.lack(o.give) / HABITS.demand.minutes / Math.max(1, same), this.spare(o.want) * o.load / o.pays);
  }

  /** Merchants that would bring all that is awaited of a village. */
  merchants = (village: NeighbourDef): number => this.running(village).reduce((n, o) => n + this.asked(o) / o.load * o.minutes / HABITS.know.awake, 0);

  /** Pieces in a minute that go there and come back, whichever is more: what a train would carry. */
  freight(village: NeighbourDef): number {
    const list = this.running(village);
    return Math.max(list.reduce((n, o) => n + this.asked(o), 0), list.reduce((n, o) => n + this.asked(o) * o.pays / o.load, 0));
  }

  /** The routes the trading posts hold to a village. */
  routes = (id: string): Placed[] => this.k.p.s.placed.filter((q) => q.built && q.trade?.some((r) => r.village === id));

  /** Pieces of `item` in a minute the outposts bring as things stand. */
  flow(item: string): number {
    return this.open().filter((v) => this.linked(v.id) || this.rail(v.id)).reduce((n, v) => {
      const list = this.running(v), mine = list.find((o) => o.give === item);
      if (!mine) return n;
      if (this.rail(v.id)) {
        const home = this.home(v.id);
        return home && this.serves(home, mine) && this.holds(home, mine.want) ? n + this.asked(mine) : n;
      }
      const workers = this.routes(v.id).reduce((a, q) => a + q.trade!.find((r) => r.village === v.id)!.workers, 0);
      return n + Math.min(workers * HABITS.know.awake / mine.minutes / list.length * mine.load, mine.flow);
    }, 0);
  }

  /** Pieces of `item` in a minute the exchanges in hand take: those who make it work for them too (posts.ts). */
  takes = (item: string): number => this.open().reduce((n, v) => n + this.running(v).reduce((a, o) => a + (o.want === item ? this.asked(o) * o.pays / o.load : 0), 0), 0);
}
