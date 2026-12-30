/**
 * The trains: from a mine to the workshops that eat what it digs, then to the store near by, which takes the rest. One
 * line and one train for each such mine, the one that spares the most steps first. Then the mine gets the posts and
 * the people that fill the train (act/crews.ts asks `served`). A train takes four goods at most: which ones, and how
 * many wagons for each, is decided when the line is laid (`share`) and looked at again as the needs change (`retune`).
 */
import { placesOf } from "../../conf.ts";
import { stationKindFor } from "../../mono/look.ts";
import { bill } from "../../mono/lay.ts";
import { type MonoOp, type MonoOrder, SLOTS } from "../../mono/types.ts";
import type { GameState, Placed, Stack } from "../../types.ts";
import type { Act, Pay } from "../act/option.ts";
import { done } from "../act/steps.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { type LinePlan, planTrain, trainCost } from "../place/line.ts";
import { allWays, chain, gatesOf } from "../place/gates.ts";
import { dist } from "../../common.ts";
import { ESWN } from "../../../core/sides.ts";

/** Seconds a train loads at the mine; seconds a plan holds while the city saves for it; and before a way that failed is tried again. */
const LOADS = 20, PLANNED = 300, AGAIN = 900;
/** The largest a mine is made for its train; what a line of coal, and one of stone or clay, is worth against one of ore. */
const LEVELS = 3, FUEL = 0.4, ROUGH = 0.05;
/** A hamlet waits for its train: it comes before the lines that only spare steps. */
const HAMLET = 10;
/** Under this share of what the reserves should hold of a thing, its far mine goes before the rest. */
const SHORT = 0.25;
/** Pieces of one thing a line may cost at once. */
const BIT = 300;
/** Seconds between two looks at what the lines carry; pieces a minute still carried by hand that are worth a wagon. */
const TUNED = 240, WORTHY = 4;
/** The name of the lines between the quarters of the city. */
const SHUTTLE = "navette";

interface Way {
  name: string;
  quarters: Placed[];
  items: string[];
  /** What it takes back at each stop after the first. */
  backs?: string[][];
  /** What it spares: pieces by tiles, or carriers. */
  worth: number;
}

/** The quarters whose posts a train empties, with what it takes there. */
export function served(s: GameState): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>(), { mono } = s;
  for (const line of mono?.lines ?? []) {
    if (!mono!.trains.some((t) => t.line === line.id)) continue;
    for (const o of line.orders) {
      const st = Array.isArray(o.take) && mono!.stations.find((x) => x.id === o.station);
      if (st) out.set(st.of, new Set([...out.get(st.of) ?? [], ...o.take as string[]]));
    }
  }
  return out;
}

/**
 * What a train of four wagons takes of these goods, by what each weighs: the four heaviest, a wagon each, and the wagons
 * left to the heaviest for what it has already. One alone is named once: it has the whole train.
 */
export function share(goods: Iterable<[string, number]>): string[] {
  const list = [...goods].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, SLOTS), has = new Map(list.map(([id]) => [id, 1]));
  if (list.length < 2) return list.map((x) => x[0]);
  for (let left = SLOTS - list.length; left > 0; left--) {
    const [id] = list.reduce((a, b) => b[1] / (has.get(b[0])! + 1) > a[1] / (has.get(a[0])! + 1) ? b : a);
    has.set(id, has.get(id)! + 1);
  }
  return list.flatMap(([id]) => Array<string>(has.get(id)!).fill(id));
}

/** The part of this flow that these goods make. */
const partOf = (flow: Map<string, number>, items: Iterable<string>): number => {
  const all = [...flow.values()].reduce((n, x) => n + x, 0);
  return all ? [...new Set(items)].reduce((n, id) => n + (flow.get(id) ?? 0), 0) / all : 0;
};

export class Trains {
  private tuned = 0;
  private plans = new Map<string, { at: number; plan: LinePlan | string }>();

  private searched = -1;

  constructor(private k: Knowledge) {}

  private get open(): boolean {
    const { p } = this.k, set = p.rules.settings.mono;
    return !!set && p.s.unlocks.includes(set.needs);
  }

  /** What is dug in this quarter now. */
  private dug = (mine: Placed): string[] => [...new Set(this.k.p.parts(mine.id).flatMap((x) => x.built ? this.k.p.def(x.build).extractor?.item ?? [] : []))];

  /** Does the city want this of a mine? The ores first, up to a good stock; the rest once a train brings one, while the age asks for more than the reserves hold. */
  private wanted(mine: Placed, item: string, running: boolean): boolean {
    const { p } = this.k, need = this.k.bill.need.get(item) ?? 0;
    return p.land.beyond(mine) || p.have(item) < (item.endsWith("_ore") ? Math.max(need, HABITS.lever.trainStock / 2) : running ? need : 0);
  }

  /** The wagons of these goods: more for what the reserves are shortest of. Whole steps, so that a line is not changed for a few pieces. */
  private sorted = (items: string[]): string[] => share(items.map((item): [string, number] => {
    const { k } = this, want = Math.max(k.bill.need.get(item) ?? 0, HABITS.lever.trainStock / 4);
    return [item, 1 + Math.round(2 * Math.max(0, 1 - k.p.have(item) / want))];
  }));

  /**
   * What the lines of the mayor carry, looked at again as the city changes: the new posts of a mine, what lacks now,
   * what the carriers still take by hand between two stops. A good that is carried is dropped only once there is plenty.
   */
  retune(): void {
    const { k } = this, { p } = k;
    if (!HABITS.lever.trains || !p.s.mono?.lines.length || p.s.time - this.tuned < TUNED) return;
    this.tuned = p.s.time;
    const legs = k.hauls.legs(), same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
    for (const line of p.s.mono.lines) {
      const of = line.orders.map((o) => p.s.mono!.stations.find((x) => x.id === o.station)?.of), first = p.at(of[0]);
      if (!first || of.length < 2) continue;
      let orders: MonoOrder[] | undefined;
      const named = (i: number) => Array.isArray(line.orders[i].take) ? line.orders[i].take as string[] : [];
      if (line.name.startsWith("train ")) {
        const takes = this.sorted(this.dug(first).filter((item) => p.land.beyond(first) || this.wanted(first, item, true) || (named(0).includes(item) && p.have(item) < HABITS.lever.trainStock)));
        if (takes.length && !same(takes, named(0))) orders = line.orders.map((o, i) => i ? o : { ...o, take: takes });
      } else if (line.name.startsWith(SHUTTLE)) {
        // (what rides already is no longer seen on foot: it keeps its wagon)
        const more = (i: number, to: (number | undefined)[]) => {
          const flow = new Map<string, number>(), had = [...new Set(named(i))];
          for (const leg of legs) if (leg.from === of[i] && to.includes(leg.to)) for (const [id, n] of leg.items) if (!had.includes(id) && n >= WORTHY) flow.set(id, (flow.get(id) ?? 0) + n);
          return flow.size && had.length < SLOTS ? [...had, ...[...flow].sort((a, b) => b[1] - a[1]).map((x) => x[0])].slice(0, SLOTS) : named(i);
        };
        const next = line.orders.map((o, i): MonoOrder => {
          const take = more(i, i ? [of[0]] : of.slice(1));
          return take.length ? { ...o, take } : o;
        });
        if (next.some((o, i) => Array.isArray(o.take) && !same(o.take, named(i)))) orders = next.map((o, i) => i ? o : { ...o, drop: o.drop || next.slice(1).some((x) => Array.isArray(x.take)) });
      }
      if (orders) p.send({ type: "mono", op: "orders", id: line.id, orders });
    }
  }

  /** The lines worth having, the best first. */
  ways(): Way[] {
    const { p } = this.k, has = served(p.s), out: Way[] = [];
    const eats = (q: Placed, item: string) => p.parts(q.id).reduce((n, x) => n + (x.built && !x.conf?.off && p.def(x.build).workshop?.in.some((c) => c.id === item) ? x.part!.n : 0), 0);
    const crafts = p.s.placed.filter((q) => q.built && q.grow?.grown.length && p.def(q.build).grows?.family === "craft" && stationKindFor(p.rules, q));
    const stores = p.s.placed.filter((q) => q.built && stationKindFor(p.rules, q) === "station" && !p.land.isOutpost(q));
    const mines = p.s.placed.filter((q) => q.built && p.def(q.build).grows?.family === "mine" && !has.has(q.id) && stationKindFor(p.rules, q));
    for (const mine of mines) {
      let best: Way | undefined;
      const items = this.dug(mine).filter((item) => this.wanted(mine, item, has.size > 0));
      const holds = (store: Placed, item: string) => p.roomOf(item, p.parts(store.id).concat(store).filter((x) => p.def(x.build).role === "depot")) > 0;
      if (!items.length) continue;
      // a hamlet has no other way home: to the reserves, which feed the hearths and the engines as well
      if (p.land.beyond(mine)) {
        // (each in its turn: a store in the middle of the city may have no way in)
        for (const store of stores) {
          const takes = this.sorted(items.filter((item) => holds(store, item)));
          if (takes.length) out.push({ name: `train ${takes[0]} ${mine.id}-${store.id}`, quarters: [mine, store], items: takes, worth: HAMLET * (2000 - dist(mine, store)) * (new Set(takes).size + 3) / 4 });
        }
        continue;
      }
      for (const craft of crafts) {
        const far = dist(mine, craft);
        if (far < HABITS.lever.trainFar) continue;
        const worthOf = (item: string) => eats(craft, item) * far * (item.endsWith("_ore") ? 1 : item === "coal" ? FUEL : ROUGH), eaten = items.filter((item) => worthOf(item) > 0).sort((a, b) => worthOf(b) - worthOf(a));
        if (!eaten.length) continue;
        const store = stores.filter((q) => holds(q, eaten[0])).sort((a, b) => dist(a, craft) - dist(b, craft))[0], last = store && dist(store, craft) < HABITS.lever.trainFar * 2 ? store : undefined;
        const worth = eaten.reduce((n, item) => n + worthOf(item), 0);
        // what only the reserves want rides along when the line goes on to a store
        const takes = this.sorted(items.filter((item) => eaten.includes(item) || (last && holds(last, item))));
        if (!best || worth > best.worth) best = { name: `train ${eaten[0]} ${mine.id}-${craft.id}`, quarters: [mine, craft, ...(last ? [last] : [])], items: takes, worth };
      }
      if (best) out.push(best);
    }
    return out.sort((a, b) => b.worth - a.worth);
  }

  /**
   * Between quarters of the city: a train where it spares the most carriers, whatever they do now. What counts is the
   * flow by the distance (hauls.ts); a store and the two quarters it trades the most with share one line, if there is a way.
   */
  shuttles(): Way[] {
    const { k } = this, { p } = k, { shuttleSpares, shuttleFar } = HABITS.lever;
    const joined = new Set((p.s.mono?.lines ?? []).flatMap((l) => {
      const of = l.orders.map((o) => p.s.mono!.stations.find((x) => x.id === o.station)?.of);
      return of.flatMap((a) => of.map((b) => `${a}>${b}`));
    }));
    const stop = (id: number) => {
      const q = p.at(id);
      return q && stationKindFor(p.rules, q) && !p.land.isOutpost(q) ? q : undefined;
    };
    /** Both ways between two quarters: what goes there, what comes back, and the carriers it takes. */
    const pairs = new Map<string, { a: Placed; b: Placed; go: Map<string, number>; back: Map<string, number>; goes: number; comes: number }>();
    for (const leg of k.hauls.legs()) {
      const a = stop(leg.from), b = stop(leg.to);
      if (!a || !b || a === b || joined.has(`${a.id}>${b.id}`) || dist(a, b) < shuttleFar) continue;
      const store = (q: Placed) => p.def(q.build).grows?.family === "store";
      // seen from the store, else from the older one
      const first = store(a) !== store(b) ? store(a) : a.id < b.id, [x, y] = first ? [a, b] : [b, a], key = `${x.id}-${y.id}`;
      const pair = pairs.get(key) ?? pairs.set(key, { a: x, b: y, go: new Map(), back: new Map(), goes: 0, comes: 0 }).get(key)!;
      for (const [id, n] of leg.items) (first ? pair.go : pair.back).set(id, n);
      pair[first ? "goes" : "comes"] += k.hauls.hands(leg);
    }
    // four goods each way at most: only what rides is spared to the carriers
    type Pair = typeof pairs extends Map<string, infer P> ? P : never;
    const spares = (x: Pair, go: string[], back: string[]) => x.goes * partOf(x.go, go) + x.comes * partOf(x.back, back);
    const out: Way[] = [], byStore = new Map<number, Pair[]>();
    for (const x of [...pairs.values()].sort((x, y) => y.goes + y.comes - x.goes - x.comes)) {
      (byStore.get(x.a.id) ?? byStore.set(x.a.id, []).get(x.a.id)!).push(x);
      const go = share(x.go), back = share(x.back), worth = spares(x, go, back);
      if (worth >= shuttleSpares) out.push(go.length ? { name: `${SHUTTLE} ${x.a.id}-${x.b.id}`, quarters: [x.a, x.b], items: go, backs: [back], worth } : { name: `${SHUTTLE} ${x.b.id}-${x.a.id}`, quarters: [x.b, x.a], items: back, worth });
    }
    for (const [x, y] of [...byStore.values()].filter((l) => l.length > 1)) {
      const both = new Map(x.go);
      for (const [id, n] of y.go) both.set(id, (both.get(id) ?? 0) + n);
      const go = share(both), backs = [share(x.back), share(y.back)], worth = spares(x, go, backs[0]) + spares(y, go, backs[1]);
      if (go.length && worth >= shuttleSpares) out.push({ name: `${SHUTTLE} ${x.a.id}-${x.b.id}-${y.b.id}`, quarters: [x.a, x.b, y.b], items: go, backs, worth });
    }
    return out.sort((x, y) => y.worth - x.worth);
  }

  /** What is worth doing for the trains now. */
  next(): Act[] {
    const { k } = this, { p } = k, set = p.rules.settings.mono;
    if (!HABITS.lever.trains || !set || p.s.age < HABITS.lever.trainFrom) return [];
    if (!this.open) {
      const gates = this.ways().length ? chain(p, set.needs) : null;
      return gates?.length ? [{ do: "study", gates }] : [];
    }
    const lines = p.s.mono?.lines ?? [], own = lines.filter((l) => !l.name.startsWith(SHUTTLE)).length;
    // the long line in hand first: half of it serves nothing
    if (k.memory.line) return p.travels ? this.fill() : [...this.lengthen(), ...this.fill()];
    return [...this.fill(), ...this.eat(), ...(own < HABITS.lever.trainLines ? this.lay(this.ways()) : []), ...(lines.length - own < HABITS.lever.shuttles ? this.lay(this.shuttles()) : [])];
  }

  /**
   * A mine far away, for what the age is late with and no deposit round the city holds: whatever the city makes it
   * from meanwhile (coal from wood) costs it more hands than a train.
   */
  afar(): { item: string; short: boolean; act: Act }[] {
    const { k } = this, { p } = k, set = p.rules.settings.mono, out: { item: string; short: boolean; act: Act }[] = [];
    if (!HABITS.lever.trains || !set || p.s.age < HABITS.lever.trainFrom) return out;
    for (const link of k.outlook?.links ?? []) {
      const { item } = link, short = link.have < SHORT * link.keep || !!k.outlook?.path.includes(item);
      if (link.have >= link.keep || p.have(item) >= HABITS.lever.trainStock) continue;
      const way = allWays(p.rules).find((w) => w.grow.age <= p.s.age && w.kind.near === "ore" && p.def(w.kind.gives!.work!.build).extractor?.item === item && gatesOf(p, w)?.length === 0);
      // one that digs it stands, or is on its way
      if (!way || p.quarters.of(way.grow.id).some((q) => p.quarters.count(q, way.kind.id) > 0 || p.quarters.aims.get(q.id)?.kind === way.kind.id)) continue;
      const seat = p.land.source(item, true);
      if (!seat || !p.land.beyond(seat)) continue;
      const gates = this.open ? null : chain(p, set.needs);
      if (gates?.length) out.push({ item, short, act: { do: "study", gates } });
      else if (this.open) out.push({ item, short, act: { ...p.quarters.place(way.grow, item, undefined, undefined, way.kind.id) as Pay, cost: p.quarters.afar?.price(way.grow, item) ?? [] } });
    }
    return out;
  }

  /** More posts where the train finds less than its load. */
  private fill(): Act[] {
    const { k } = this, { p } = k, out: Act[] = [];
    if (k.free() < HABITS.act.free) return out;
    for (const [id, items] of served(p.s)) {
      const q = p.at(id);
      if (!q || p.land.beyond(q)) continue;
      // each thing has its share of the posts, as it has its share of the wagons
      const least = Math.ceil(HABITS.lever.trainPosts / items.size), kinds = [...items].flatMap((item) => {
        const posts = p.parts(id).filter((x) => p.def(x.build).extractor?.item === item), empty = posts.reduce((n, x) => n + placesOf(p.def(x.build), x) - k.crew(x), 0);
        if (posts.reduce((n, x) => n + x.part!.n, 0) >= least || empty > 1 || p.have(item) >= HABITS.lever.trainStock) return [];
        return p.def(q.build).grows!.kinds.filter((x) => x.gives?.work && p.def(x.gives.work.build).extractor?.item === item);
      });
      if (!kinds.length) continue;
      // (a quarter with no room left for them is made larger)
      const act = p.quarters.within(q, kinds.map((x) => x.id)) ?? (q.rise || (q.level ?? 1) >= LEVELS ? null : p.quarters.level(q));
      if (act?.do === "pay") out.push(act);
    }
    return out;
  }

  /** One more workshop where the train goes away with what it brought. */
  private eat(): Act[] {
    const { p } = this.k, { mono } = p.s, out: Act[] = [];
    if (this.k.free() < HABITS.act.free) return out;
    for (const t of mono?.trains ?? []) {
      const line = mono!.lines.find((l) => l.id === t.line), stop = line && mono!.stations.find((x) => x.id === line.orders[1]?.station);
      // (a full wagon of one thing came back, whatever the others hold)
      const kept = [...new Set(t.cargo.map((x) => x.id))].filter((id) => t.cargo.reduce((n, x) => n + (x.id === id ? x.n : 0), 0) >= p.rules.settings.mono!.wagonCap);
      if (!stop || !kept.length || t.order !== 0 || t.waiting) continue;
      const q = p.at(stop.of), kinds = q && p.def(q.build).grows!.kinds.filter((x) => x.gives?.work && p.def(x.gives.work.build).workshop?.in.some((c) => kept.includes(c.id)) && p.quarters.count(q, x.id) > 0 && p.quarters.count(q, x.id) < HABITS.lever.trainShops);
      const act = q && kinds!.length ? p.quarters.within(q, kinds!.map((x) => x.id)) : null;
      if (act?.do === "pay") out.push(act);
    }
    return out;
  }

  /** The best line that finds a way. */
  private lay(ways: Way[]): Pay[] {
    const { p } = this.k;
    if (p.travels) return [];
    for (const way of ways) {
      const had = this.plans.get(way.name);
      let plan = had && p.s.time - had.at < (typeof had.plan === "string" ? AGAIN : PLANNED) ? had.plan : undefined;
      if (!plan) {
        // a search takes long: one at each look, the others later
        if (this.searched === p.s.time) break;
        this.searched = p.s.time;
        // the store is a comfort: without a way there the line stops at the workshops
        plan = planTrain(p.s, p.rules, p.world.view, way.quarters);
        if (typeof plan === "string" && way.quarters.length > 2) plan = planTrain(p.s, p.rules, p.world.view, way.quarters.slice(0, 2));
        this.plans.set(way.name, { at: p.s.time, plan });
        if (typeof plan === "string") p.note?.(`${way.name}: ${plan}`);
      }
      if (typeof plan === "string") continue;
      // dearer than what the reserves can hold at once: bit by bit
      if (plan.cost.some((c) => c.n > BIT)) {
        const { ops, prices, stations, depot } = plan, before = p.s.mono?.stations.map((x) => x.id) ?? [];
        this.plans.delete(way.name);
        this.k.memory.line = { name: way.name, items: way.items, backs: way.backs, ops, prices, done: 0, planned: [...stations, depot], got: [], before };
        return this.lengthen();
      }
      const wagons = Math.min(HABITS.lever.wagons, p.rules.settings.mono!.maxWagons);
      return [{ do: "pay", sort: "street", what: way.name, cost: bill([plan.cost, 1], [trainCost(p.rules, wagons), 1]), order: true, run: () => done(this.build(way, wagons)) }];
    }
    return [];
  }

  /** The next bit of the long line, as much as `BIT` pieces pay; with the last one its train. */
  private lengthen(): Pay[] {
    const { memory } = this.k, { p } = this.k, line = memory.line!, wagons = Math.min(HABITS.lever.wagons, p.rules.settings.mono!.maxWagons);
    let to = line.done, cost: Stack[] = [];
    while (to < line.ops.length) {
      const more = bill([cost, 1], [line.prices[to], 1]);
      if (to > line.done && more.some((c) => c.n > BIT)) break;
      cost = more, to++;
    }
    const last = to >= line.ops.length;
    if (last) cost = bill([cost, 1], [trainCost(p.rules, wagons), 1]);
    const run = () => {
      if (memory.line !== line) return false;
      const send = (op: MonoOp) => {
        const no = p.send({ type: "mono", ...op }).find((e) => e.type === "refused");
        if (no?.type === "refused") p.note?.(`${line.name}: ${op.op} ${no.reason}`);
        return !no;
      };
      // the numbers of the stations are not those of the plan: the city built other things meanwhile
      const own = (id?: number) => id === undefined ? undefined : line.got[line.planned.indexOf(id)] ?? id;
      let ok = true;
      while (ok && line.done < to) {
        const op = line.ops[line.done];
        ok = send(op.op === "track" ? { ...op, steps: op.steps.map((x) => x.tile.station === undefined ? x : { ...x, tile: { ...x.tile, station: own(x.tile.station) } }) } : op);
        if (ok && op.op !== "track") line.got.push(p.s.mono!.stations.at(-1)!.id);
        if (ok) line.done++;
      }
      if (ok && last) {
        const stops = line.got.slice(0, -1);
        ok = send({ op: "newLine", name: line.name.slice(0, 24), orders: this.orders(stops, line) }) && send({ op: "train", depot: line.got.at(-1)!, wagons, line: p.s.mono!.lines.at(-1)!.id });
      }
      // the ground is no more as it was: all is taken back, and drawn anew later
      if (!ok) this.undo(new Set(line.before)), this.plans.set(line.name, { at: p.s.time, plan: "taken back" });
      if (!ok || last) memory.line = undefined;
      return ok;
    };
    return [{ do: "pay", sort: "street", what: `${line.name}, ${line.done}/${line.ops.length}`, cost, order: true, run: () => done(run()) }];
  }

  /** What the train does at each stop. */
  private orders = (stations: number[], way: { items: string[]; backs?: string[][] }): MonoOrder[] =>
    stations.map((station, i): MonoOrder => i ? { station, take: way.backs?.[i - 1]?.length ? way.backs[i - 1] : "none", drop: true, until: "done" } : { station, take: way.items, drop: !!way.backs?.some((x) => x.length), until: "time", seconds: LOADS });

  /** Lays it, with the city as it stands now. */
  private build(way: Way, wagons: number): boolean {
    const { p } = this.k, held = this.plans.get(way.name)?.plan;
    if (!held || typeof held === "string") return false;
    this.plans.delete(way.name);
    let ok = true;
    const send = (op: MonoOp) => {
      const no = ok && p.send({ type: "mono", ...op }).find((e) => e.type === "refused");
      if (no && no.type === "refused") ok = false, p.note?.(`${way.name}: ${op.op} ${no.reason}`);
    };
    const before = new Set(p.s.mono?.stations.map((x) => x.id));
    // the ground may have changed since it was drawn: drawn again when it did
    const plan = planTrain(p.s, p.rules, p.world.view, way.quarters.slice(0, held.stations.length));
    if (typeof plan === "string") return false;
    plan.ops.forEach(send);
    const orders = this.orders(plan.stations, way);
    send({ op: "newLine", name: way.name.slice(0, 24), orders });
    if (ok) send({ op: "train", depot: plan.depot, wagons, line: p.s.mono!.lines.at(-1)!.id });
    // half a line serves nothing: its price comes back
    if (!ok) this.undo(before);
    return ok;
  }

  private undo(before: Set<number>): void {
    const { p } = this.k, { mono } = p.s;
    if (!mono) return;
    const line = mono.lines.at(-1);
    if (line && !mono.trains.some((t) => t.line === line.id)) p.send({ type: "mono", op: "removeLine", id: line.id });
    const mine = mono.stations.filter((x) => !before.has(x.id)), joined = new Set<string>(), open = Object.keys(mono.track).filter((k) => mine.some((x) => x.id === mono.track[k].station));
    for (const k of open) {
      if (joined.has(k)) continue;
      joined.add(k);
      const [x, y] = k.split(",").map(Number);
      ESWN.forEach(([dx, dy], side) => mono.track[k].links & (1 << side) && open.push(`${x + dx},${y + dy}`));
    }
    const tiles = [...joined].filter((k) => mono.track[k] && mono.track[k].station === undefined);
    if (tiles.length) p.send({ type: "mono", op: "erase", tiles });
    for (const x of mine) p.send({ type: "mono", op: "removeStation", id: x.id });
  }
}
