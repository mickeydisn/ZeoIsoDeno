/**
 * The plan of the posts: for each one its people, the figure it stops at, its priority and why. It comes from the goals
 * (the bill, the chain of what is awaited, the mouths, what is kept), never from what the posts do this second, and is
 * made again only at a review or on an event: a goal, an age, a research, a building, food that drops, an awaited good
 * with no post open. The only measure is the yield of one person at a post that has its matter, averaged over the
 * reviews (daily.ts). act/crews.ts applies it, and nobody else writes these settings.
 */
import { placesOf, wantedOf } from "../../conf.ts";
import { ageWorkOf } from "../../rules/ageBands.ts";
import { type Band, bandsNeeded } from "./bands.ts";
import { STORE_STACK } from "../../goods/stacks.ts";
import { carryOf, speedOf } from "../../research/effects.ts";
import { outCapOf } from "../../goods/workshopStock.ts";
import { outs } from "../../rules/lookup.ts";
import { tableBuilds } from "../../work/tableWork.ts";
import type { BuildDef, Placed } from "../../types.ts";
import { dist } from "../../common.ts";
import { tradeOf } from "../place/gates.ts";
import { gone, roomOf, served, spent, stranded } from "./chain.ts";
import { feeds, stretches, supplied } from "./daily.ts";
import { makersOf } from "./forecast.ts";
import { HABITS } from "./habits.ts";
import { capOf } from "./keep.ts";
import { stageHold, type Hold } from "./stage.ts";
import { dear } from "./ways.ts";
import type { Knowledge } from "./knowledge.ts";

export interface Post {
  /** People wanted; absent: left as it is. */
  crew?: number;
  /** A post that nobody is wanted at is shut. */
  shuts?: boolean;
  stopAt?: number;
  priority?: 1 | 2;
  recipes?: string[];
  why: string;
}

/** The ranks, served in this order while people are left. */
const HUNGRY = 0, AWAITED = 1, FOOD = 2, BILL = 3, KEPT = 4;
const WHY = ["faim", "attendu", "repas", "buts", "réserve"], SEED = "graine", STAGE = "étape";

interface Trade {
  city: Placed[];
  far: Placed[];
  /** People wanted in the city posts; the far ones are full while the trade is useful. */
  want: number;
  /** An awaited good takes every useful place, with the people nothing else asks for. */
  most: number;
  useful: boolean;
  rank: number;
  given: number;
}

export class Posts {
  table = new Map<number, Post>();
  /** People of all the useful posts if each were filled, carriers included. */
  people = 0;
  carriers = 0;
  /** Carrying by age: each sort of storage quarter and what it needs (bands.ts). */
  bands = new Map<string, Band>();
  /** Goods the ladder names (act/scarce.ts), with the review they were named at. */
  private awaited = new Map<string, number>();
  private unsown = new Set<string>();
  private trades = new Map<string, number>();
  private made = { turn: -1, on: "", hungry: false };
  private looked = "";

  constructor(private k: Knowledge) {}

  awaits = (item: string): boolean => this.awaited.has(item);
  await(item: string): void {
    this.awaited.set(item, this.k.daily.note.turn);
  }

  /** People the posts of this trade are wanted for. */
  hands = (trade: string): number => this.trades.get(trade) ?? 0;

  /** Made again when something it rests on changed. */
  look(): void {
    const { k } = this, { p } = k;
    // once a second of the game is enough: many ask
    const now = `${p.s.time} ${k.daily.note.turn} ${this.awaited.size}`;
    if (!k.bill || now === this.looked) return;
    this.looked = now;
    const turn = k.daily.note.turn, review = turn !== this.made.turn, hungry = k.daily.larder().share > 0;
    if (review) {
      this.unsown.clear();
      for (const [item, at] of this.awaited) if (turn - at > 1) this.awaited.delete(item);
    }
    // (what is planted, not what it grows into: a tree comes from its seed, and no wood is kept for it)
    for (const z of p.s.citizens) {
      const sows = z.why?.code === "no_seed" && z.job !== null ? p.at(z.job) : undefined, seed = sows && p.def(sows.build).planter?.item;
      if (seed) this.unsown.add(seed);
    }
    let posts = 0, places = 0, stages = 0;
    for (const q of p.s.placed) {
      const def = p.def(q.build);
      stages += q.stage ?? 0;
      if (q.built && (def.workshop || def.extractor || def.planter || def.role === "relay") && !(def.extractor && (spent(p, q) || gone(p, q)))) posts++, places += placesOf(def, q);
    }
    const on = [p.s.age, p.s.unlocks.length, p.s.done.length, k.goals[0]?.id, stages, posts, places, [...this.awaited.keys()], [...this.unsown], stageHold(k).on].join();
    if (!review && on === this.made.on && !(hungry && !this.made.hungry) && !this.shut()) return;
    this.made = { turn, on, hungry: hungry || (!review && this.made.hungry) };
    this.plan(review);
  }

  /** What the goal waits for this moment. */
  private wanted(): string[] {
    const { k } = this;
    return [...this.awaited.keys(), ...k.outlook?.path ?? [], ...k.lacking?.item ? [k.lacking.item] : [], ...this.studied()];
  }

  /** By age: what the running research still waits for and the reserves do not hold. */
  private studied(): string[] {
    const { p } = this.k, run = p.s.research;
    if (!run || !ageWorkOf(p.rules)) return [];
    return p.rules.unlocks.find((u) => u.id === run.unlock)?.cost.filter((c) => p.have(c.id) < c.n - (run.fed[c.id] ?? 0)).map((c) => c.id) ?? [];
  }

  /** Is all that makes something awaited shut by the plan? */
  private shut(): boolean {
    return [...this.wanted(), ...this.goalItems()].some((item) => {
      const list = makersOf(this.k, item).flatMap((q) => this.table.get(q.id) ?? []);
      return list.length > 0 && list.every((x) => x.crew === 0 && x.why !== STAGE);
    });
  }

  /** What the goal in hand takes. */
  private goalItems(): string[] {
    const { k } = this, goal = k.goals[0]?.id ?? k.bill.monuments[0]?.id;
    return k.outlook?.links.filter((l) => l.goal === goal).map((l) => l.item) ?? [];
  }

  /** The awaited goods, those of the goal in hand, and all they are made of. */
  private chain(): Set<string> {
    const { k } = this;
    const out = new Set<string>(), go = (item: string) => {
      if (out.has(item)) return;
      out.add(item);
      for (const q of makersOf(k, item)) for (const c of k.p.def(q.build).workshop?.in ?? []) go(c.id);
    };
    for (const item of [...this.wanted(), ...this.goalItems()]) go(item);
    return out;
  }

  /** Do cheaper posts give what lacks of it (ways.ts)? */
  private dearer(q: Placed, { item, def }: { item: string; def: BuildDef }): boolean {
    const { k } = this, lack = Math.max(0, k.bill.need.get(item) ?? 0, k.keep(item) - k.p.have(item)) / HABITS.demand.minutes;
    return dear(k, q, def, item, makersOf(k, item), lack, (d) => this.yield(d, item));
  }

  /** Pieces one person brings in a minute. */
  private yield(def: BuildDef, item: string): number {
    const rate = outs(def, item), seen = this.k.daily.note.yields?.[item];
    return Math.max(rate * HABITS.know.leastPace, seen ?? rate * HABITS.know.realPace);
  }

  private plan(review: boolean): void {
    const { k } = this, { p } = k, was = this.table, table = new Map<number, Post>(), chain = this.chain(), trains = served(p.s), larder = k.daily.larder();
    const byTrade = new Map<string, Placed[]>(), foods = new Map<string, number>();
    for (const q of p.s.placed) {
      const def = p.def(q.build), t = tradeOf(def);
      if (q.built && (def.workshop || def.extractor) && !(def.extractor && (spent(p, q) || gone(p, q)))) (byTrade.get(t) ?? byTrade.set(t, []).get(t)!).push(q);
    }
    for (const [t, list] of byTrade) {
      const def = p.def(list[0].build);
      if (!def.tableOf && (feeds(p.rules, def) || stretches(p.rules, def)) && supplied(p, def)) foods.set(t, list.reduce((n, q) => n + placesOf(def, q), 0));
    }
    // the meals: by the mouths, more while the reserves do not hold the days wanted
    const eaten = p.s.citizens.length * HABITS.know.foodEach / p.rules.settings.dayMinutes * (larder.stock < larder.mouths * HABITS.know.foodDays ? HABITS.act.foodOver : 1);
    const meals = [...foods.values()].reduce((a, b) => a + b, 0);

    const trades: Trade[] = [];
    let people = 0;
    this.trades.clear();
    for (const [t, list] of [...byTrade].sort(([a], [b]) => a.localeCompare(b))) {
      // a dear way waits while a cheaper one stands and covers what is awaited
      const made = list.flatMap((q) => k.demand.makes(q).filter((m) => !this.dearer(q, m))), food = foods.get(t) ?? 0;
      const sides = list.flatMap((q) => k.demand.left(q).map((item) => ({ item, def: p.def(q.build) })).filter((m) => !this.dearer(q, m))), gives = [...made, ...sides];
      const first = gives.some((x) => chain.has(x.item)), asked = made.some((x) => k.bill.need.has(x.item) || k.trades.takes(x.item) > 0);
      let hands = 0;
      for (const { item, def } of gives) {
        const lack = Math.max(0, k.bill.need.get(item) ?? 0, k.keep(item) - p.have(item));
        hands = Math.max(hands, (lack / HABITS.demand.minutes + k.trades.takes(item)) / this.yield(def, item) + (food ? eaten * food / meals / this.yield(def, item) : 0));
      }
      // the goals are served in goods too: what nothing waits for takes none of what they lack
      const spare = made.some((x) => !k.full(x.item)) && !made.some((x) => x.def.workshop?.in.some((c) => k.bill.need.has(c.id)));
      const useful = first || asked || sides.length > 0 || food > 0 || spare;
      const far: Placed[] = [], city: Placed[] = [];
      for (const q of list) {
        const rides = !!q.part && !!p.def(q.build).extractor && !!trains.get(q.part.of)?.has(p.def(q.build).extractor!.item);
        (p.land.isOutpost(q) || rides ? far : city).push(q);
      }
      const places = city.reduce((n, q) => n + roomOf(p, q), 0), away = far.reduce((n, q) => n + roomOf(p, q), 0);
      const hungry = food > 0 && larder.share > 0;
      const want = !useful ? 0 : hungry ? places : Math.min(places, Math.max(1, Math.ceil(hands - away - 0.15)));
      const rank = hungry ? HUNGRY : first ? AWAITED : food ? FOOD : asked ? BILL : KEPT;
      const most = gives.some((x) => this.wanted().includes(x.item) && !k.full(x.item)) ? places : want;
      trades.push({ city, far, want, most, useful, rank, given: 0 });
      this.trades.set(t, useful ? most + away : 0);
      people += useful ? most + away : 0;
    }
    trades.sort((a, b) => a.rank - b.rank);
    const hold = stageHold(k), relays = k.demand.relays(), byAge = !!ageWorkOf(p.rules);
    if (byAge) this.bands = bandsNeeded(k, (q) => was.get(q.id)?.crew ?? wantedOf(p.def(q.build), q), (d, item) => this.yield(d, item));
    const carried = byAge ? Math.max(relays.length ? 2 : 0, [...this.bands.values()].reduce((n, b) => n + b.need, 0)) : this.haul([...was], relays);
    this.carriers = carried;
    let others = 0, fixed = 0;
    for (const q of p.s.placed) {
      const def = p.def(q.build);
      if (!q.built || def.workshop || def.extractor || def.role === "relay") continue;
      const item = def.planter && k.grown(def);
      if (item) {
        const places = placesOf(def, q), priority = chain.has(item) ? 2 : 1;
        const crew = q.part ? (chain.has(item) || !k.full(item) ? places : 0) : undefined;
        const open = crew !== undefined && !review && was.get(q.id)?.crew ? places : crew;
        table.set(q.id, { crew: open, priority, why: WHY[priority === 2 ? AWAITED : KEPT] });
        const n = crew ?? wantedOf(def, q);
        people += n, fixed += n;
      } else others += k.crew(q);
    }

    let left = p.s.citizens.length - carried - others - fixed - trades.reduce((n, x) => n + (x.useful ? x.far.reduce((m, q) => m + roomOf(p, q), 0) : 0), 0);
    // one for each trade first
    for (const x of trades) if (x.want && left > 0) x.given = 1, left--;
    for (const full of [false, true]) {
      for (const x of trades) {
        const more = Math.max(0, Math.min(left, (full ? x.most : x.want) - x.given));
        x.given += more, left -= more;
      }
    }

    for (const x of trades) {
      const crews = x.city.map(() => 0);
      for (let n = x.given, i = 0, full = 0; n > 0 && full < crews.length; i = (i + 1) % crews.length) {
        if (crews[i] < roomOf(p, x.city[i])) crews[i]++, n--, full = 0;
        else full++;
      }
      x.city.forEach((q, i) => table.set(q.id, this.post(q, crews[i], x, was.get(q.id), review, hold)));
      for (const q of x.far) table.set(q.id, this.post(q, x.useful ? roomOf(p, q) : 0, x, was.get(q.id), review, hold));
    }

    // a carter is wanted while a post of his quarter works for him: with all of them shut, or served by a train, he would wait
    for (const q of p.s.placed) {
      if (!q.built || !q.part || !p.def(q.build).carry) continue;
      const works = p.s.placed.some((o) => {
        const ex = o.part?.of === q.part!.of && p.def(o.build).extractor;
        return !!ex && (table.get(o.id)?.crew ?? 0) > 0 && !trains.get(o.part!.of)?.has(ex.item);
      });
      table.set(q.id, { crew: works ? 1 : 0, shuts: true, why: "porteurs" });
    }

    // the carriers by sort of storage: each one its own need (all as one without the setting)
    const groups = new Map<string, Placed[]>();
    for (const q of relays) {
      const of = byAge ? (q.part ? p.at(q.part.of)?.build : undefined) ?? "" : "";
      (groups.get(of) ?? groups.set(of, []).get(of)!).push(q);
    }
    for (const [of, list] of groups) {
      // (a relay on its own carries anything: it keeps one)
      const need = !byAge ? carried : this.bands.get(of)?.need ?? (of ? 0 : 1);
      const places = list.reduce((n, q) => n + placesOf(p.def(q.build), q), 0);
      let seen = 0, given = 0;
      for (const q of list) {
        seen += placesOf(p.def(q.build), q);
        const share = Math.round(seen * Math.min(1, need / Math.max(1, places))) - given;
        given += share;
        table.set(q.id, { crew: Math.max(share, review ? 0 : was.get(q.id)?.crew ?? 0), why: "porteurs" });
      }
    }
    this.people = people + carried;
    this.table = table;
  }

  /** The line of one post. Between two reviews what is open stays open, and no figure goes down. */
  private post(q: Placed, crew: number, x: Trade, was: Post | undefined, review: boolean, hold: Hold): Post {
    const { k } = this, { p } = k, def = p.def(q.build), made = k.demand.makes(q);
    // for a by-product that lacks, the engine must not stop it at what it keeps of the main piece
    const limits = made.map((m) => k.demand.leaves(q) ? Math.max(capOf(k, m.item), p.have(m.item) + STORE_STACK) : capOf(k, m.item)).map((n, i) => ((far) => n + (far.length && k.low(made[i].item) ? p.stored(made[i].item, far) : 0))(stranded(p, made[i].item)));
    if (!review && was?.crew) crew = Math.max(crew, 1);
    // a field waits for its seed: what eats the last of it stops, or nothing would grow again
    const seedless = !!def.workshop?.in.some((c) => (this.unsown.has(c.id) || was?.why === SEED) && p.stored(c.id) < HABITS.act.seedsKept);
    // what the great work or a site lacks goes to it first: only the hungry take it too
    const held = x.rank !== HUNGRY && hold.holds(q);
    if (seedless || held) crew = 0;
    let priority: 1 | 2 = x.rank <= AWAITED || (!!q.part && !p.land.isOutpost(q) && x.far.includes(q)) ? 2 : 1;
    if (!review && was?.priority === 2) priority = 2;
    const stopAt = limits.length ? Math.max(...limits, review ? 0 : was?.stopAt ?? 0) : undefined;
    let recipes: string[] | undefined;
    if (def.tableOf) {
      const trade = tradeOf(def), open = tableBuilds(p.rules, q).map((b) => b.id.slice(trade.length + 1));
      recipes = [...k.bill.recipes.get(trade) ?? []].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => open.includes(id)).slice(0, 3);
    }
    return { crew, shuts: true, stopAt, priority, recipes, why: seedless ? SEED : held ? STAGE : WHY[x.rank] };
  }

  /** Carriers for what the planned people of the workshops make and take, by the way to the nearest reserve. */
  private haul(planned: [number, Post][], relays: Placed[]): number {
    const { k } = this, { p } = k, reserves = k.reserves();
    if (!relays.length) return 0;
    let n = 0;
    for (const q of p.s.placed) {
      const def = p.def(q.build), w = def.workshop;
      if (!w || !q.built || p.land.isOutpost(q) || !reserves.length) continue;
      const crew = planned.find(([id]) => id === q.id)?.[1].crew ?? wantedOf(def, q), taken = w.in.reduce((a, c) => a + c.n, 0) / w.out[0].n;
      const pieces = crew * this.yield(def, w.out[0].id) * (1 + taken), tiles = Math.max(10, Math.min(...reserves.map((d) => dist(d, q))));
      // (a load is never more than what the workshop holds of its piece)
      const load = Math.max(1, Math.min(HABITS.know.loaded * carryOf(p.s, p.rules), outCapOf(p.s, p.rules, q, w) || Infinity));
      n += pieces / load * (HABITS.know.ways * tiles / speedOf(p.s, p.rules) + HABITS.know.handle) / 60 / HABITS.know.awake;
    }
    return Math.ceil(Math.max(2, Math.min(n * HABITS.act.porterRoom, p.s.citizens.length * HABITS.act.porterShare)));
  }
}
