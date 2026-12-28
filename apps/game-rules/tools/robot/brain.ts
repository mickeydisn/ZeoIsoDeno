/**
 * The robot's decisions, one at a time: finish the sites, bring the quarters what they ordered, feed the research,
 * order what is wanted most, bring what the far outposts dug, then work with its hands. What is wanted is read from
 * the quest first, as a player does, then from what the city lacks: beds, places, hands, trades. Everything is read
 * from the state, so a game can be taken up again from a save.
 */
import { feteAsked } from "../../../../libs/engine/game/street.ts";
import { SHOP_BUILDS } from "./street.ts";
import { placesOf } from "../../../../libs/engine/game/conf.ts";
import { launchMissing } from "../../../../libs/engine/game/ending.ts";
import { growMissing } from "../../../../libs/engine/game/growing.ts";
import type { GrowKind } from "../../../../libs/engine/game/growTypes.ts";
import { powerFactor } from "../../../../libs/engine/game/power.ts";
import { takesHands } from "../../../../libs/engine/game/handHelp.ts";
import { itemAge } from "../../../../libs/engine/game/levels.ts";
import { currentObjective, holds } from "../../../../libs/engine/game/objectives.ts";
import { placeOf } from "../../../../libs/engine/game/parts.ts";
import { availableBuilds } from "../../../../libs/engine/game/state.ts";
import { tableBuilds } from "../../../../libs/engine/game/tableWork.ts";
import type { BuildDef, ObjectiveDef, Placed, Point, Stack, UnlockDef } from "../../../../libs/engine/game/types.ts";
import { bedsOf } from "../../../../libs/engine/game/effects.ts";
import { missingInput } from "../../../../libs/engine/game/workshops.ts";
import { Outposts } from "./outposts.ts";
import { type Bill, billOf, outs, wayTo } from "./plan.ts";
import { dist, Player } from "./player.ts";
import { power } from "./power.ts";
import { type Act, allWays, chain, tradeOf, type Way, waysTo } from "./quarters.ts";

/** People wanted at each age (the quests of the long line ask 12, 30 and 45). */
const PEOPLE = [12, 26, 40, 56, 76, 96, 100, 112, 124];
/** Units of study wanted at each age. */
const STUDIES = [2, 3, 4, 5, 6, 7, 7, 7, 7];
const LIGHT = 24;
/** Quests looked at ahead of the one in hand. */
const AHEAD = 4;
/** Transport researches the robot takes on top of the quests, in this order (the port is a store now, not a transport). */
const TRANSPORT = ["gros_porteurs", "rail_electrique"];

/** One wish: what it is for, and what to do for it. */
interface Wish {
  why: string;
  act: Act | null;
}

export class Brain {
  bill!: Bill;
  /** What the first thing wanted lacked. */
  lack = "";
  private staffed = -1e9;
  billed = -1e9;
  /** The quest in hand, and since when. */
  private told: { id?: string; since: number } = { since: 0 };
  private asked: Stack[] = [];
  private studies: UnlockDef[] = [];
  readonly visited = new Map<string, number>();
  private out = new Outposts(this);

  constructor(readonly p: Player) {}

  get age() {
    return Math.min(9, this.p.s.age);
  }

  people = () => this.p.s.citizens.length;
  private beds = () => this.p.s.placed.reduce((n, q) => n + (this.p.land.isOutpost(q) ? 0 : bedsOf(this.p.s, this.p.rules, q)), 0);
  /** Those of the city without a post of their own (a helper leaves its place when asked). */
  private idle = () => this.p.s.citizens.filter((z) => (z.job === null || z.helps) && z.phase !== "arriving" && !this.p.land.isOutpost(z)).length;
  /** More people without a post than the city will need: a group may leave for a village. */
  crowded = () => this.people() >= PEOPLE[this.age - 1] && this.idle() > 12;
  open = (id: string) => availableBuilds(this.p.s, this.p.rules).some((b) => b.id === id);
  /** Is something of this kind of answer known to fail for now? */
  private rests = (k: string, seconds: number) => this.p.s.time - (this.visited.get(k) ?? -1e9) < seconds;

  /** One decision. Gives what was missing, or "" when something was done. */
  step(): string {
    const { p } = this;
    if (p.s.time - this.billed > 20) {
      this.bill = billOf(p, this.asked, this.studies);
      this.billed = p.s.time;
    }
    if (p.s.time - this.staffed > 20) this.staff();
    this.research();
    this.connect();
    for (const site of p.s.placed.filter((q) => !q.built && !p.def(q.build).salvage)) {
      const before = `${site.progress} ${JSON.stringify(site.due)}`;
      this.monument(site);
      // far away: only with all it waits for
      if (p.land.isOutpost(site) && ((site.due && p.lacks(site.due)) || this.rests(`site ${site.id}`, 120))) continue;
      this.visited.set(`site ${site.id}`, p.s.time);
      if (p.land.isOutpost(site)) for (const c of site.due ?? []) p.fetch(c.id, c.n);
      p.work(site.id);
      const now = p.s.placed.find((q) => q.id === site.id);
      if (!now || now.built || `${now.progress} ${JSON.stringify(now.due)}` !== before) return "";
    }
    if (this.grow()) return "";
    for (const q of p.s.placed) if (q.rise?.due.length && !p.land.isOutpost(q) && p.bringRise(q)) return "";
    for (const q of p.s.placed) if (p.def(q.build).herd && !this.rests(`herd ${q.id}`, 60) && (this.visited.set(`herd ${q.id}`, p.s.time), p.herd(q))) return "";
    if (this.out.haul()) return "";
    if (this.sow()) return "";
    if (this.build()) return "";
    if (this.world()) return "";
    this.hands();
    return this.lack;
  }

  /** A field sows from the reserves: the first wheat is picked by hand and put there. */
  private sow(): boolean {
    const { p } = this;
    if (!p.all("field").length || p.stored("grain") > 3 || !p.depots().length || !p.land.source("grain") || this.rests("sow", 240)) return false;
    this.visited.set("sow", p.s.time);
    const before = p.stored("grain");
    p.pick("grain", 10, p.pos);
    if (!p.held("grain")) return false;
    p.empty([]);
    return p.stored("grain") > before;
  }

  /** What stands apart from the paths of the city is joined to them. */
  private connect() {
    const { p } = this;
    for (const q of p.s.placed) {
      if (q.part || p.land.isOutpost(q) || p.def(q.build).salvage || p.def(q.build).pole || (q.grow && !q.grow.grown.length) || p.land.linked(q) || this.rests(`link ${q.id}`, 120)) continue;
      const wood = p.s.unlocks.includes("pont");
      const way = p.land.link(q) ?? (wood ? p.land.link(q, true) : null);
      this.visited.set(`link ${q.id}`, p.s.time);
      if (!way || (way.wet && (p.lacks([{ id: "wood", n: way.wet * 2 }]) || !p.fetch("wood", way.wet * 2)))) continue;
      p.send({ type: "path", tiles: way.tiles, on: true });
    }
  }

  // ---------- buildings ----------

  /** Brings their pieces to the quarters that have an order. */
  private grow(): boolean {
    const { p } = this;
    for (const q of p.s.placed.filter((x) => x.grow?.order && x.built && !p.land.isOutpost(x))) {
      // what the city has of it now, the rest when it is made
      const missing = growMissing(p.rules, q, q.input).filter((m) => !p.lacks([{ id: m.id, n: Math.min(m.n, 8) }]));
      if (!missing.length || this.rests(`bring ${q.id}`, 6)) continue;
      const before = JSON.stringify(growMissing(p.rules, q, q.input));
      p.supplyGrow(q, missing);
      const now = p.s.placed.find((x) => x.id === q.id)!;
      if (JSON.stringify(growMissing(p.rules, now, now.input)) !== before) return true;
      this.visited.set(`bring ${q.id}`, p.s.time);
    }
    return false;
  }

  /** One more of this trade: a piece of a quarter, or a building. */
  private trade(def: BuildDef, most = 1): Act | null {
    const { p } = this;
    if (def.hidden || def.tableOf) return p.quarters.more(waysTo(p.rules, def), most);
    const way = wayTo(p, def);
    if (!way) return null;
    return way.gates.length ? { do: "study", gates: way.gates } : this.single(def, def.extractor && p.land.source(def.extractor.item) || undefined);
  }

  /** A building of its own that digs what these posts pick (a quarry), beside a good place: three at most. */
  private pit(def: BuildDef): Act | null {
    const { p } = this, item = def.extractor?.item, b = item && p.rules.builds.find((x) => x.extractor?.item === item && !x.hidden && this.open(x.id));
    const at = b && p.land.source(item!);
    return b && at && !p.land.isOutpost(at) && p.all(b.id).length < 3 ? this.single(b, at) : null;
  }

  /** A building placed alone. */
  private single(def: BuildDef, at?: Point & { to?: Point }): Act {
    const { p } = this;
    return { do: "pay", what: def.id, cost: p.cost(def), run: () => p.raise(def.id, at && { x: at.x, y: at.y }, !!at && p.land.isOutpost(at), at?.to) };
  }

  /** What the quest asks, as an act. */
  private quest(o: ObjectiveDef): Act | null {
    const { p } = this, w = o.when;
    if (holds(w, p.s, p.rules)) return null;
    const study = (id: string): Act | null => {
      const gates = chain(p, id);
      return gates?.length ? { do: "study", gates } : null;
    };
    if (w.type === "unlocked") return study(w.unlock);
    if (w.type === "grown") return p.quarters.grown(w.build, w.n, w.kind);
    if (w.type === "built") {
      const def = p.def(w.build);
      if (def.ageUp !== undefined) return this.great(def);
      if (def.grows) return p.quarters.grown(def.id, 1);
      if (p.all(def.id).length >= w.n) return { do: "wait", what: def.id };
      return this.trade(def);
    }
    if (w.type === "crafted") {
      const r = p.rules.recipes.find((x) => x.id === w.recipe)!;
      return { do: "pay", what: r.id, cost: r.in, run: () => p.craft(r.id) };
    }
    // the stock counts for nothing here: that many more must be made
    if (w.type === "produced") this.asked.push({ id: w.item, n: p.have(w.item) + p.heaped(w.item) + w.n - (p.s.stats.produced[w.item] ?? 0) });
    return null;
  }

  /** Is it a quest of this age that still asks for something else than a great work? */
  private ofAge(o: ObjectiveDef): boolean {
    const { p } = this, w = o.when;
    if (w.type === "built" || w.type === "grown") return p.def(w.build).ageUp === undefined && p.def(w.build).age <= p.s.age;
    if (w.type === "unlocked") return !!chain(p, w.unlock)?.length;
    return w.type === "produced" || w.type === "crafted";
  }

  private great(def: BuildDef): Act | null {
    const { p } = this;
    if (p.all(def.id).length) return { do: "wait", what: def.id };
    const way = wayTo(p, def);
    return !way ? null : way.gates.length ? { do: "study", gates: way.gates } : this.single(def);
  }

  /** One more unit among the kinds that pass, the best for its price first. */
  private kinds(test: (k: GrowKind) => boolean, worth: (w: Way) => number, most: number): Act | null {
    const { p } = this, ways = allWays(p.rules).filter((w) => w.grow.age <= p.s.age && test(w.kind)).sort((a, b) => worth(b) - worth(a));
    const act = p.quarters.more(ways, most);
    return act?.do === "study" ? null : act;
  }

  private homes(): Act | null {
    const { p } = this;
    // the best home the city can pay now: beds first, but nothing it cannot make
    const pay = (w: Way) => w.kind.cost.every((c) => p.have(c.id) >= c.n || p.recipe(c.id)) ? 1000 : 0;
    return this.kinds((k) => !!k.gives?.beds && k.gives.beds > 1, (w) => pay(w) + w.kind.gives!.beds!, p.s.age < 3 ? 1 : 2);
  }

  /** Places for the things of one age. */
  private store(age: number): Act | null {
    const { p } = this;
    const act = this.kinds((k) => !!k.gives?.capacity && (k.gives.storeAge ?? age) === age, (w) => (w.grow.archive ? -5000 : 0) + (w.kind.cost.every((c) => p.have(c.id) >= c.n) ? 1000 : 0) + w.kind.gives!.capacity! / 10, 2);
    return act ?? (this.open("woodpile") ? this.single(p.def("woodpile")) : null);
  }

  /** Halls: places for more hands at the workshops of a quarter whose trades are all taken. */
  private halls(): Act | null {
    const { p } = this;
    const busy = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q)).filter((q) => {
      const parts = p.s.placed.filter((x) => x.part?.of === q.id && (p.def(x.build).workshop || p.def(x.build).extractor));
      return parts.length > 0 && parts.every((x) => (x.part!.hands ?? 0) === 0 || this.crew(x) >= placesOf(p.def(x.build), x));
    });
    const ways = busy.flatMap((q) => p.def(q.build).grows!.kinds.filter((k) => k.gives?.hands).map((kind) => ({ grow: p.def(q.build), kind })));
    const act = ways.length ? p.quarters.more(ways, 0) : null;
    return act?.do === "pay" ? act : null;
  }

  private crew = (q: Placed) => this.p.s.citizens.filter((z) => z.job === q.id).length;

  /** People at a workshop that lacks what the reserves hold: too few carriers. */
  private starved = () => this.p.s.citizens.filter((z) => {
    const q = z.job !== null && z.why && ["input_empty", "reserve_not_linked"].includes(z.why.code) ? this.p.s.placed.find((x) => x.id === z.job) : undefined;
    const w = q && this.p.def(q.build).workshop, no = w && missingInput(q!, w);
    return !!no && this.p.stored(no) > 20;
  }).length;

  private atWork = (q: Placed) => this.p.s.citizens.filter((z) => z.job === q.id && !z.why).length;

  /** The things wanted, the most urgent first. */
  private *wishes(): Generator<Wish> {
    const { p, age } = this, n = (id: string) => p.all(id).length;
    if (!n("campfire")) yield { why: "fire", act: this.single(p.def("campfire")) };
    if (p.s.ended) return; // the rocket left: what is made now is for the hold (colony.ts)
    // the quest in hand, and what it needs before
    const quests: ObjectiveDef[] = [];
    for (let o = currentObjective(p.s, p.rules, "minute"); o && quests.length < AHEAD; o = p.rules.objectives.find((x) => x.id === o!.next) ?? null) quests.push(o);
    const seen = new Set<string>();
    const quest = function* (this: Brain, list: ObjectiveDef[]): Generator<Wish> {
      for (const o of list) {
        const act = this.quest(o);
        if (!act || act.do === "wait" || seen.has(JSON.stringify(act))) continue;
        yield { why: o.id, act };
      }
    }.bind(this);
    yield* quest(quests.slice(0, 1));
    const goal = PEOPLE[age - 1], people = this.people();
    if (people + 2 > this.beds() && this.beds() < goal && (this.idle() < 6 || age === 1)) yield { why: "beds", act: this.homes() };
    // room for each thing the city makes: a storage of an age holds the things of that age only
    const ages = new Map<number, number>();
    for (const item of this.bill.need.keys()) {
      const a = itemAge(p.rules, item);
      if (a <= age && !(ages.get(a)! < p.roomOf(item))) ages.set(a, p.roomOf(item));
    }
    for (const [a, room] of [...ages].sort((x, y) => x[1] - y[1])) if (room < 40 + 10 * age) yield { why: `room for age ${a}`, act: this.store(a) };
    const shops = p.s.placed.filter((q) => (p.def(q.build).workshop || p.def(q.build).extractor) && !q.conf?.off && !p.land.isOutpost(q)).length;
    const porters = p.s.placed.reduce((k, q) => k + (p.def(q.build).role === "relay" && !p.land.isOutpost(q) ? placesOf(p.def(q.build), q) : 0), 0);
    if (age > 1 && shops && this.open("relay") && (porters < Math.max(2, Math.min(shops * 0.8, people / 3)) || (p.s.age >= 5 && this.starved() > porters / 6 && porters < people / 2 && !this.rests("carriers", 90)))) {
      // beside the workshops that have no carriers near
      const far = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q) && p.s.placed.some((x) => x.part?.of === q.id && p.def(x.build).workshop) && !p.role("relay").some((r) => dist(r, q) < 22));
      const at = far.sort((q, r) => dist(q, p.land.camp) - dist(r, p.land.camp))[0];
      const act = this.single(p.def("relay"), at && { x: at.x, y: at.y });
      yield { why: "carriers", act: act.do === "pay" ? { ...act, run: () => (this.visited.set("carriers", p.s.time), act.run()) } : act };
    }
    // a machine without power makes nothing: before one more trade
    for (const act of power(p, this)) yield { why: "power", act };
    // the trades that lack
    for (const def of this.bill.missing.values()) {
      const src = def.extractor && !def.hidden ? p.land.source(def.extractor.item) : null;
      if (src && p.land.isOutpost(src)) continue; // an outpost: see `trip`
      yield { why: "trade", act: src && wayTo(p, def)?.gates.length === 0 ? this.single(def, src) : this.trade(def, def.extractor ? 4 : 1) };
    }
    yield* quest(quests.slice(1));
    // the transport researches, one at a time, only when no quest waits for a study (gros_porteurs first: it may help the carriers)
    if (!this.studies.length) {
      for (const id of TRANSPORT) {
        const u = p.rules.unlocks.find((x) => x.id === id);
        if (!u || p.s.unlocks.includes(id) || (u.age ?? 0) > p.s.age) continue;
        const gates: UnlockDef[] = [];
        const chainOf = (v: UnlockDef) => {
          for (const n of v.needs ?? []) if (!p.s.unlocks.includes(n) && !gates.some((x) => x.id === n)) { const d = p.rules.unlocks.find((x) => x.id === n); if (d) chainOf(d); }
          if (!gates.includes(v)) gates.push(v);
        };
        chainOf(u);
        yield { why: "transport", act: { do: "study", gates } };
        break;
      }
    }
    // the great work comes after the quests of the age, as the player is told
    if (quests[0]?.id !== this.told.id) this.told = { id: quests[0]?.id, since: p.s.time };
    if (!quests[0] || !this.ofAge(quests[0]) || p.s.time - this.told.since > 900) for (const m of this.bill.monuments) if (!n(m.id)) yield { why: "great work", act: this.great(m) };
    const studies = p.s.placed.reduce((k, q) => k + (p.def(q.build).school && !q.build.startsWith("school") ? q.part?.n ?? 1 : 0), 0);
    if (studies < Math.min(STUDIES[age - 1], people / 7)) yield { why: "studies", act: this.kinds((k) => /^study/.test(k.gives?.work?.build ?? ""), (w) => Number(w.kind.gives!.work!.build.slice(5)), 1) };
    // food, once people ask for it
    if (age >= 2) {
      const eaten = people / 3, made = ["meat", "cooked_meat", "bread", "root"].reduce((k, i) => k + p.have(i), 0);
      if (made < people * 2 && p.s.placed.reduce((k, q) => k + (q.build === "hunter" || q.build === "rootpicker" ? (q.part?.n ?? 1) * 5 : 0), 0) < eaten * 1.6) yield { why: "food", act: this.trade(p.def("hunter"), 4) };
    }
    // more of the trades that have too much to do
    const T = Math.max(4, this.horizon());
    const heavy = [...this.bill.minutes].flatMap(([trade, m]) => {
      const list = p.s.placed.filter((q) => tradeOf(p.def(q.build)) === trade && !p.land.isOutpost(q)), def = list[0] && p.def(list[0].build);
      if (!def || (def.extractor && !def.hidden)) return [];
      const places = list.reduce((k, q) => k + placesOf(def, q), 0), load = m / T - places * 0.9;
      return load > 0.4 ? [{ def, load }] : [];
    }).sort((a, b) => b.load - a.load);
    if (this.idle() > 1) for (const h of heavy.slice(0, 3)) yield { why: "more", act: this.trade(h.def, h.def.extractor ? 4 : h.def.age <= 1 ? 2 : 1) ?? this.pit(h.def) };
    // the town wants a feast before the great work opens: its shops bring it sooner
    if (feteAsked(p.s, p.rules)) for (const id of SHOP_BUILDS) if (!p.all(id).length) yield { why: "feast", act: this.trade(p.def(id)) };
    if (heavy.length && this.idle() > 2) yield { why: "hands", act: this.halls() };
    if (age >= 2) {
      const dark = p.s.placed.find((q) => !q.part && !p.land.isOutpost(q) && (q.grow || p.def(q.build).extractor) && !p.s.placed.some((f) => p.def(f.build).light && dist(f, q) < LIGHT));
      if (dark) yield { why: "light", act: this.single(p.def("campfire"), { x: dark.x, y: dark.y - 4 }) };
      if (p.s.unlocks.includes("graines") && p.s.placed.reduce((k, q) => k + (q.build === "nursery_tree" ? q.part?.n ?? 1 : 0), 0) < 2) yield { why: "trees", act: this.trade(p.def("nursery_tree")) };
    }
  }

  private build(): boolean {
    const { p } = this, short = new Set<string>();
    this.asked = [];
    this.studies = [];
    this.lack = "";
    let k = 0;
    for (const { why, act } of this.wishes()) {
      if (!act || act.do === "wait") continue;
      if (act.do === "study") {
        for (const u of act.gates) if (!this.studies.includes(u)) this.studies.push(u);
        continue;
      }
      if (this.rests(`no ${act.what}`, 90)) continue;
      const no = p.lacks(act.cost, short);
      if (!no) {
        if (act.run()) {
          this.billed = -1e9;
          return true;
        }
        this.visited.set(`no ${act.what}`, p.s.time);
        this.lack ||= `${act.what}: no place`;
        continue;
      }
      this.lack ||= `${act.what} (${why}): ${no}`;
      // what the first ones wait for is not spent on the next ones
      if (k++ < 6) for (const c of act.cost) if (p.lacks([c])) short.add(c.id);
      if (this.asked.length < 40) this.asked.push(...act.cost);
    }
    return false;
  }

  /** The materials of the next stage of a monument, in the bag and the reserves beside it. */
  private monument(site: Placed) {
    const { p } = this, def = p.def(site.build), stage = def.stages?.[site.stage ?? 99];
    if (!stage || site.due) return;
    const f = site.costFactor ?? 1;
    const cost = stage.cost.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * f)) }));
    if (site.progress < (site.stage! / def.stages!.length) - 1e-6 || p.lacks(cost)) return;
    p.empty(cost);
    // the outputs of the workshops do not count for the monument: they go to the bag
    for (const c of cost) if (p.held(c.id) + p.stored(c.id, p.depots(site, 29)) < c.n) p.fetch(c.id, c.n);
  }

  // ---------- the people ----------

  /** Minutes in which the city can do its whole bill. */
  private horizon() {
    const hands = Math.max(1, this.people() * 0.7);
    return Math.max(this.idle() > 2 ? 1.5 : 3, 1.3 * [...this.bill.minutes.values()].reduce((n, m) => n + m, 0) / hands);
  }

  /** Shares the people between the trades, from the minutes of work each has left. */
  private staff() {
    const { p } = this, T = this.horizon();
    const wanted = this.lack.split(": ")[1];
    this.staffed = p.s.time;
    const byTrade = new Map<string, Placed[]>();
    for (const q of p.s.placed) {
      const def = p.def(q.build), t = tradeOf(def);
      if (q.built && (def.workshop || def.extractor)) (byTrade.get(t) ?? byTrade.set(t, []).get(t)!).push(q);
    }
    for (const [trade, list] of byTrade) {
      const def = p.def(list[0].build), table = !!def.tableOf, minutes = this.bill.minutes.get(trade) ?? 0;
      const item = def.extractor?.item ?? def.workshop!.out[0].id, stock = p.have(item);
      const base = !table && ["wood", "stone", "fiber", "meat", "root", "plank", "cutstone", "rope"].includes(item) && stock < 60 + 25 * this.age;
      let rest = Math.max(minutes / T, minutes > 0 || base ? 0.5 : 0);
      // what the first wish waits for is made by all the hands that fit
      const first = !!wanted && list.some((q) => tableBuilds(p.rules, q).concat(def).some((b) => outs(b, wanted) > 0));
      if (first) rest = Math.max(rest, table ? 1 : 3);
      const priority = first || (!table && stock < 12 && minutes > 0) || item === "wood" ? 2 : 1;
      for (const q of list) {
        const far = p.land.isOutpost(q), places = placesOf(p.def(q.build), q);
        let crew = far ? (minutes > 0 || p.stored(item, p.depots(q, 20)) < 150 ? places : 0) : Math.min(places, Math.max(0, Math.ceil(rest - 0.15)));
        rest -= crew;
        // nobody asked for it, but it has what it needs: it goes on, up to a small stock
        if (!crew && !far && !table && stock < 30 + 10 * this.age && (def.workshop?.in ?? []).every((c) => p.have(c.id) > 40)) crew = 1;
        const set: Record<string, unknown> = {};
        // a new workshop stops at one stack: here the people are shared by what is still to make
        if (q.conf?.stopAt !== undefined) set.stopAt = null;
        if (!!q.conf?.off !== (crew === 0)) set.off = crew === 0;
        if (crew && (q.conf?.crew ?? -1) !== crew) set.crew = crew;
        if (crew && (q.conf?.priority ?? 1) !== priority) set.priority = priority;
        if (table) {
          const open = tableBuilds(p.rules, q).map((b) => b.id.slice(trade.length + 1));
          const want = [...this.bill.recipes.get(trade) ?? []].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => open.includes(id)).slice(0, 3);
          if (want.length && JSON.stringify([...want].sort()) !== JSON.stringify([...q.conf?.recipes ?? []].sort())) set.recipes = want;
        }
        if (Object.keys(set).length) p.send({ type: "configure", id: q.id, set });
      }
    }
  }

  // ---------- research ----------

  private research() {
    const { p } = this, now = p.s.research?.unlock;
    // the research the quest or the first wish waits for comes before the others, even one that runs
    const first = this.studies.filter((u) => !p.s.unlocks.includes(u.id));
    // one whose price nothing here can make yet would stop all the others
    const can = (u: UnlockDef) => {
      const fed = p.s.research?.unlock === u.id ? p.s.research.fed : p.s.kept?.[u.id] ?? {};
      return u.cost.every((c) => p.have(c.id) >= c.n - (fed[c.id] ?? 0) || p.recipe(c.id) || p.world.of(c.id).length > 0 || p.s.placed.some((q) => q.built && outs(p.def(q.build), c.id) > 0 && !p.land.isOutpost(q)));
    };
    const run0 = p.rules.unlocks.find((u) => u.id === now), held = !!run0 && can(run0);
    const ready = (list: UnlockDef[]) => list.filter((u) => u.id !== now && can(u)).filter((u) => !p.s.unlocks.includes(u.id) && (u.needs ?? []).every((n) => p.s.unlocks.includes(n)));
    const next = ready(first)[0] ?? (held ? undefined : ready(this.bill.unlocks).sort((a, b) => a.cost.reduce((n, c) => n + c.n, 0) - b.cost.reduce((n, c) => n + c.n, 0))[0]);
    if (next && next.id !== now && !(held && first.some((u) => u.id === now))) {
      const no = p.send({ type: "research", unlock: next.id }).some((e) => e.type === "refused");
      if (!no) this.billed = -1e9;
    }
    const run = p.s.research, u = run && p.rules.unlocks.find((x) => x.id === run.unlock);
    if (!u || p.land.isOutpost(p.pos)) return;
    for (const c of u.cost) {
      const left = c.n - (run!.fed[c.id] ?? 0);
      if (left <= 0 || p.held(c.id) >= Math.min(left, 3)) continue;
      const stock = p.have(c.id);
      if (stock > 0) p.take(c.id, Math.min(left, 20));
      else if (p.recipe(c.id) && !p.lacks([{ id: c.id, n: Math.min(5, left) }])) p.fetch(c.id, Math.min(5, left));
    }
    // no carrier yet: the player brings the vials to the studies too
    if (p.role("relay").length) return;
    const school = p.role("school")[0];
    if (school) for (const c of u.cost) if (p.held(c.id) > 4) (p.walkTo(school, 2), p.send({ type: "deposit", id: school.id, item: c.id, n: p.held(c.id) - 3 }));
  }

  // ---------- the player's hands ----------

  raws(): string[] {
    return [...this.bill.need.keys()].filter((i) => this.p.world.of(i).length > 0 && this.p.land.source(i) && !this.p.rules.unlocks.some((u) => u.effects.ores?.includes(i) && !this.p.s.unlocks.includes(u.id)));
  }

  private hands() {
    const { p } = this;
    if (!p.role("relay").length && this.feed()) return;
    if (this.fuel()) return;
    if (this.lend()) return;
    // what the hands know how to make and a workshop asks for (pots, wheels, pistons)
    for (const q of p.s.placed.filter((x) => x.built && !x.conf?.off && !p.land.isOutpost(x) && !p.def(x.build).tableOf)) {
      const w = p.def(q.build).workshop;
      for (const c of w?.in ?? []) {
        const n = Math.min(10, this.bill.need.get(c.id) ?? 0);
        if (n < 1 || !p.recipe(c.id) || p.have(c.id) + Player.in(q.input, c.id) >= Math.max(4, c.n * 2) || p.lacks([{ id: c.id, n: n + p.have(c.id) }])) continue;
        p.fetch(c.id, n + p.have(c.id));
        p.walkTo(q, 2);
        return void p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(p.held(c.id), w!.inCap - Player.in(q.input, c.id)) });
      }
    }
    const tool = ["axe", "pickaxe", "knife"].find((t) => !p.s.tools.includes(t));
    if (tool && p.all("slab")[0]?.built && p.craft(tool)) return;
    // first what the most urgent wish waits for, then the raw thing the city will be short of first: its stock against what is still to do
    const list = this.raws().map((item) => {
      const need = this.bill.need.get(item)!, stock = p.have(item), src = p.land.source(item)!, far = p.land.isOutpost(src);
      const rate = p.s.placed.filter((q) => q.built && !q.conf?.off && !p.land.isOutpost(q)).reduce((n, q) => n + outs(p.def(q.build), item) * Math.min(this.atWork(q), 3), 0);
      const since = far ? Math.min(1, (p.s.time - (this.visited.get(item) ?? -1e9)) / 400) : 1;
      return { item, need, far, src, short: Math.max(0, need - rate * 4) / (stock + 25) * since };
    }).filter((x) => x.short > 0 && !(x.far && this.rests(x.item, 60)));
    list.sort((a, b) => b.short * (b.far ? 0.8 : 1) - a.short * (a.far ? 0.8 : 1));
    const wanted = this.lack.split(": ")[1], near = wanted && (p.world.of(wanted).length > 0 || wanted === "hide" || wanted === "meat") ? p.land.source(wanted) ?? p.land.camp : null;
    const top = list.find((x) => x.item === wanted) ?? (near && !p.land.isOutpost(near) ? { item: wanted, need: 30, far: false, src: near, short: 0 } : list[0]);
    if (!top || (p.depots().length > 0 && p.roomOf(top.item) < 15 && (top.item !== wanted || p.held(top.item) >= 60))) {
      if (top) this.lack ||= `no room for ${top.item}`;
      p.empty();
      return p.wait(4);
    }
    if (top.far) return this.out.trip(top.item, top.src, top.need);
    p.empty([]);
    p.pick(top.item, Math.max(20, Math.min(top.need, 60)), p.pos);
    p.empty([]);
  }

  /** The first coal of a new engine is brought by hand. */
  private fuel(): boolean {
    const { p } = this;
    for (const q of p.s.placed) {
      const f = q.built && p.def(q.build).power?.fuel;
      if (!f || Player.in(q.input, f.item) > 2 || p.have(f.item) < 5 || this.rests(`fuel ${q.id}`, 60)) continue;
      this.visited.set(`fuel ${q.id}`, p.s.time);
      p.take(f.item, 20);
      p.walkTo(q, 2);
      if (p.send({ type: "deposit", id: q.id, item: f.item, n: p.held(f.item) }).some((e) => e.type === "deposited")) return true;
    }
    return false;
  }

  /** What is waited for comes out of a workshop: the hands go there (handHelp.ts), or to the one that makes what it lacks. */
  private lend(): boolean {
    const { p } = this;
    if (!p.rules.settings.handHelp) return false;
    const site = p.s.placed.find((q) => !q.built), stage = site && p.def(site.build).stages?.[site.stage ?? 99];
    const study = p.s.research && p.rules.unlocks.find((u) => u.id === p.s.research!.unlock);
    const wanted = [
      ...(stage?.cost ?? []).filter((c) => p.have(c.id) < Math.round(c.n * (site!.costFactor ?? 1))).map((c) => c.id),
      this.lack.split(": ")[1],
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
      if (q && p.help(q, 6)) return true;
    }
    return false;
  }

  /** Without a carrier the player feeds the workshops and empties them. */
  private feed(): boolean {
    const { p } = this;
    let did = false;
    for (const q of p.s.placed.filter((x) => x.built && p.def(x.build).workshop && !x.conf?.off)) {
      const w = p.def(q.build).workshop!;
      for (const c of w.in) {
        const n = w.inCap - Player.in(q.input, c.id);
        if (n < c.n * 2 || p.have(c.id) < c.n) continue;
        p.take(c.id, Math.min(n, p.have(c.id)));
        if (!p.held(c.id)) continue;
        p.walkTo(q, 2);
        p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(n, p.held(c.id)) });
        did = true;
      }
    }
    return did;
  }

  // ---------- the world: parts of the capsule, the launch ----------

  private world(): boolean {
    const { p } = this, { rules } = p;
    for (const part of rules.parts ?? []) {
      if (part.age > p.s.age || p.s.found?.[part.id] !== undefined || this.people() < 5 || !p.role("relay").length) continue;
      if (p.s.time - (this.visited.get(part.id) ?? -1e9) < 600) continue;
      this.visited.set(part.id, p.s.time);
      p.empty();
      p.as("trip", () => p.walkTo(placeOf(p.s, rules, part), 4));
      p.send({ type: "findPart", id: part.id });
      p.as("trip", () => p.walkTo(p.land.camp, 8));
      return true;
    }
    for (const part of rules.parts ?? []) {
      if (p.s.ended || p.s.found?.[part.id] === undefined || p.have(part.fixed) || p.lacks([{ id: part.fixed, n: 1 }]) || p.role("launchpad")[0]?.store.some((x) => x.id === part.fixed)) continue;
      return p.fetch(part.fixed, 1);
    }
    const pad = p.role("launchpad")[0];
    if (!pad || p.s.launch || p.s.ended) return false;
    const missing = launchMissing(p.s, rules);
    if (!missing.length) return p.send({ type: "launch" }), true;
    for (const m of missing) {
      if (!p.have(m.id)) continue;
      p.take(m.id, Math.min(m.n, p.have(m.id)));
      if (!p.held(m.id)) continue;
      p.walkTo(pad, 2);
      p.send({ type: "deposit", id: pad.id, item: m.id, n: Math.min(m.n, p.held(m.id)) });
      return true;
    }
    return false;
  }
}
