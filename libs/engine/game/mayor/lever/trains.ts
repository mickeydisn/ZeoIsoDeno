/**
 * The trains: from a mine to the workshops that eat what it digs, then to the store near by, which takes the rest. One
 * line and one train for each such mine, the one that spares the most steps first. Then the mine gets the posts and
 * the people that fill the train (act/crews.ts asks `served`). A train takes four goods at most: which ones, and how
 * many wagons for each, is decided when the line is laid (`share`) and looked at again as the needs change (`retune`).
 */
import { kindOf, served } from "./trains/common.ts";
import { Lay } from "./trains/lay.ts";
export { served, share } from "./trains/common.ts";
import { placesOf } from "../../conf.ts";
import type { Act, Pay } from "../act/option.ts";
import { HABITS } from "../know/habits.ts";
import { allWays, chain, gatesOf } from "../place/gates.ts";

export class Trains extends Lay {
  /** What is worth doing for the trains now. */
  next(): Act[] {
    const { k } = this, { p } = k, set = p.rules.settings.mono;
    if (!HABITS.lever.trains || !set || p.s.age < HABITS.lever.trainFrom) return [];
    if (!this.open) {
      const gates = this.ways().length ? chain(p, set.needs) : null;
      return gates?.length ? [{ do: "study", gates }] : [];
    }
    if (k.memory.left.length) this.sweep();
    // a line of comfort in hand, which may wait for what the far mine alone can give: the mine comes first
    const cut = this.stranded(), held = k.memory.line;
    if (cut && held && kindOf(held.name) !== "train" && !p.travels) this.undo(new Set(held.before)), k.memory.line = undefined;
    const lines = p.s.mono?.lines ?? [], own = lines.filter((l) => kindOf(l.name) !== "shuttle" && !l.trade).length;
    // the long line in hand first: half of it serves nothing
    if (k.memory.line) return p.travels ? this.fill() : [...this.lengthen(), ...this.fill()];
    return [...this.fill(), ...this.eat(), ...(own < HABITS.lever.trainLines ? this.lay(this.ways()) : []), ...this.refit(),
      ...(!cut && lines.length - own < HABITS.lever.shuttles ? [...this.lay([...this.shuttles(), ...this.routes()].sort((a, b) => b.worth - a.worth)), ...this.sizes()] : [])];
  }

  /** Is a mine far away still without its train, with a way not yet found shut? */
  stranded(): boolean {
    const { p } = this.k;
    return this.open && this.ways().some((w) => p.land.beyond(w.quarters[0]) && !String(this.plans.get(w.name)?.plan).startsWith("line"));
  }

  /**
   * A mine far away, for what the age is late with and no deposit round the city holds: whatever the city makes it
   * from meanwhile (coal from wood) costs it more hands than a train.
   */
  afar(): { item: string; short: boolean; act: Act }[] {
    const { k } = this, { p } = k, set = p.rules.settings.mono, out: { item: string; short: boolean; act: Act }[] = [];
    if (!HABITS.lever.trains || !set || p.s.age < HABITS.lever.trainFrom) return out;
    for (const link of k.outlook?.links ?? []) {
      const { item } = link, short = link.have < HABITS.trains.short * link.keep || !!k.outlook?.path.includes(item);
      if (link.have >= link.keep || k.full(item)) continue;
      const way = allWays(p.rules).find((w) => w.grow.age <= p.s.age && w.kind.near === "ore" && p.def(w.kind.gives!.work!.build).extractor?.item === item && gatesOf(p, w)?.length === 0);
      // one that digs it stands with room, or is on its way
      if (!way || p.quarters.of(way.grow.id).some((q) => p.quarters.enough(q, way.kind.id))) continue;
      const seat = p.land.source(item, true);
      if (!seat || !p.land.beyond(seat)) continue;
      const gates = this.open ? null : chain(p, set.needs);
      if (gates?.length) out.push({ item, short, act: { do: "study", gates } });
      else if (this.open) out.push({ item, short, act: { ...p.quarters.place(way.grow, item) as Pay, cost: p.quarters.afar?.price(way.grow, item) ?? [] } });
    }
    return out;
  }

  /** More posts where the train finds less than its load. */
  protected fill(): Act[] {
    const { k } = this, { p } = k, out: Act[] = [];
    if (k.free() < HABITS.act.free) return out;
    for (const [id, items] of served(p.s)) {
      const q = p.at(id);
      if (!q || p.land.beyond(q)) continue;
      // each thing has its share of the posts, as it has its share of the wagons
      const least = Math.ceil(HABITS.lever.trainPosts / items.size), kinds = [...items].flatMap((item) => {
        const posts = p.parts(id).filter((x) => p.def(x.build).extractor?.item === item), empty = posts.reduce((n, x) => n + placesOf(p.def(x.build), x) - k.crew(x), 0);
        if (posts.reduce((n, x) => n + x.part!.n, 0) >= least || empty > 1 || k.full(item)) return [];
        return p.def(q.build).grows!.kinds.filter((x) => x.gives?.work && p.def(x.gives.work.build).extractor?.item === item);
      });
      if (!kinds.length) continue;
      // (a quarter with no room left for them is made larger)
      const act = p.quarters.within(q, kinds.map((x) => x.id)) ?? (q.rise || (q.level ?? 1) >= HABITS.trains.levels ? null : p.quarters.level(q));
      if (act?.do === "pay") out.push(act);
    }
    return out;
  }

  /** One more workshop where the train goes away with what it brought. */
  protected eat(): Act[] {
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
}
