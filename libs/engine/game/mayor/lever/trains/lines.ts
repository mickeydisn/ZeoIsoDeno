/** The lines from a mine to those who eat what it digs, and what they carry as the city changes. */
import { kindOf, served, share, type Way } from "./common.ts";
import { roomFor } from "../../../machines/beltEnds.ts";
import { stationKindFor } from "../../../mono/look.ts";
import { type MonoOrder, SLOTS } from "../../../mono/types.ts";
import type { Placed } from "../../../types.ts";
import { HABITS } from "../../know/habits.ts";
import type { Knowledge } from "../../know/knowledge.ts";
import { dist } from "../../../common.ts";

export abstract class Lines {
  protected tuned = 0;

  constructor(protected k: Knowledge) {}

  protected get open(): boolean {
    const { p } = this.k, set = p.rules.settings.mono;
    return !!set && p.s.unlocks.includes(set.needs);
  }

  /** What is dug in this quarter now. */
  protected dug = (mine: Placed): string[] => [...new Set(this.k.p.parts(mine.id).flatMap((x) => x.built ? this.k.p.def(x.build).extractor?.item ?? [] : []))];

  /** Does the city want this of a mine? While it keeps less of it than it may (know/keep.ts): the ores at once, the rest once a train runs. */
  protected wanted(mine: Placed, item: string, running: boolean): boolean {
    const { k } = this;
    return k.p.land.beyond(mine) || (!k.full(item) && (item.endsWith("_ore") || (running && k.bill.need.has(item))));
  }

  /** The wagons of these goods: more for what the reserves are shortest of. Whole steps, so that a line is not changed for a few pieces. */
  protected sorted = (items: string[]): string[] => share(items.map((item): [string, number] => {
    const { k } = this, want = Math.max(k.bill.need.get(item) ?? 0, k.keep(item));
    return [item, 1 + Math.round(2 * Math.max(0, 1 - k.p.have(item) / want))];
  }));

  /**
   * What the lines of the mayor carry, looked at again as the city changes: the new posts of a mine, what lacks now,
   * what the carriers still take by hand between two stops. A good that is carried is dropped only once there is plenty.
   */
  retune(): void {
    const { k } = this, { p } = k;
    if (!HABITS.lever.trains || !p.s.mono?.lines.length || p.s.time - this.tuned < HABITS.trains.tuned) return;
    this.tuned = p.s.time;
    const legs = k.hauls.legs(), same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
    for (const line of p.s.mono.lines) {
      const of = line.orders.map((o) => p.s.mono!.stations.find((x) => x.id === o.station)?.of), first = p.at(of[0]);
      if (!first || of.length < 2) continue;
      let orders: MonoOrder[] | undefined;
      const named = (i: number) => Array.isArray(line.orders[i].take) ? line.orders[i].take as string[] : [];
      const kind = kindOf(line.name);
      if (kind === "train") {
        const takes = this.sorted(this.dug(first).filter((item) => p.land.beyond(first) || this.wanted(first, item, true) || (named(0).includes(item) && !k.full(item))));
        this.keepRoom(line.id, line.orders);
        if (takes.length && !same(takes, named(0))) orders = line.orders.map((o, i) => i ? o : { ...o, take: takes });
      } else if (kind === "shuttle") {
        // (what rides already is no longer seen on foot: it keeps its wagon)
        const more = (i: number, to: (number | undefined)[]) => {
          const flow = new Map<string, number>(), had = [...new Set(named(i))];
          for (const leg of legs) if (leg.from === of[i] && to.includes(leg.to)) for (const [id, n] of leg.items) if (!had.includes(id) && n >= HABITS.trains.worthy) flow.set(id, (flow.get(id) ?? 0) + n);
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

  /**
   * A load that no stop of its line can leave is not in the city yet, however much of it there is: the reserve where
   * the line ends is kept for what it brings, and takes it as the other goods are used up (stacks chosen: left alone).
   */
  private keepRoom(id: number, orders: MonoOrder[]): void {
    const { p } = this.k, mono = p.s.mono!, full = p.rules.settings.mono!.wagonCap, brought = orders[0].take;
    if (!Array.isArray(brought)) return;
    const ends = orders.flatMap((o) => o.drop ? p.at(mono.stations.find((x) => x.id === o.station)?.of) ?? [] : []);
    const takes = (q: Placed, item: string) => [q, ...p.parts(q.id)].reduce((n, x) => n + (x.built ? Math.max(0, roomFor(p.s, p.rules, x, item)) : 0), 0) >= full;
    const aboard = (item: string) => mono.trains.reduce((n, t) => n + (t.line === id ? t.cargo.reduce((m, c) => m + (c.id === item ? c.n : 0), 0) : 0), 0);
    const stuck = brought.some((item) => aboard(item) >= full && !ends.some((q) => takes(q, item)));
    const store = stuck && ends.find((q) => p.def(q.build).role === "depot" && !q.conf?.stacks);
    if (store) p.send({ type: "configure", id: store.id, set: { only: [...new Set(brought)] } });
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
          if (takes.length) out.push({ kind: "train", name: `train ${takes[0]} ${mine.id}-${store.id}`, quarters: [mine, store], items: takes, worth: HABITS.trains.hamlet * (2000 - dist(mine, store)) * (new Set(takes).size + 3) / 4 });
        }
        continue;
      }
      for (const craft of crafts) {
        const far = dist(mine, craft);
        if (far < HABITS.lever.trainFar) continue;
        const worthOf = (item: string) => eats(craft, item) * far * (item.endsWith("_ore") ? 1 : item === "coal" ? HABITS.trains.fuel : HABITS.trains.rough), eaten = items.filter((item) => worthOf(item) > 0).sort((a, b) => worthOf(b) - worthOf(a));
        if (!eaten.length) continue;
        const store = stores.filter((q) => holds(q, eaten[0])).sort((a, b) => dist(a, craft) - dist(b, craft))[0], last = store && dist(store, craft) < HABITS.lever.trainFar * 2 ? store : undefined;
        const worth = eaten.reduce((n, item) => n + worthOf(item), 0);
        // what only the reserves want rides along when the line goes on to a store
        const takes = this.sorted(items.filter((item) => eaten.includes(item) || (last && holds(last, item))));
        if (!best || worth > best.worth) best = { kind: "train", name: `train ${eaten[0]} ${mine.id}-${craft.id}`, quarters: [mine, craft, ...(last ? [last] : [])], items: takes, worth };
      }
      if (best) out.push(best);
    }
    return out.sort((a, b) => b.worth - a.worth);
  }
}
