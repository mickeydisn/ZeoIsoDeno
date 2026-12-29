/** Who works where: the people shared between the trades and the carriers, from the work left and the last review. */
import { linkedIn, pileLimit } from "../limits.ts";
import { placesOf, wantedOf } from "../conf.ts";
import { tableBuilds } from "../tableWork.ts";
import type { Placed } from "../types.ts";
import { missingInput } from "../workshops.ts";
import { upstream } from "./chain.ts";
import { feeds, stretches, supplied } from "./daily.ts";
import { HABITS } from "./habits.ts";
import { outs } from "./plan.ts";
import { tradeOf } from "./quarters.ts";
import type { Brain } from "./brain.ts";

export class Crews {
  staffed = -1e9;
  /** Carriers wanted for each workshop. */
  porters = HABITS.porters;
  /** The trades that made enough: one worker less. */
  private eased = new Set<string>();
  constructor(private b: Brain) {}

  /** The settings until the next review, from the needs of the last one. */
  review(): void {
    const { p } = this.b, needs = this.b.daily.note.needs;
    // workshops that wait for what the reserves hold want carriers; carriers that wait want none more
    const unserved = needs.reduce((n, x) => n + (x.kind === "full" || (x.kind === "input" && p.stored(x.item!) > 20) ? x.share : 0), 0), idle = needs.find((x) => x.kind === "carriers")?.share ?? 0;
    if (Math.abs(unserved - idle) > 0.01) this.porters = Math.min(HABITS.portersMost, Math.max(HABITS.portersLeast, this.porters + (unserved > idle ? 0.1 : -0.1)));
    this.ease();
  }

  ease(): void {
    this.eased = new Set(this.b.daily.note.needs.flatMap((x) => x.kind === "glut" ? [x.trade!] : []));
  }

  /** Do many carriers find nothing to carry? */
  unladen(): boolean {
    const { p } = this.b, ids = new Set(p.role("relay").map((q) => q.id)), all = p.s.citizens.filter((z) => z.job !== null && ids.has(z.job));
    return all.filter((z) => z.why?.code === "nothing_to_carry").length > HABITS.unladen * all.length;
  }

  /** Minutes in which the city can do its whole bill. */
  horizon() {
    const hands = Math.max(1, this.b.people() * 0.7);
    return Math.max(this.b.free() > 2 ? 1.5 : 3, 1.3 * [...this.b.bill.minutes.values()].reduce((n, m) => n + m, 0) / hands);
  }

  /** Shares the people between the trades, from the minutes of work each has left. */
  staff() {
    const { p } = this.b, T = this.horizon();
    // the settings below change neither the paths nor the buildings: who is linked to whom is worked out once
    const linked = linkedIn(p.s, p.rules);
    const wanted = this.b.lack.split(": ")[1], larder = this.b.daily.larder();
    // the food posts are manned as long as the reserves alone do not hold the days wanted
    const short = larder.share > 0 || larder.later || (larder.stock < larder.mouths * HABITS.foodDays && larder.made < HABITS.foodOver * larder.mouths * HABITS.foodEach);
    // what the sites waited for since the last review is made by all the hands that fit, as what the first wish lacks
    const waited = [wanted, ...this.b.daily.note.needs.flatMap((n) => n.kind === "site" ? n.item! : []), ...upstream(this.b), ...this.b.outlook?.path ?? []].filter(Boolean);
    this.staffed = p.s.time;
    /** What the reserves may hold of it: one stack for each building that makes it, a few when the age waits for more than that (forecast.ts). */
    const slow = new Map(this.b.outlook?.links.filter((l) => l.minutes > this.b.outlook!.best).map((l) => [l.item, l.need]));
    const kept = (id: string) => {
      const pile = pileLimit(p.s, p.rules, id, linked);
      return Math.max(pile, Math.min(HABITS.slowPiles * pile, Math.ceil(slow.get(id) ?? 0)));
    };
    const idle = this.b.free();
    const byTrade = new Map<string, Placed[]>();
    for (const q of p.s.placed) {
      const def = p.def(q.build), t = tradeOf(def);
      if (q.built && (def.workshop || def.extractor)) (byTrade.get(t) ?? byTrade.set(t, []).get(t)!).push(q);
    }
    for (const [trade, list] of byTrade) {
      const def = p.def(list[0].build), table = !!def.tableOf, minutes = this.b.bill.minutes.get(trade) ?? 0;
      const item = def.extractor?.item ?? def.workshop!.out[0].id, stock = p.have(item);
      const near = list.filter((q) => !p.land.isOutpost(q));
      const base = !table && ["wood", "stone", "fiber", "meat", "root", "plank", "cutstone", "rope"].includes(item) && this.b.low(item);
      let rest = Math.max(minutes / T, minutes > 0 || base ? 0.5 : 0);
      // what the first wish waits for is made by all the hands that fit
      const first = list.some((q) => tableBuilds(p.rules, q).concat(def).some((b) => waited.some((id) => outs(b, id) > 0)));
      if (first) rest = Math.max(rest, table ? 1 : 3);
      // what the land gives and the reserves lack: everybody who has nothing else to do
      if (def.extractor && rest > 0 && this.b.low(item)) rest = Math.max(rest, near.reduce((n, q) => n + this.b.crew(q), 0) + this.b.free() - HABITS.free);
      // the food would not last: every post that brings some is taken, by those with nothing better to do first
      // (one that stops for enough stock is let go while no hunger is foreseen)
      const feed = short && !table && (feeds(p.rules, def) || stretches(p.rules, def)) && supplied(p, def) && !(this.eased.has(trade) && !larder.share && !larder.later);
      if (feed) rest = Math.max(rest, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0));
      // a crowd with nothing to do: every place of what the age still asks for
      if (idle >= HABITS.crowd && !table && minutes > 0 && !this.eased.has(trade)) rest = Math.max(rest, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0));
      // yesterday it had made enough: hands for the others
      if (this.eased.has(trade) && !feed && !first && !this.b.low(item)) rest = Math.min(rest, Math.max(0.5, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0) - 1));
      const priority = feed || first || (!table && stock < 12 && minutes > 0) || item === "wood" ? 2 : 1;
      for (const q of list) {
        // nothing left to take about it: one person stays to see it, the others go where they are of use
        const far = p.land.isOutpost(q), places = q.empty === "plants_gone" ? 1 : placesOf(p.def(q.build), q);
        let crew = far ? (minutes > 0 || p.stored(item, p.depots(q, 20)) < 150 ? places : 0) : Math.min(places, Math.max(0, Math.ceil(rest - 0.15)));
        rest -= crew;
        // nobody asked for it, but it has what it needs: it goes on, up to a small stock
        if (!crew && !far && !table && stock < 30 + 10 * this.b.age && (def.workshop?.in ?? []).every((c) => p.have(c.id) > 40)) crew = 1;
        // the first wish waits for what this one eats, and there is enough of what it makes: it stops
        if (crew && !far && !table && wanted && def.workshop?.in.some((c) => c.id === wanted) && stock >= (this.b.bill.need.get(item) ?? 0) + stock / 2) crew = 0;
        const set: Record<string, unknown> = {};
        // one stack for each building that makes it, more only while a price waited for asks for it all at once
        const limit = Math.max(...(table ? tableBuilds(p.rules, q).map((b) => b.workshop!.out[0].id) : [item]).map((id) =>
          Math.max(kept(id), Math.ceil(this.b.asked.reduce((n, c) => n + (c.id === id ? c.n : 0), 0)))));
        if (q.conf?.stopAt !== limit) set.stopAt = limit;
        if (!!q.conf?.off !== (crew === 0)) set.off = crew === 0;
        if (crew && (q.conf?.crew ?? -1) !== crew) set.crew = crew;
        if (crew && (q.conf?.priority ?? 1) !== priority) set.priority = priority;
        if (table) {
          const open = tableBuilds(p.rules, q).map((b) => b.id.slice(trade.length + 1));
          const want = [...this.b.bill.recipes.get(trade) ?? []].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => open.includes(id)).slice(0, 3);
          if (want.length && JSON.stringify([...want].sort()) !== JSON.stringify([...q.conf?.recipes ?? []].sort())) set.recipes = want;
        }
        if (Object.keys(set).length) p.send({ type: "configure", id: q.id, set });
      }
    }
    // the nurseries of what lacks are served first
    for (const q of p.s.placed) {
      const def = p.def(q.build), item = q.built && def.planter && this.b.grown(def);
      const priority = item && this.b.low(item) ? 2 : 1;
      if (item && (q.conf?.priority ?? 1) !== priority) p.send({ type: "configure", id: q.id, set: { priority } });
      // a full grove keeps one planter
      if (item && q.part && priority === 1 && wantedOf(def, q) > 1 && p.s.citizens.some((z) => z.job === q.id && z.why?.code === "grove_full")) p.send({ type: "configure", id: q.id, set: { crew: 1 } });
      else if (item && q.part && priority === 2 && q.conf?.crew === 1) p.send({ type: "configure", id: q.id, set: { crew: placesOf(def, q) } });
    }
    this.rest();
  }

  /** Carriers that had nothing to carry at the last review leave some of their places, and take them back after. */
  private rest(): void {
    const { p } = this.b, idle = this.b.daily.note.needs.find((n) => n.kind === "carriers")?.share ?? 0;
    const kept = idle > 0.12 ? 0.6 : idle > 0.06 ? 0.75 : 1;
    for (const q of p.role("relay")) {
      const def = p.def(q.build);
      if (!q.built || def.carry || p.land.isOutpost(q)) continue;
      const places = placesOf(def, q), crew = Math.ceil(places * kept);
      if (wantedOf(def, q) !== crew) p.send({ type: "configure", id: q.id, set: { crew } });
    }
  }

  /** People at a workshop that lacks what the reserves hold: too few carriers. */
  starved = () => this.b.p.s.citizens.filter((z) => {
    const q = z.job !== null && z.why && ["input_empty", "reserve_not_linked"].includes(z.why.code) ? this.b.p.s.placed.find((x) => x.id === z.job) : undefined;
    const w = q && this.b.p.def(q.build).workshop, no = w && missingInput(q!, w);
    return !!no && this.b.p.stored(no) > 20;
  }).length;

  atWork = (q: Placed) => this.b.p.s.citizens.filter((z) => z.job === q.id && !z.why).length;
}
