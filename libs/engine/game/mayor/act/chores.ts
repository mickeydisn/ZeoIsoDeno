/** What the mayor does with its own hands: the fields sown, the materials of the monuments, the pieces brought to the quarters, the workshops fed and helped, the parts of the capsule and the launch. */
import { launchMissing } from "../../goals/ending.ts";
import { growMissing, growQueue } from "../../growing/pay.ts";
import { growsOf, kindOf, unitsOf } from "../../growing/lookup.ts";
import { firstOf } from "../know/firsts.ts";
import { currentFactor } from "../../current/current.ts";
import { takesHands } from "../../work/handHelp.ts";
import { placeOf } from "../../goals/parts.ts";
import type { Placed, Stack } from "../../types.ts";
import { missingInput, orderWhy } from "../../work/workshops.ts";
import { carriers } from "../../conf.ts";
import { addStacks } from "./stacks.ts";
import { inCapOf } from "../../goods/workshopStock.ts";
import { HABITS } from "../know/habits.ts";
import { gone } from "../know/chain.ts";
import { stageCost } from "../know/stage.ts";
import { extractorOf } from "../../sites/levels.ts";
import { outs } from "../../rules/lookup.ts";
import { Hands } from "./hands.ts";
import type { Outposts } from "./outposts.ts";
import type { Steps } from "./steps.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { dist } from "../../common.ts";

/** A quarter this close to a reserve is left to the carriers, when one of them has nothing to do. */
export const NEAR_RESERVE = 30;
/** A delivery left this long with nothing new: the mayor brings what there is. */
export const ORDER_WAIT = 120;

export class Chores {
  constructor(private b: Knowledge, private out: Outposts) {}

  /** A field sows from the reserves: the first wheat is picked by hand and put there. */
  *sow(): Steps<boolean> {
    const { p } = this.b;
    if (!p.all("field").length || p.stored("grain") > 3 || !p.depots().length || !p.land.source("grain") || this.b.memory.rests("sow", HABITS.every.sowAgain)) return false;
    this.b.memory.mark("sow");
    const before = p.stored("grain");
    yield* p.pick("grain", 10, p.pos);
    if (!p.held("grain")) return false;
    yield* p.empty([]);
    return p.stored("grain") > before;
  }

  /** Not one rope nor what it is made of: nothing that grows could be put up any more. The mayor picks what makes a few, however far. */
  *rope(): Steps<boolean> {
    const { p } = this.b;
    if (p.s.age < 2 || p.have("rope") + p.held("rope") > 0 || p.have("fiber") + p.held("fiber") >= 3 || !p.lacks([{ id: "rope", n: 1 }]) || this.b.memory.rests("rope", HABITS.every.ropeAgain)) return false;
    this.b.memory.mark("rope");
    if (!(yield* p.pick("fiber", 12, p.pos))) return false;
    yield* p.empty([]);
    return true;
  }

  /** Fields wait for a seed and no reserve holds one: the first ones are picked by hand, however far, or nothing would grow back. */
  *seeds(): Steps<boolean> {
    const { p } = this.b;
    for (const q of p.s.placed) {
      const def = p.def(q.build), item = q.built && def.planter && def.planter.sheet !== "VoxTree" ? this.b.grown(def) : undefined;
      if (!item || p.stored(item) > 0 || p.land.isOutpost(q) || this.b.memory.rests(`seeds ${item}`, HABITS.every.seedsAgain)) continue;
      // (none in reach of the field: where the nearest ones stand, however far, and a full load for the way)
      const wild = p.wild(item, q), far = !!wild && dist(wild, q) > HABITS.act.seedsNear;
      if (!p.held(item) && !wild) {
        // no errand left: it does not rest, only the journal is not told at each decision
        if (!this.b.memory.rests(`no seeds ${item}`, HABITS.every.seedsAgain)) {
          this.b.memory.mark(`no seeds ${item}`);
          p.note?.(`seeds ${item}: no wild one stands anywhere`);
        }
        continue;
      }
      this.b.memory.mark(`seeds ${item}`);
      if (p.held(item) || (yield* p.pick(item, HABITS.act.seeds * (far ? 3 : 1), far ? wild! : q))) {
        yield* p.empty([]);
        return true;
      }
      p.note?.(`seeds ${item}: nothing brought from ${wild!.x},${wild!.y}${p.bagRoom(item) ? "" : ", the bag is full"}`);
    }
    return false;
  }

  /** What holds the city back and no post can dig (the deposit is too small for a mine): a bag of it is brought, however far. */
  *dig(): Steps<boolean> {
    const { p } = this.b, path = this.b.outlook?.path ?? [];
    for (const item of this.b.raws()) {
      const posts = p.s.placed.filter((q) => q.built && p.def(q.build).extractor?.item === item);
      if (!path.includes(item) || !this.b.low(item) || !posts.length || this.b.memory.rests(`dig ${item}`, HABITS.every.digAgain)) continue;
      if (posts.some((q) => !(q.supply !== null && q.supply < extractorOf(p.def(q.build), q)!.need) && !gone(p, q))) continue;
      this.b.memory.mark(`dig ${item}`);
      const seat = p.land.source(item), had = p.have(item);
      if (seat) yield* this.out.trip(item, seat, this.b.bill.need.get(item) ?? this.b.keep(item));
      if (p.have(item) > had) return true;
    }
    return false;
  }

  /** The quest asks for a piece made by hand: what it is made of is put aside in the bag as it comes, or the workshops and the sites take it all. */
  *aside(): Steps<boolean> {
    const { p } = this.b, w = this.b.goals[0]?.when, r = w?.type === "crafted" ? p.rules.recipes.find((x) => x.id === w.recipe) : undefined;
    p.keeps = r?.in.filter((c) => !p.recipe(c.id)) ?? [];
    const next = p.keeps.find((c) => p.held(c.id) < c.n && p.stored(c.id) + p.made(c.id).reduce((n, q) => n + Hands.in(q.store, c.id), 0) > 0);
    if (!r || !next || this.b.memory.rests("aside", HABITS.every.aside)) return false;
    this.b.memory.mark("aside");
    const had = p.held(next.id);
    yield* p.take(next.id, next.n);
    return p.held(next.id) > had;
  }

  /**
   * Brings their pieces to the quarters that have an order, and to the buildings that rise. An order near a reserve is
   * left to the carriers; else he leaves with all its next block lacks (a full bag if it is more), or not for it, and
   * adds the following blocks the city has too. A level needs all it lacks. Left too long: he brings what there is.
   */
  *grow(): Steps<boolean> {
    const { p } = this.b, { memory } = this.b;
    const left = (q: Placed, rise?: boolean) => rise ? q.rise?.due ?? [] : growMissing(p.rules, q, q.input);
    // one for each state of a delivery: something that arrives starts the wait again
    const wait = (q: Placed, rise?: boolean) => `late ${rise ? `rise ${q.level}` : JSON.stringify(q.grow!.done)} ${q.id} ${left(q, rise).reduce((n, m) => n + m.n, 0)}`;
    const leave = (q: Placed, rise?: boolean) => void (memory.at(wait(q, rise)) < 0 && memory.mark(wait(q, rise)));
    // one for each block or level, which nothing restarts: the one that waited longest is served first
    const want = (q: Placed, rise?: boolean) => `want ${q.id} ${rise ? `rise ${q.level}` : unitsOf(q.grow!.done).length + (q.grow!.order!.paid?.length ?? 0)}`;
    const ready: { q: Placed; missing: Stack[]; need?: Stack[]; part?: boolean; rise?: boolean; since: number; key: boolean }[] = [];
    for (const q of p.s.placed) {
      const order = !!q.grow?.order && q.built && !p.land.beyond(q) && (!p.land.isOutpost(q) || p.quarters.digs(q));
      const level = !!q.rise?.due.length && !p.land.isOutpost(q);
      for (const rise of [...order ? [false] : [], ...level ? [true] : []]) {
        const lack = left(q, rise);
        if (!lack.length) continue;
        if (memory.at(want(q, rise)) < 0) memory.mark(want(q, rise));
        if (memory.rests(`bring ${q.id}`, 6)) continue;
        const since = memory.at(wait(q, rise)), part = since >= 0 && p.s.time - since >= ORDER_WAIT;
        const key = !rise && this.key(q);
        if (!part && !rise && !key && this.carried(q)) {
          leave(q);
          memory.mark(`bring ${q.id}`);
          continue;
        }
        const at = { q, rise, key, since: memory.at(want(q, rise)) };
        if (part) {
          // (what there is of it)
          const missing = this.bagful(lack.filter((m) => !p.lacks([{ id: m.id, n: Math.min(m.n, 8) }])));
          if (missing.length) ready.push({ ...at, missing, part });
          continue;
        }
        const [next, ...more] = rise ? [lack] : this.blocks(q), need = this.bagful(next ?? lack);
        if (p.lacks(need)) {
          leave(q, rise);
          continue;
        }
        let missing = need;
        for (const block of more) {
          const sum = missing.map((c) => ({ ...c }));
          addStacks(sum, block);
          if (p.slots(sum) > p.bag.size || p.lacks(sum)) break;
          missing = sum;
        }
        ready.push({ ...at, missing, need });
      }
    }
    if (!ready.length) return false;
    const [first] = ready.sort((a, b) => Number(b.key) - Number(a.key) || a.since - b.since), list: typeof ready = [], load: Stack[] = [];
    // those the bag can take together: it, then its neighbours
    for (const x of [first, ...ready.slice(1).sort((a, b) => dist(a.q, first.q) - dist(b.q, first.q))]) {
      const more = load.map((c) => ({ ...c }));
      addStacks(more, x.missing);
      if (list.length >= HABITS.act.round || (list.length && p.slots(more) > p.bag.size)) continue;
      addStacks(load, x.missing);
      list.push(x);
    }
    const state = () => list.map(({ q, rise }) => JSON.stringify(left(p.at(q.id)!, rise))), before = state();
    yield* p.supplyRound(list);
    const done = state().map((now, i) => now !== before[i]);
    list.forEach(({ q, rise }, i) => done[i] || (leave(q, rise), memory.mark(`bring ${q.id}`)));
    return done.some(Boolean);
  }

  /** Does its next block hold the age: a monument, or the first of a trade nobody here has? It is served before the others. */
  private key(q: Placed): boolean {
    const { p } = this.b, g = growsOf(p.rules, q)!, next = growQueue(p.rules, q).find((u) => u.state === "waits");
    return !!next && firstOf(p, kindOf(g, next.kind)!);
  }

  /** What each block of an order still lacks, the next one first. */
  private blocks(q: Placed): Stack[][] {
    return growQueue(this.b.p.rules, q).filter((u) => u.state === "waits")
      .map((u) => u.cost.flatMap((c) => c.n > c.has ? [{ id: c.id, n: c.n - c.has }] : [])).filter((b) => b.length);
  }

  /** Is it near a reserve, with a carrier who has nothing to do and nothing that stops him? */
  private carried(q: Placed): boolean {
    const { p } = this.b;
    if (!p.depots().some((d) => dist(d, q) <= NEAR_RESERVE)) return false;
    const posts = new Set(p.role("relay").filter((r) => r.built).map((r) => r.id));
    // (the costly question last: it builds the graph of the ways)
    return carriers(p.s).some((z) => z.job !== null && posts.has(z.job) && z.phase === "wait" && !z.trip) && !orderWhy(p.s, p.rules, q);
  }

  /** As much of `list` as one bag takes. */
  private bagful(list: Stack[]): Stack[] {
    const { p } = this.b;
    let free = p.bag.size;
    return list.flatMap((m) => {
      const stack = p.rules.items.find((i) => i.id === m.id)?.stack ?? 20, n = Math.min(m.n, free * stack);
      free -= Math.ceil(n / stack);
      return n > 0 ? [{ id: m.id, n }] : [];
    });
  }

  /** The materials of the next stage of a monument, in the bag and the reserves beside it. */
  *monument(site: Placed): Steps {
    const { p } = this.b, def = p.def(site.build), cost = stageCost(p, site);
    if (!cost || site.progress < (site.stage! / def.stages!.length) - 1e-6 || p.lacks(cost)) return;
    yield* p.empty(cost);
    // the outputs of the workshops do not count for the monument: they go to the bag
    for (const c of cost) if (p.held(c.id) + p.stored(c.id, p.depots(site, 29)) < c.n) yield* p.fetch(c.id, c.n);
  }

  *hands(): Steps {
    const { p } = this.b;
    // no carrier, or workshops that wait for what the reserves hold: the player brings it
    if (yield* this.feed()) return;
    if (yield* this.fuel()) return;
    if (yield* this.lend()) return;
    // what the hands know how to make and a workshop asks for (pots, wheels, pistons)
    for (const q of p.s.placed.filter((x) => x.built && !x.conf?.off && !p.land.isOutpost(x) && !p.def(x.build).tableOf)) {
      const w = p.def(q.build).workshop;
      for (const c of w?.in ?? []) {
        const n = Math.min(10, this.b.bill.need.get(c.id) ?? 0);
        if (n < 1 || !p.recipe(c.id) || p.have(c.id) + Hands.in(q.input, c.id) >= Math.max(4, c.n * 2) || p.lacks([{ id: c.id, n: n + p.have(c.id) }])) continue;
        yield* p.fetch(c.id, n + p.have(c.id));
        yield* p.walkTo(q, 2);
        return void p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(p.held(c.id), inCapOf(p.s, p.rules, q, c.id) - Hands.in(q.input, c.id)) });
      }
    }
    const tool = ["axe", "pickaxe", "knife"].find((t) => !p.s.tools.includes(t));
    if (tool && p.all("slab")[0]?.built && (yield* p.craft(tool))) return;
    // first what the most urgent wish waits for, then the raw thing the city will be short of first
    const list = this.short();
    const wanted = this.b.lacking?.item, near = wanted && (p.world.of(wanted).length > 0 || wanted === "hide" || wanted === "meat") ? p.land.source(wanted) ?? p.land.camp : null;
    const top = list.find((x) => x.item === wanted) ?? (wanted && near && !p.land.isOutpost(near) ? { item: wanted, need: 30, far: false, src: near, short: 0 } : list[0]);
    if (!top || (p.depots().length > 0 && p.roomOf(top.item) < 15 && (top.item !== wanted || p.held(top.item) >= 60))) {
      if (top) this.b.lacking ??= { what: `no room for ${top.item}` };
      yield* p.empty();
      return yield* p.wait(4);
    }
    if (top.far) return yield* this.out.trip(top.item, top.src, top.need);
    yield* p.empty([]);
    // nowhere to put anything down yet: a little at a time, or the bag is full of one thing for ever
    yield* p.pick(top.item, p.depots().length ? Math.max(20, Math.min(top.need, 60)) : 10, p.pos);
    yield* p.empty([]);
  }

  /** The raw things the city will be short of, the first one first: its stock against what is still to do. */
  private short() {
    const { p } = this.b;
    const list = this.b.raws().map((item) => {
      const need = this.b.bill.need.get(item)!, stock = p.have(item), src = p.land.source(item)!, far = p.land.isOutpost(src);
      const rate = p.s.placed.filter((q) => q.built && !q.conf?.off && !p.land.isOutpost(q)).reduce((n, q) => n + outs(p.def(q.build), item) * Math.min(this.b.atWork(q), 3), 0);
      const since = far ? Math.min(1, (p.s.time - this.b.memory.at(item)) / 400) : 1;
      return { item, need, far, src, short: Math.max(0, need - rate * 4) / (stock + 25) * since };
    }).filter((x) => x.short > 0 && !(x.far && this.b.memory.rests(x.item, HABITS.every.farItem)));
    return list.sort((a, b) => b.short * (b.far ? 0.8 : 1) - a.short * (a.far ? 0.8 : 1));
  }

  /** What the hands pick while something is being made: nothing once carriers serve the city. */
  meanwhile(): string[] {
    const { p } = this.b;
    return p.role("relay").length ? [] : this.short().filter((x) => !x.far).map((x) => x.item);
  }

  /** The first coal of a new engine is brought by hand. */
  private *fuel(): Steps<boolean> {
    const { p } = this.b;
    for (const q of p.s.placed) {
      const f = q.built && p.def(q.build).power?.fuel;
      if (!f || Hands.in(q.input, f.item) > 2 || p.have(f.item) < 5 || this.b.memory.rests(`fuel ${q.id}`, HABITS.every.fuelAgain)) continue;
      this.b.memory.mark(`fuel ${q.id}`);
      yield* p.take(f.item, 20);
      yield* p.walkTo(q, 2);
      if (p.send({ type: "deposit", id: q.id, item: f.item, n: p.held(f.item) }).some((e) => e.type === "deposited")) return true;
    }
    return false;
  }

  /** What is waited for comes out of a workshop: the hands go there (handHelp.ts), or to the one that makes what it lacks. */
  private *lend(): Steps<boolean> {
    const { p } = this.b;
    if (!p.rules.settings.handHelp) return false;
    const site = p.s.placed.find((q) => !q.built), stage = site && p.def(site.build).stages?.[site.stage ?? 99];
    const study = p.s.research && p.rules.unlocks.find((u) => u.id === p.s.research!.unlock);
    const wanted = [
      ...(stage?.cost ?? []).filter((c) => p.have(c.id) < Math.round(c.n * (site!.costFactor ?? 1))).map((c) => c.id),
      this.b.lacking?.item,
      ...(study?.cost ?? []).filter((c) => p.have(c.id) < c.n - (p.s.research!.fed[c.id] ?? 0)).map((c) => c.id),
      ...(p.role("launchpad").length ? launchMissing(p.s, p.rules).map((c) => c.id) : []),
    ];
    const maker = (item: string, depth: number): Placed | null => {
      for (const q of p.s.placed.filter((x) => outs(p.def(x.build), item) > 0 && takesHands(p.rules, p.def(x.build), x) && currentFactor(p.s, p.rules, x) > 0 && !p.land.isOutpost(x))) {
        const no = q.cycle !== undefined ? null : missingInput(q, p.def(q.build).workshop!);
        if (!no) return q;
        const before = depth < 3 ? maker(no, depth + 1) : null;
        if (before) return before;
      }
      return null;
    };
    for (const item of wanted) {
      const q = item && maker(item, 0);
      if (q && (yield* p.help(q, 6))) return true;
    }
    return false;
  }

  /**
   * Without a carrier the player feeds every workshop; with carriers, only those where somebody waits for what the reserves
   * hold. One workshop a decision, the one he served longest ago: a round of a large city lasts a quarter of an hour, and
   * the stage of a monument, a site or an order would wait for its end.
   */
  private *feed(): Steps<boolean> {
    const { p, memory } = this.b, waits = p.role("relay").length ? new Set(this.b.starving().map((q) => q.id)) : null, key = (q: Placed) => `feed ${q.id}`;
    const list = p.s.placed.filter((x) => x.built && p.def(x.build).workshop && !x.conf?.off && (!waits || waits.has(x.id)));
    for (const q of list.sort((a, b) => memory.at(key(a)) - memory.at(key(b)))) {
      const w = p.def(q.build).workshop!;
      let did = false;
      for (const c of w.in) {
        const n = inCapOf(p.s, p.rules, q, c.id) - Hands.in(q.input, c.id);
        if (n < c.n * 2 || p.have(c.id) < c.n) continue;
        yield* p.take(c.id, Math.min(n, p.have(c.id)));
        if (!p.held(c.id)) continue;
        yield* p.walkTo(q, 2);
        did = p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(n, p.held(c.id)) }).some((e) => e.type === "deposited") || did;
      }
      if (did) return memory.mark(key(q)), true;
    }
    return false;
  }

  *world(): Steps<boolean> {
    const { p } = this.b, { rules } = p;
    for (const part of rules.parts ?? []) {
      if (part.age > p.s.age || p.s.found?.[part.id] !== undefined || this.b.people() < 5 || !p.role("relay").length) continue;
      if (p.s.time - this.b.memory.at(part.id) < HABITS.every.partAgain) continue;
      this.b.memory.mark(part.id);
      yield* p.empty();
      yield* p.as("trip", () => p.walkTo(placeOf(p.s, rules, part), 4));
      p.send({ type: "findPart", id: part.id });
      yield* p.as("trip", () => p.walkTo(p.land.camp, 8));
      return true;
    }
    for (const part of rules.parts ?? []) {
      if (p.s.ended || p.s.found?.[part.id] === undefined || p.have(part.fixed) || p.lacks([{ id: part.fixed, n: 1 }]) || p.role("launchpad")[0]?.store.some((x) => x.id === part.fixed)) continue;
      return yield* p.fetch(part.fixed, 1);
    }
    const pad = p.role("launchpad")[0];
    if (!pad || p.s.launch || p.s.ended) return false;
    const missing = launchMissing(p.s, rules);
    if (!missing.length) return p.send({ type: "launch" }), true;
    for (const m of missing) {
      if (!p.have(m.id)) continue;
      yield* p.take(m.id, Math.min(m.n, p.have(m.id)));
      if (!p.held(m.id)) continue;
      yield* p.walkTo(pad, 2);
      p.send({ type: "deposit", id: pad.id, item: m.id, n: Math.min(m.n, p.held(m.id)) });
      return true;
    }
    return false;
  }
}
