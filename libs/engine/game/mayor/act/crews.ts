/** Who works where: the people shared between the trades and the carriers, from the work left and the last review. */
import { linkedIn, pileLimit } from "../../goods/limits.ts";
import { stacksTotal } from "../../goods/stacks.ts";
import { placesOf, wantedOf } from "../../conf.ts";
import { carryOf } from "../../research/effects.ts";
import { tableBuilds } from "../../work/tableWork.ts";
import type { Placed } from "../../types.ts";
import { gone, upstream, spent } from "../know/chain.ts";
import { isLarder } from "../know/dry.ts";
import { feeds, stretches, supplied } from "../know/daily.ts";
import { HABITS } from "../know/habits.ts";
import { outs } from "../../rules/lookup.ts";
import { served } from "../lever/trains.ts";
import { tradeOf } from "../place/gates.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { dist } from "../../common.ts";

/** People of a town so small that a crew too many holds it back; a larger one has its free hands. */
export const SMALL = 60;
/** A pile this near a post is where those who work there put down what they take; nearer the camp than the other it is the city's. */
const BESIDE = 14, DOWNTOWN = 30;
/** Seeds the fields find in the reserves before anything else is made of them. */
const SEEDS = 15;
/** Those who stand at a post with nothing to do there. */
const STANDS = new Set(["input_empty", "output_full", "enough_stock", "plants_regrow", "no_seed", "grove_full", "nothing_to_carry"]);
/** Weight of one look at them among the last ones, and seconds a post stays without those it had no work for. */
const LOOK = 0.15;

export class Crews {
  staffed = -1e9;
  /** The trades that made enough: one worker less. */
  private eased = new Set<string>();
  /** What was wanted at each building at the last reviews. */
  private asked = new Map<number, { at: number; crew: number }[]>();
  /** When the loads of each post were last called in. */
  private calls = new Map<number, number>();
  /** How many stood at each post with nothing to do, on the whole lately, and the crew it had work for. */
  private stood = new Map<number, { mean: number; crew: number; until: number }>();
  /** The people at each post at the last look, and those who only stand there. */
  private here = new Map<number, { all: number; idle: number }>();
  /** Since when nobody has worked at each workshop, and until when it is closed for it. */
  private halts = new Map<number, { since: number; until: number }>();
  constructor(private b: Knowledge) {}

  /** No more people at a post than it has work for: those who only stand there go where a place is empty, and come back later to see. */
  private busy(q: Placed, crew: number, here: { all: number; idle: number }): number {
    const now = this.b.p.s.time, x = this.stood.get(q.id) ?? { mean: 0, crew: 0, until: -1 };
    this.stood.set(q.id, x);
    x.mean += LOOK * (here.idle - x.mean);
    if (here.all > 1 && x.mean >= 0.8) [x.crew, x.until, x.mean] = [Math.max(1, here.all - Math.max(1, Math.round(x.mean))), now + HABITS.act.spared, 0];
    return now < x.until ? Math.min(crew, x.crew) : crew;
  }

  /** Did all its people only wait for a whole day? Said to the council with what they waited for. */
  private halted(q: Placed, here?: { all: number; idle: number }): boolean {
    const now = this.b.p.s.time, x = this.halts.get(q.id), { unsure } = this.b.daily.note;
    if (x && now < x.until) return true;
    if (!here?.all || here.idle < here.all || q.enough) return this.halts.delete(q.id), false;
    if (!x || x.until > 0) return this.halts.set(q.id, { since: now, until: 0 }), false;
    if (now - x.since < HABITS.act.halted) return false;
    unsure[`arrêt ${q.id}`] = `${this.b.p.def(q.build).name} arrêté : rien fait depuis longtemps (${this.b.p.crew(q.id)[0]?.why?.code ?? "?"})`;
    return x.until = now + HABITS.act.haltedFor, true;
  }

  /** The settings until the next review, from the needs of the last one. */
  review(): void {
    const { p } = this.b, needs = this.b.daily.note.needs;
    // workshops that wait for what the reserves hold want carriers; carriers that wait want none more
    const unserved = needs.reduce((n, x) => n + (x.kind === "full" || (x.kind === "input" && p.stored(x.item!) > 20) ? x.share : 0), 0), idle = needs.find((x) => x.kind === "carriers")?.share ?? 0;
    if (Math.abs(unserved - idle) > 0.01) this.b.porters = Math.min(HABITS.act.portersMost, Math.max(HABITS.act.portersLeast, this.b.porters + (unserved > idle ? 0.1 : -0.1)));
    this.ease();
  }

  ease(): void {
    this.eased = new Set(this.b.daily.note.needs.flatMap((x) => x.kind === "glut" ? [x.trade!] : []));
  }

  /** Minutes in which the city can do its whole bill. */
  horizon() {
    const hands = Math.max(1, this.b.people() * 0.7);
    return Math.max(this.b.free() > 2 ? 1.5 : 3, 1.3 * [...this.b.bill.minutes.values()].reduce((n, m) => n + m, 0) / hands);
  }

  /**
   * A crew is cut only once it has been too big for a while: somebody sent away brings nothing of what he had begun,
   * and a far post needs minutes for one load. More people come at once.
   */
  private steady(id: number, crew: number): number {
    const now = this.b.p.s.time, list = (this.asked.get(id) ?? []).filter((x) => now - x.at < (this.b.free() > HABITS.act.free ? HABITS.act.steady : HABITS.act.steadyBusy));
    list.push({ at: now, crew });
    this.asked.set(id, list);
    return Math.max(...list.map((x) => x.crew));
  }

  /**
   * Somebody who picks comes back only with a full load, up to a quarter of an hour of work once the loads are large.
   * When the reserves are empty, those who hold something are told to leave: they bring it first, and by the next look
   * (they are on their way) their places are given back to them.
   */
  private called(q: Placed): boolean {
    const now = this.b.p.s.time, out = this.b.p.crew(q.id).filter((z) => z.phase !== "toDepot" && z.phase !== "drop");
    if (now - (this.calls.get(q.id) ?? -1e9) < HABITS.act.callAgain || out.reduce((n, z) => n + (z.carry?.n ?? 0), 0) < Math.max(HABITS.act.callFor, carryOf(this.b.p.s, this.b.p.rules) * HABITS.act.called * out.length)) return false;
    this.calls.set(q.id, now);
    return true;
  }

  /** The piles beside those who dig or pick keep their places for what is taken there: the goods of the city go home. */
  private piles() {
    const { p } = this.b;
    for (const d of p.s.placed) {
      const def = p.def(d.build), total = stacksTotal(def, d);
      if (d.build !== "woodpile" || !d.built || total < 2 || isLarder(d) || dist(d, p.land.camp) < DOWNTOWN) continue;
      const dug = new Map<string, number>();
      for (const q of p.s.placed) {
        const item = p.def(q.build).extractor?.item;
        if (item && q.built && !gone(p, q) && dist(q, d) < BESIDE) dug.set(item, (dug.get(item) ?? 0) + placesOf(p.def(q.build), q));
      }
      if (!dug.size) continue;
      const items = [...dug].sort((a, b) => b[1] - a[1]).slice(0, total).map(([id]) => id), stacks = Object.fromEntries(items.map((id) => [id, 1]));
      // one stack for the meal that lies there, the others for what most people take
      const meal = items.length < total && d.store.filter((x) => p.rules.settings.foods?.includes(x.id) && !stacks[x.id]).sort((a, b) => b.n - a.n)[0];
      if (meal) stacks[meal.id] = 1;
      for (let i = 0, left = total - Object.keys(stacks).length; left > 0; i++, left--) stacks[items[i % items.length]]++;
      const had = Object.keys(d.conf?.stacks ?? {});
      if (had.length !== Object.keys(stacks).length || had.some((id) => !stacks[id])) p.send({ type: "configure", id: d.id, set: { stacks } });
    }
  }

  /** Shares the people between the trades, from the minutes of work each has left. */
  staff() {
    const { p } = this.b, T = this.horizon();
    // the settings below change neither the paths nor the buildings: who is linked to whom is worked out once
    const linked = linkedIn(p.s, p.rules);
    const wanted = this.b.lacking?.item, larder = this.b.daily.larder();
    const byHand = !!wanted && !!this.b.lacking?.hand;
    // the food posts are manned as long as the reserves alone do not hold the days wanted
    const short = larder.share > 0 || larder.later || (larder.stock < larder.mouths * HABITS.know.foodDays && larder.made < HABITS.act.foodOver * larder.mouths * HABITS.know.foodEach);
    // what the sites waited for since the last review is made by all the hands that fit, as what the first wish lacks
    const waited = [wanted, ...this.b.daily.note.needs.flatMap((n) => n.kind === "site" ? n.item! : []), ...upstream(this.b), ...this.b.outlook?.path ?? []].filter((id): id is string => !!id);
    this.staffed = p.s.time;
    this.piles();
    /** What the reserves may hold of it: one stack for each building that makes it, a few when the age waits for more than that (forecast.ts). */
    const slow = new Map(this.b.outlook?.links.filter((l) => l.minutes > this.b.outlook!.best).map((l) => [l.item, l.need]));
    const kept = (id: string) => {
      const pile = pileLimit(p.s, p.rules, id, linked);
      return Math.max(pile, Math.min(HABITS.act.slowPiles * pile, Math.ceil(Math.max(slow.get(id) ?? 0, this.b.outlook?.keep.get(id) ?? 0))));
    };
    const idle = this.b.free();
    // what is late, whoever waits for it, takes the empty places too, as long as somebody is free for them
    const late = new Set(this.b.outlook?.links.filter((l) => (l.slack ?? 0) < 0 && l.have < l.keep && !["enough", "spent"].includes(l.cause)).map((l) => l.item));
    let spare = idle - HABITS.lever.fewFree;
    const here = this.here = new Map<number, { all: number; idle: number }>(), unsown = new Set<string>();
    for (const z of p.s.citizens) {
      if (z.job === null) continue;
      const x = here.get(z.job) ?? { all: 0, idle: 0 };
      here.set(z.job, x), x.all++, x.idle += STANDS.has(z.why?.code ?? "") ? 1 : 0;
      const sows = z.why?.code === "no_seed" && p.at(z.job), seed = sows && this.b.grown(p.def(sows.build));
      if (seed) unsown.add(seed);
    }
    const byTrade = new Map<string, Placed[]>(), trains = served(p.s);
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
      // those it takes so that nothing is late for the goals to come (ideal.ts)
      if (!this.eased.has(trade)) rest = Math.max(rest, this.b.outlook?.hands.get(trade) ?? 0);
      // what the first wish waits for is made by all the hands that fit
      const first = list.some((q) => tableBuilds(p.rules, q).concat(def).some((b) => waited.some((id) => outs(b, id) > 0)));
      // (as many as are free: ten places with one cook at them, beside a hundred idle people, kept a whole city without coal)
      const seats = near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0), manned = near.reduce((n, q) => n + this.b.crew(q), 0);
      if (first) rest = Math.max(rest, table ? 1 : 3);
      const behind = first || (late.size > 0 && list.some((q) => tableBuilds(p.rules, q).concat(def).some((b) => [...late].some((id) => outs(b, id) > 0))));
      if (behind && spare > 0 && !this.eased.has(trade)) {
        const more = Math.min(seats - manned, spare);
        if (more > 0) rest = Math.max(rest, manned + more), spare -= more;
        // (those who came stay)
        else rest = Math.max(rest, manned);
      }
      // what the land gives and the reserves lack: everybody who has nothing else to do
      if (def.extractor && rest > 0 && this.b.low(item)) rest = Math.max(rest, near.reduce((n, q) => n + this.b.crew(q), 0) + this.b.free() - HABITS.act.free);
      // the food would not last: every post that brings some is taken, by those with nothing better to do first
      // (one that stops for enough stock is let go while no hunger is foreseen)
      const feed = short && !table && (feeds(p.rules, def) || stretches(p.rules, def)) && supplied(p, def) && !(this.eased.has(trade) && !larder.share && !larder.later);
      if (feed) rest = Math.max(rest, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0));
      // a crowd with nothing to do: every place of what the age still asks for
      if (idle >= HABITS.lever.crowd && !table && minutes > 0 && !this.eased.has(trade)) rest = Math.max(rest, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0));
      // yesterday it had made enough: hands for the others
      if (this.eased.has(trade) && !feed && !first && !this.b.low(item)) rest = Math.min(rest, Math.max(0.5, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0) - 1));
      // (people are hungry today: nothing goes before the food)
      const priority = feed || list.some((q) => !larder.share && !!q.part && !!trains.get(q.part.of)?.has(item)) || (!larder.share && (first || (!table && stock < 12 && minutes > 0) || item === "wood")) ? 2 : 1;
      for (const q of list) {
        // a train comes for it: all the places, or it goes with empty wagons
        const rides = !!q.part && !!def.extractor && !!trains.get(q.part.of)?.has(item) && !gone(p, q);
        // nothing left to take about it: one person stays to see it, the others go where they are of use
        const far = p.land.isOutpost(q), places = gone(p, q) ? 1 : placesOf(p.def(q.build), q);
        let crew = far ? (minutes > 0 || p.stored(item, p.depots(q, 20)) < 150 ? places : 0) : Math.min(places, Math.max(0, Math.ceil(rest - 0.15)));
        if (rides) crew = Math.max(crew, Math.min(places, this.b.crew(q) + idle));
        rest -= crew;
        // nobody asked for it, but it has what it needs: it goes on, up to a small stock
        if (!crew && !far && !table && stock < 30 + 10 * this.b.age && (def.workshop?.in ?? []).every((c) => p.have(c.id) > 40)) crew = 1;
        // the first wish waits for what this one eats, and there is enough of what it makes: it stops
        if (crew && !far && !table && wanted && def.workshop?.in.some((c) => c.id === wanted) && stock >= (this.b.bill.need.get(item) ?? 0) + stock / 2) crew = 0;
        if (!far && !gone(p, q)) crew = this.busy(q, this.steady(q.id, crew), here.get(q.id) ?? { all: 0, idle: 0 });
        // the quest asks for a piece made by hand: what it is made of goes to nobody else meanwhile
        if (byHand && tableBuilds(p.rules, q).concat(def).some((b) => b.workshop?.in.some((c) => c.id === wanted))) crew = 0;
        // a field waits for its seed: what eats the last of it stops, or nothing would grow again
        if (def.workshop?.in.some((c) => unsown.has(c.id) && p.stored(c.id) < SEEDS)) crew = 0;
        // a day without one of them at work: it is closed, its people serve elsewhere, and it tries again later
        if (crew && !far && !rides && this.halted(q, here.get(q.id))) crew = 0;
        if (crew > 1 && def.extractor && stock < HABITS.act.callUnder && this.called(q)) crew = 1;
        const set: Record<string, unknown> = {};
        // one stack for each building that makes it, more only while a price waited for asks for it all at once
        const limit = Math.max(...(table ? tableBuilds(p.rules, q).map((b) => b.workshop!.out[0].id) : [item]).map((id) =>
          Math.max(kept(id), rides ? Math.min(HABITS.lever.trainStock, Math.ceil(this.b.bill.need.get(id) ?? 0)) : 0, Math.ceil(this.b.asked.reduce((n, c) => n + (c.id === id ? c.n : 0), 0)))));
        if (q.conf?.stopAt !== limit) set.stopAt = limit;
        if (!!q.conf?.off !== (crew === 0)) set.off = crew === 0;
        if (crew && (q.conf?.crew ?? -1) !== crew) set.crew = crew;
        if (crew && (q.conf?.priority ?? 1) !== priority) set.priority = priority;
        if (table) {
          const open = tableBuilds(p.rules, q).map((b) => b.id.slice(trade.length + 1));
          const want = [...this.b.bill.recipes.get(trade) ?? []].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => open.includes(id)).slice(0, 3);
          if (want.length && JSON.stringify([...want].sort()) !== JSON.stringify([...q.conf?.recipes ?? []].sort())) set.recipes = want;
        }
        if (Object.keys(set).length) this.b.setting(q.id, set);
      }
    }
    // the nurseries of what lacks are served first
    for (const q of p.s.placed) {
      const def = p.def(q.build), item = q.built && def.planter && this.b.grown(def);
      const priority = item && this.b.low(item) ? 2 : 1;
      if (item && (q.conf?.priority ?? 1) !== priority) this.b.setting(q.id, { priority });
      // a full grove, or one without seed, keeps those who have work there
      if (item && q.part) {
        const crew = this.busy(q, placesOf(def, q), here.get(q.id) ?? { all: 0, idle: 0 });
        if (wantedOf(def, q) !== crew) this.b.setting(q.id, { crew });
      }
    }
    if (this.b.people() < SMALL) this.lend(larder.share > 0);
    this.rest();
  }

  /**
   * More places than people: what all the others live on is manned first, the food of a hungry town and the carriers.
   * Those who stand waiting leave their place, then the largest crews give one worker each.
   */
  private lend(hungry: boolean): void {
    const { p } = this.b, def = (q: Placed) => p.def(q.build), short = (q: Placed) => Math.max(0, wantedOf(def(q), q) - this.b.crew(q));
    const feeding = (q: Placed) => feeds(p.rules, def(q)) && supplied(p, def(q));
    const open = p.s.placed.filter((q) => q.built && !q.conf?.off && !p.land.isOutpost(q)), works = open.filter((q) => def(q).workshop || def(q).extractor);
    const relays = open.filter((q) => def(q).role === "relay" && !def(q).carry);
    const food = hungry ? works.filter((q) => feeding(q) && !spent(p, q)).reduce((n, q) => n + short(q), 0) : 0;
    const carriers = this.b.unladen() ? 0 : Math.ceil(relays.reduce((n, q) => n + short(q), 0) * HABITS.act.relayed);
    let lacks = food + carriers - this.b.free();
    if (lacks <= 0) return;
    for (const q of relays) if (short(q) && q.conf?.priority !== 2) this.b.setting(q.id, { priority: 2 });
    const waits = new Set([...this.here].flatMap(([id, x]) => x.idle ? [id] : []));
    const idle = (q: Placed) => waits.has(q.id) ? 1 : 0;
    const from = works.filter((q) => !(hungry && feeding(q)) && (this.b.crew(q) > 1 || idle(q))).sort((a, b) => idle(b) - idle(a) || this.b.crew(b) - this.b.crew(a));
    for (const q of from.slice(0, Math.max(HABITS.act.lenders, Math.floor(this.b.people() / 12)))) {
      if (lacks-- <= 0) return;
      const crew = this.b.crew(q) - 1;
      this.b.setting(q.id, crew > 0 ? { crew } : { off: true });
    }
  }

  /** Carriers that had nothing to carry at the last review leave some of their places, and take them back after. */
  private rest(): void {
    const { p } = this.b, waited = this.b.daily.note.needs.find((n) => n.kind === "carriers")?.share ?? 0;
    const flow = this.b.hauls.needed(), all = p.role("relay").filter((q) => q.built && !p.def(q.build).carry && !p.land.isOutpost(q)).reduce((n, q) => n + placesOf(p.def(q.build), q), 0);
    // while some wait for a load, no more of them than the flow and the distances ask for (hauls.ts)
    const kept = flow !== undefined && this.b.unladen() ? Math.min(1, Math.max(HABITS.act.porterFloor, flow * HABITS.act.porterRoom / Math.max(1, all))) : waited > 0.12 ? 0.6 : waited > 0.06 ? 0.75 : 1;
    for (const q of p.role("relay")) {
      const def = p.def(q.build);
      if (!q.built || def.carry || p.land.isOutpost(q)) continue;
      const places = placesOf(def, q), { all, idle } = this.here.get(q.id) ?? { all: 0, idle: 0 };
      const crew = this.busy(q, this.steady(q.id, Math.ceil(places * kept)), { all, idle: Math.max(0, idle - HABITS.act.slack * all) });
      if (wantedOf(def, q) !== crew) this.b.setting(q.id, { crew });
    }
  }
}
