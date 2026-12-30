/** Who works where: the people shared between the trades and the carriers, from the work left and the last review. */
import { stacksTotal } from "../../goods/stacks.ts";
import { placesOf, wantedOf } from "../../conf.ts";
import { carryOf } from "../../research/effects.ts";
import { tableBuilds } from "../../work/tableWork.ts";
import type { Placed } from "../../types.ts";
import { gone, upstream } from "../know/chain.ts";
import { isLarder } from "../know/dry.ts";
import { feeds, stretches, supplied } from "../know/daily.ts";
import { HABITS } from "../know/habits.ts";
import { capOf } from "../know/keep.ts";
import { outs } from "../../rules/lookup.ts";
import { served } from "../lever/trains.ts";
import { tradeOf } from "../place/gates.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { dist } from "../../common.ts";
import { inTurn } from "./stacks.ts";

/** Those who stand at a post with nothing to do there. */
const STANDS = new Set(["input_empty", "output_full", "enough_stock", "plants_regrow", "no_seed", "grove_full", "nothing_to_carry"]);

export class Crews {
  staffed = -1e9;
  private asked = new Map<number, { at: number; crew: number }[]>(); // wanted at the last reviews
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
    x.mean += HABITS.act.look * (here.idle - x.mean);
    if (here.all > 1 && x.mean >= 0.8) [x.crew, x.until, x.mean] = [Math.max(1, here.all - Math.max(1, Math.round(x.mean))), now + HABITS.act.spared, 0];
    return now < x.until ? Math.min(crew, x.crew) : crew;
  }

  /** Did all its people only wait for a whole day? Said to the council with what they waited for. */
  private halted(q: Placed, here?: { all: number; idle: number }): boolean {
    const now = this.b.p.s.time, x = this.halts.get(q.id);
    if (x && now < x.until) return true;
    if (!here?.all || here.idle < here.all || q.enough) return this.halts.delete(q.id), false;
    if (!x || x.until > 0) return this.halts.set(q.id, { since: now, until: 0 }), false;
    if (now - x.since < HABITS.act.halted) return false;
    this.b.daily.asides.put(`arrêt ${q.id}`, "halted", `${this.b.p.def(q.build).name} arrêté : rien fait depuis longtemps (${this.b.p.crew(q.id)[0]?.why?.code ?? "?"})`);
    return x.until = now + HABITS.act.haltedFor, true;
  }

  /** The carriers wanted until the next review, from the needs of the last one. */
  review(): void {
    const { p } = this.b, needs = this.b.daily.note.needs;
    // workshops that wait for what the reserves hold want carriers; carriers that wait want none more
    const unserved = needs.reduce((n, x) => n + (x.kind === "full" || (x.kind === "input" && p.stored(x.item!) > 20) ? x.share : 0), 0), idle = needs.find((x) => x.kind === "carriers")?.share ?? 0;
    if (Math.abs(unserved - idle) > 0.01) this.b.porters = Math.min(HABITS.act.portersMost, Math.max(HABITS.act.portersLeast, this.b.porters + (unserved > idle ? 0.1 : -0.1)));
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
      if (d.build !== "woodpile" || !d.built || total < 2 || isLarder(d) || dist(d, p.land.camp) < HABITS.act.downtown) continue;
      const dug = new Map<string, number>();
      for (const q of p.s.placed) {
        const item = p.def(q.build).extractor?.item;
        if (item && q.built && !gone(p, q) && dist(q, d) < HABITS.act.pileBeside) dug.set(item, (dug.get(item) ?? 0) + placesOf(p.def(q.build), q));
      }
      if (!dug.size) continue;
      const items = [...dug].sort((a, b) => b[1] - a[1]).slice(0, total).map(([id]) => id), stacks = Object.fromEntries(items.map((id) => [id, 1]));
      // one stack for the meal that lies there, the others for what most people take
      const meal = items.length < total && d.store.filter((x) => p.rules.settings.foods?.includes(x.id) && !stacks[x.id]).sort((a, b) => b.n - a.n)[0];
      if (meal) stacks[meal.id] = 1;
      inTurn(stacks, items, total - Object.keys(stacks).length);
      const had = Object.keys(d.conf?.stacks ?? {});
      if (had.length !== Object.keys(stacks).length || had.some((id) => !stacks[id])) p.send({ type: "configure", id: d.id, set: { stacks } });
    }
  }

  /** Shares the people between the trades: those who have work to do, as many as it takes (know/demand.ts). */
  staff() {
    const { p } = this.b, demand = this.b.demand;
    const wanted = this.b.lacking?.item, larder = this.b.daily.larder();
    const byHand = !!wanted && !!this.b.lacking?.hand;
    // the food posts are manned as long as the reserves alone do not hold the days wanted
    const short = larder.share > 0 || larder.later || (larder.stock < larder.mouths * HABITS.know.foodDays && larder.made < HABITS.act.foodOver * larder.mouths * HABITS.know.foodEach);
    // what the sites waited for since the last review is made first
    const waited = [wanted, ...this.b.daily.note.needs.flatMap((n) => n.kind === "site" ? n.item! : []), ...upstream(this.b), ...this.b.outlook?.path ?? []].filter((id): id is string => !!id);
    this.staffed = p.s.time;
    this.piles();
    const idle = this.b.free();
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
    // the end of the slowest chain is manned first, while people are still free
    const path = this.b.outlook?.path ?? [];
    const depth = (list: Placed[]) => Math.max(-1, ...list.flatMap((q) => tableBuilds(p.rules, q).concat(p.def(q.build))).flatMap((b) => path.map((id, i) => outs(b, id) > 0 ? i : -1)));
    for (const [trade, list] of [...byTrade].sort((a, b) => depth(b[1]) - depth(a[1]))) {
      const def = p.def(list[0].build), table = !!def.tableOf;
      const item = def.extractor?.item ?? def.workshop!.out[0].id;
      const near = list.filter((q) => !p.land.isOutpost(q) && demand.workable(q));
      let rest = demand.hands(near);
      const first = list.some((q) => tableBuilds(p.rules, q).concat(def).some((b) => waited.some((id) => outs(b, id) > 0)));
      if (first && rest > 0) rest = Math.max(rest, table ? 1 : 3);
      // the food would not last: every post that brings some is taken
      const feed = short && !table && (feeds(p.rules, def) || stretches(p.rules, def)) && supplied(p, def);
      if (feed) rest = Math.max(rest, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0));
      // (people are hungry today: nothing goes before the food)
      const priority = feed || list.some((q) => !larder.share && !!q.part && !!trains.get(q.part.of)?.has(item)) || (!larder.share && (first || (!table && rest > 0 && this.b.low(item)))) ? 2 : 1;
      for (const q of list) {
        // enough of all it makes: it stops at once and its people are free, unless the food would not last
        const enough = !feed && demand.full(q), works = !enough && (feed || demand.workable(q));
        // a train comes for it: all the places, or it goes with empty wagons
        const rides = !!q.part && !!def.extractor && !!trains.get(q.part.of)?.has(item);
        const far = p.land.isOutpost(q), places = placesOf(p.def(q.build), q);
        let crew = !works ? 0 : far ? places : Math.min(places, Math.max(0, Math.ceil(rest - 0.15)));
        if (rides && works) crew = Math.max(crew, Math.min(places, this.b.crew(q) + idle));
        if (!far) rest -= crew;
        // the first wish waits for what this one eats, and what it makes does not lack: it stops
        if (crew && !far && !table && wanted && def.workshop?.in.some((c) => c.id === wanted) && !this.b.low(item)) crew = 0;
        if (enough) this.asked.delete(q.id);
        else if (!far && !gone(p, q)) crew = this.busy(q, this.steady(q.id, crew), here.get(q.id) ?? { all: 0, idle: 0 });
        // the quest asks for a piece made by hand: what it is made of goes to nobody else meanwhile
        if (byHand && tableBuilds(p.rules, q).concat(def).some((b) => b.workshop?.in.some((c) => c.id === wanted))) crew = 0;
        // a field waits for its seed: what eats the last of it stops, or nothing would grow again
        if (def.workshop?.in.some((c) => unsown.has(c.id) && p.stored(c.id) < HABITS.act.seedsKept)) crew = 0;
        // a day without one of them at work: it is closed, its people serve elsewhere, and it tries again later
        if (crew && !far && !rides && this.halted(q, here.get(q.id))) crew = 0;
        if (crew > 1 && def.extractor && this.b.low(item) && this.called(q)) crew = 1;
        const set: Record<string, unknown> = {};
        // the same figure stops the engine (what the player set by hand is his)
        const limits = demand.makes(q).map((x) => capOf(this.b, x.item)), limit = Math.max(...limits);
        if (limits.length && !q.conf?.hand && !q.conf?.stopAts && q.conf?.stopAt !== limit) set.stopAt = limit;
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
      // a full grove, or one without seed, keeps those who have work there; none once enough of it is kept
      if (item && q.part) {
        const crew = this.b.full(item) ? 0 : this.busy(q, placesOf(def, q), here.get(q.id) ?? { all: 0, idle: 0 });
        if (wantedOf(def, q) !== crew) this.b.setting(q.id, { crew });
      }
    }
    this.rest();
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
