/** What the mayor does with its own hands: the fields sown, the materials of the monuments, the pieces brought to the quarters, the workshops fed and helped, the parts of the capsule and the launch. */
import { peopleShort } from "../building.ts";
import { launchMissing } from "../ending.ts";
import { growMissing } from "../growing.ts";
import { powerFactor } from "../power.ts";
import { takesHands } from "../handHelp.ts";
import { placeOf } from "../parts.ts";
import type { Placed } from "../types.ts";
import { missingInput } from "../workshops.ts";
import { inCapOf } from "../workshopStock.ts";
import { HABITS } from "./habits.ts";
import { outs } from "./plan.ts";
import { dist, Hands } from "./hands.ts";
import type { Steps } from "./steps.ts";
import type { Brain } from "./brain.ts";

export class Chores {
  constructor(private b: Brain) {}

  /** A field sows from the reserves: the first wheat is picked by hand and put there. */
  *sow(): Steps<boolean> {
    const { p } = this.b;
    if (!p.all("field").length || p.stored("grain") > 3 || !p.depots().length || !p.land.source("grain") || this.b.rests("sow", 240)) return false;
    this.b.visited.set("sow", p.s.time);
    const before = p.stored("grain");
    yield* p.pick("grain", 10, p.pos);
    if (!p.held("grain")) return false;
    yield* p.empty([]);
    return p.stored("grain") > before;
  }

  /** Not one rope nor what it is made of: nothing that grows could be put up any more. The mayor picks what makes a few, however far. */
  *rope(): Steps<boolean> {
    const { p } = this.b;
    if (p.s.age < 2 || p.have("rope") + p.held("rope") > 0 || p.have("fiber") + p.held("fiber") >= 3 || !p.lacks([{ id: "rope", n: 1 }]) || this.b.rests("rope", 300)) return false;
    this.b.visited.set("rope", p.s.time);
    if (!(yield* p.pick("fiber", 12, p.pos))) return false;
    yield* p.empty([]);
    return true;
  }

  /** Brings their pieces to the quarters that have an order. */
  *grow(): Steps<boolean> {
    const { p } = this.b, left = (q: Placed) => growMissing(p.rules, q, q.input), now = (q: Placed) => p.s.placed.find((x) => x.id === q.id)!;
    // what the city has of it now, the rest when it is made
    const ready = p.s.placed.filter((x) => x.grow?.order && x.built && (!p.land.isOutpost(x) || p.quarters.digs(x)) && !this.b.rests(`bring ${x.id}`, 6))
      .map((q) => ({ q, missing: left(q).filter((m) => !p.lacks([{ id: m.id, n: Math.min(m.n, 8) }])) })).filter((x) => x.missing.length);
    if (!ready.length) return false;
    const [first] = ready, list = ready.sort((a, b) => dist(a.q, first.q) - dist(b.q, first.q)).slice(0, HABITS.round), before = list.map(({ q }) => JSON.stringify(left(q)));
    yield* p.supplyRound(list);
    const done = list.map(({ q }, i) => JSON.stringify(left(now(q))) !== before[i]);
    list.forEach(({ q }, i) => done[i] || this.b.visited.set(`bring ${q.id}`, p.s.time));
    return done.some(Boolean);
  }

  /** The materials of the next stage of a monument, in the bag and the reserves beside it. */
  *monument(site: Placed): Steps {
    const { p } = this.b, def = p.def(site.build), stage = def.stages?.[site.stage ?? 99];
    if (!stage || site.due || peopleShort(p.s, def, site)) return;
    const f = site.costFactor ?? 1;
    const cost = stage.cost.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * f)) }));
    if (site.progress < (site.stage! / def.stages!.length) - 1e-6 || p.lacks(cost)) return;
    yield* p.empty(cost);
    // the outputs of the workshops do not count for the monument: they go to the bag
    for (const c of cost) if (p.held(c.id) + p.stored(c.id, p.depots(site, 29)) < c.n) yield* p.fetch(c.id, c.n);
  }

  *hands(): Steps {
    const { p } = this.b;
    // no carrier, or workshops that wait for what the reserves hold: the player brings it
    if ((!p.role("relay").length || this.b.crews.starved() > 0) && (yield* this.feed())) return;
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
    // first what the most urgent wish waits for, then the raw thing the city will be short of first: its stock against what is still to do
    const list = this.b.raws().map((item) => {
      const need = this.b.bill.need.get(item)!, stock = p.have(item), src = p.land.source(item)!, far = p.land.isOutpost(src);
      const rate = p.s.placed.filter((q) => q.built && !q.conf?.off && !p.land.isOutpost(q)).reduce((n, q) => n + outs(p.def(q.build), item) * Math.min(this.b.crews.atWork(q), 3), 0);
      const since = far ? Math.min(1, (p.s.time - (this.b.visited.get(item) ?? -1e9)) / 400) : 1;
      return { item, need, far, src, short: Math.max(0, need - rate * 4) / (stock + 25) * since };
    }).filter((x) => x.short > 0 && !(x.far && this.b.rests(x.item, 60)));
    list.sort((a, b) => b.short * (b.far ? 0.8 : 1) - a.short * (a.far ? 0.8 : 1));
    const wanted = this.b.lack.split(": ")[1], near = wanted && (p.world.of(wanted).length > 0 || wanted === "hide" || wanted === "meat") ? p.land.source(wanted) ?? p.land.camp : null;
    const top = list.find((x) => x.item === wanted) ?? (near && !p.land.isOutpost(near) ? { item: wanted, need: 30, far: false, src: near, short: 0 } : list[0]);
    if (!top || (p.depots().length > 0 && p.roomOf(top.item) < 15 && (top.item !== wanted || p.held(top.item) >= 60))) {
      if (top) this.b.lack ||= `no room for ${top.item}`;
      yield* p.empty();
      return yield* p.wait(4);
    }
    if (top.far) return yield* this.b.out.trip(top.item, top.src, top.need);
    yield* p.empty([]);
    // nowhere to put anything down yet: a little at a time, or the bag is full of one thing for ever
    yield* p.pick(top.item, p.depots().length ? Math.max(20, Math.min(top.need, 60)) : 10, p.pos);
    yield* p.empty([]);
  }

  /** The first coal of a new engine is brought by hand. */
  private *fuel(): Steps<boolean> {
    const { p } = this.b;
    for (const q of p.s.placed) {
      const f = q.built && p.def(q.build).power?.fuel;
      if (!f || Hands.in(q.input, f.item) > 2 || p.have(f.item) < 5 || this.b.rests(`fuel ${q.id}`, 60)) continue;
      this.b.visited.set(`fuel ${q.id}`, p.s.time);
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
      this.b.lack.split(": ")[1],
      ...(study?.cost ?? []).filter((c) => p.have(c.id) < c.n - (p.s.research!.fed[c.id] ?? 0)).map((c) => c.id),
      ...(p.role("launchpad").length ? launchMissing(p.s, p.rules).map((c) => c.id) : []),
    ];
    const maker = (item: string, depth: number): Placed | null => {
      for (const q of p.s.placed.filter((x) => outs(p.def(x.build), item) > 0 && takesHands(p.rules, p.def(x.build), x) && (!p.def(x.build).power?.needs || powerFactor(p.s, p.rules, x) > 0) && !p.land.isOutpost(x))) {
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

  /** Without a carrier the player feeds the workshops and empties them. */
  private *feed(): Steps<boolean> {
    const { p } = this.b;
    let did = false;
    for (const q of p.s.placed.filter((x) => x.built && p.def(x.build).workshop && !x.conf?.off)) {
      const w = p.def(q.build).workshop!;
      for (const c of w.in) {
        const n = inCapOf(p.s, p.rules, q, c.id) - Hands.in(q.input, c.id);
        if (n < c.n * 2 || p.have(c.id) < c.n) continue;
        yield* p.take(c.id, Math.min(n, p.have(c.id)));
        if (!p.held(c.id)) continue;
        yield* p.walkTo(q, 2);
        p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(n, p.held(c.id)) });
        did = true;
      }
    }
    return did;
  }

  *world(): Steps<boolean> {
    const { p } = this.b, { rules } = p;
    for (const part of rules.parts ?? []) {
      if (part.age > p.s.age || p.s.found?.[part.id] !== undefined || this.b.people() < 5 || !p.role("relay").length) continue;
      if (p.s.time - (this.b.visited.get(part.id) ?? -1e9) < 600) continue;
      this.b.visited.set(part.id, p.s.time);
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
