/**
 * The mayor's decisions, one at a time: finish the sites, bring the quarters what they ordered, feed the research, do
 * what is wanted most, bring what the far outposts dug, then work with its hands. What it wants comes from two counts:
 * what the age still asks for and what holds it back (forecast.ts, answered by means.ts), and what costs its people
 * their time today (daily.ts, answered by answers.ts). Both are shares of the time of all (worth.ts), so one list says
 * what comes first. Everything is read from the state, so a game can be taken up again from a save.
 */
import { feteAsked } from "../street.ts";
import { STORE_STACK } from "../stacks.ts";
import { stocked } from "../limits.ts";
import { openChoices } from "../choices.ts";
import { stagesDone } from "../monuments.ts";
import { groupSize } from "../settlers.ts";
import { SHOP_BUILDS } from "./idle.ts";
import { placesOf } from "../conf.ts";
import type { GrowKind } from "../growTypes.ts";
import { itemAge } from "../levels.ts";
import { holds } from "../objectives.ts";
import { harvestRuleFor } from "../rules.ts";
import { availableBuilds } from "../state.ts";
import type { BuildDef, ObjectiveDef, Placed, Point, Stack, UnlockDef } from "../types.ts";
import { bedsOf } from "../effects.ts";
import { bridgeCost } from "../paths.ts";
import { carrierWish } from "../carrierGear.ts";
import { Answers } from "./answers.ts";
import { type Better, better } from "./bonuses.ts";
import { causeOf, forecast, Gauge, goalsOf, makersOf } from "./forecast.ts";
import { type Answer, Means, type Try } from "./means.ts";
import type { Choice, Outlook } from "./outlook.ts";
import { Daily, type DailyNote } from "./daily.ts";
import { homesNow } from "../homes.ts";
import { dressSquare } from "./square.ts";
import { HABITS } from "./habits.ts";
import { Outposts } from "./outposts.ts";
import { type Bill, billOf, outs, wayTo } from "./plan.ts";
import { dist, Hands } from "./hands.ts";
import type { Steps } from "./steps.ts";
import { power } from "./power.ts";
import { type Pressures, WORTH } from "./worth.ts";
import { type Act, allWays, chain, gatesOf, tradeOf, type Way, waysTo } from "./quarters.ts";
import { Chores } from "./chores.ts";
import { Crews } from "./crews.ts";
import { Upkeep } from "./upkeep.ts";
import { Studies } from "./studies.ts";

/** People wanted at each age (the quests of the long line ask 12, 30 and 45). */
const PEOPLE = [12, 26, 40, 56, 76, 96, 100, 112, 124];
/** Units of study wanted at each age. */
const STUDIES = [2, 3, 4, 5, 6, 7, 7, 7, 7];
const LIGHT = 24;
/** Things that lack looked at in one round, and choices kept for the journal. */
const LINKS = 12, CHOICES = 200;
/** Seconds between two rounds of orders, and orders in one round. */
const AFAR = 30, THINK = 20, ORDERS = 6;
/** Wishes the city saves for, and how much more one begun is worth: it does not change its mind at each round. */
const SAVED = 2, KEPT = 1.5;
/** People free with which a new trade is worth all it can be. */
const HANDS = 20;
/** With no more quests than this left, or one that lasts so many seconds, or from this age on, the great work begins. */
const LAST_QUESTS = 4, LASTS = 600, AT_ONCE = 4;
/** Transport researches the robot takes on top of the quests, in this order (the port is a store now, not a transport). */
const TRANSPORT = ["gros_porteurs", "rail_electrique"];

/** Reserves of their own, at most, beside those of the quarters. */
const PILES = 8;
/** Beds beyond what a stage of a monument asks: some are always on their way. */
const SPARE = 4;
/** A group leaves for a village when more than this many have had no work for that many seconds. */
const LEAVERS = 12, LEAVE_AFTER = 600;
/** Ropes never spent on anything but the camps and the fields. */
const SEED_ROPES = 4;
/** Ripe plants each picker finds about it before one more comes. */
const RIPE = 6;
/** With that many tablets in reserve, what is picked is learnt to be sown before it runs out. */
const SPARE_TABLETS = 20;
/** Tiles from a post to the reserves it brings to. */
const STORE_NEAR = 45;
/** With fewer people free than this, more of them are wanted, whatever the age asks for. */
const FEW_FREE = 6;

/** One wish: what it is for, and what to do for it. */
interface Wish {
  why: string;
  /** The thing it brings, for one that lacks. */
  item?: string;
  /** Looked for only when its turn comes: it takes time to find. */
  act: () => Act | null;
  /** Share of the time of all it is worth (worth.ts). */
  worth: number;
}

/** Tiles about a quarter of pickers, what makes a rich field of it (times what one post needs), how near its reserve is, and how far from the camp it may be. */
const FIELD = 12, RICH = 6, NEAR_PILE = 18, FAR_OUT = 80;
/** Before this age the first homes, reserves and workshops stand by those who walk the most, no farther out than this. */
const YOUNG = 4, YOUNG_REACH = 60;

/** The wishes nobody waits for. */
const CAN_WAIT = new Set(["comfort", "square", "light", "transport", "feast", "studies", "detour"]);

/** The name under which an act that found no place rests. */
export const noPlace = (act: { what: string; item?: string }): string => `no ${act.what} ${act.item ?? ""}`;

/** Kept with a game that is taken up again. */
export interface Mind {
  daily: DailyNote;
  porters: number;
  /** What was done for each thing that lacked (means.ts). */
  tries?: Record<string, Try[]>;
}

export class Brain {
  bill!: Bill;
  /** What the first thing wanted lacked. */
  lack = "";
  billed = -1e9;
  /** The quest in hand, and since when. */
  private told: { id?: string; since: number } = { since: 0 };
  asked: Stack[] = [];
  /** The mayor thinks while the hands are busy elsewhere, and the price of what they do. */
  private away = false;
  private inHand: Stack[] = [];
  /** How many times in a row each act found no place. */
  private refused = new Map<string, number>();
  /** The great work the food waits for. */
  private opens?: string;
  /** The wishes the city saves for. */
  private savings = new Map<string, { worth: number; cost: Stack[] }>();
  /** The last quarter that found no place, and what it is for. */
  private homeless: { trade: string; item?: string } | null = null;
  readonly visited = new Map<string, number>();
  readonly out = new Outposts(this);
  private chores = new Chores(this);
  readonly crews = new Crews(this);
  private upkeep = new Upkeep(this);
  readonly studies = new Studies(this);
  /** What cost the people the most time lately. */
  readonly daily: Daily;
  private answers = new Answers(this);
  readonly means = new Means(this);
  /** What was made lately, the quests left in this age, and what the mayor foresees. */
  readonly gauge = new Gauge();
  goals: ObjectiveDef[] = [];
  outlook: Outlook | null = null;
  /** The last decisions, for the journal. */
  readonly choices: Choice[] = [];

  constructor(readonly p: Hands) {
    this.daily = new Daily(p, () => this.bill ? this.raws() : [], () => this.crews.review());
    p.seen = (s) => (this.gauge.look(s), this.daily.look(s));
    p.quarters.pulls = (def) => this.pulls(def);
    p.land.plan.closed = () => this.daily.note.moves.closed;
  }

  /** What the mayor knows, to keep with a game that is taken up again. */
  get mind(): Mind {
    return structuredClone({ daily: this.daily.note, porters: this.crews.porters, tries: this.means.tries });
  }
  set mind(m: Mind) {
    this.daily.note = { ...this.daily.note, ...structuredClone(m.daily) };
    this.crews.porters = m.porters;
    this.means.tries = structuredClone(m.tries ?? {});
    this.crews.ease();
  }

  get age() {
    return Math.min(9, this.p.s.age);
  }

  people = () => this.p.s.citizens.length;
  beds = () => this.p.s.placed.reduce((n, q) => n + (this.p.land.isOutpost(q) ? 0 : bedsOf(this.p.s, this.p.rules, q)), 0);
  /** Those of the city without a post of their own (a helper leaves its place when asked). */
  free = () => this.idle();
  private idle = () => this.p.s.citizens.filter((z) => (z.job === null || z.helps) && z.phase !== "arriving" && !this.p.land.isOutpost(z)).length;
  /** More people without a post than the city will need, for all the stages of its great work: a group may leave for a village. */
  crowded = () => {
    const { p } = this, free = this.idle() > LEAVERS;
    if (!free) this.idleFrom = p.s.time;
    if (!free || p.s.time - this.idleFrom < LEAVE_AFTER) return false;
    // people are what comes back the slowest: those of the next age too
    const asks = p.rules.builds.filter((b) => b.age <= p.s.age + 1).flatMap((b) => (b.stages ?? []).map((x) => x.people ?? 0));
    return this.people() - groupSize(p.rules) >= Math.max(PEOPLE[this.age - 1], ...asks);
  };
  /** Since when many are without work: a moment of it between two tasks does not count. */
  private idleFrom = 0;
  /** The people the next stage of a great work of this age asks for (0: none). */
  asksPeople = () => Math.max(0, ...(this.bill?.monuments ?? []).map((m) => m.stages?.[this.p.all(m.id)[0]?.stage ?? 0]?.people ?? 0));
  /** The same for its last stage. */
  lastPeople = () => Math.max(0, ...(this.bill?.monuments ?? []).flatMap((m) => (m.stages ?? []).slice(this.p.all(m.id)[0]?.stage ?? 0)).map((x) => x.people ?? 0));
  /** A research that waits for a stage of a monument not done yet. */
  early = (u: UnlockDef) => !!u.stage && stagesDone(this.p.s, this.p.rules, u.stage.build) < u.stage.n;
  open = (id: string) => availableBuilds(this.p.s, this.p.rules).some((b) => b.id === id);
  /** Is something of this kind of answer known to fail for now? */
  rests = (k: string, seconds: number) => this.p.s.time - (this.visited.get(k) ?? -1e9) < seconds;

  /** Did this act find no place lately? Twice as long each time: the mayor turns to its next idea. */
  barred = (act: { what: string; item?: string }): boolean => this.rests(noPlace(act), Math.min(1800, 90 * 2 ** ((this.refused.get(noPlace(act)) ?? 1) - 1)));

  /** One decision. Gives what was missing, or "" when something was done. */
  *step(): Steps<string> {
    const { p } = this, before = p.s.time, lack = this.lack, item = lack.split(": ")[1];
    try {
      // the head goes on while the hands walk and dig: orders are given all along, from wherever the mayor is
      const work = this.decide();
      for (;;) {
        const next = work.next();
        if (next.done) return next.value;
        yield next.value;
        if (!this.rests("think", AFAR)) this.afar();
      }
    } finally {
      const time = p.s.time - before, known = (id?: string) => !!id && p.rules.items.some((x) => x.id === id);
      if (known(item)) this.daily.waited({ kind: "site", item }, time);
      else if (item === "no place") this.daily.waited({ kind: "place", trade: lack.split(": ")[0], ...this.homeless }, time);
      if (!p.s.research && known(this.studies.held)) this.daily.waited({ kind: "study", item: this.studies.held }, time);
    }
  }

  /** Looks at the city from afar and says what is only an order. */
  private afar(): void {
    const { lack, homeless } = this;
    this.visited.set("think", this.p.s.time);
    this.look();
    this.away = true;
    // (an order takes no time: the steps end at once)
    for (const _ of this.build(true));
    this.away = false;
    [this.lack, this.homeless] = [lack, homeless];
  }

  /** The count of what is left, what holds it back, and who works where. */
  private look(): void {
    const { p } = this;
    if (p.s.time - this.billed > 20) {
      this.goals = goalsOf(this);
      this.bill = billOf(p, this.asked, this.studies.list, this.goals);
      this.billed = p.s.time;
      p.quarters.wanted = new Set([...this.bill.missing.values()].map((d) => d.id));
      this.outlook = forecast(this, this.goals);
    }
    if (p.s.time - this.crews.staffed > 20) this.crews.staff();
  }

  private *decide(): Steps<string> {
    const { p } = this;
    this.look();
    // a monument is done: the first bonus it offers
    for (const c of openChoices(p.s, p.rules)) p.send({ type: "chooseBonus", build: c.build, option: c.options[0].id });
    this.upkeep.welcome();
    yield* this.studies.research();
    yield* this.upkeep.connect();
    this.upkeep.commerce();
    const gear = carrierWish(p.s, p.rules);
    if (gear) p.send({ type: "equip", id: gear.id });
    this.upkeep.pave();
    // the head before the hands: all that is only an order is said at once, the carriers begin while the mayor walks
    if (!this.rests("think", THINK)) {
      this.visited.set("think", p.s.time);
      yield* this.build(true);
    }
    for (const site of p.s.placed.filter((q) => !q.built && !p.def(q.build).salvage)) {
      const before = `${site.progress} ${JSON.stringify(site.due)}`;
      yield* this.chores.monument(site);
      // far away: only with all it waits for
      if (p.land.isOutpost(site) && ((site.due && p.lacks(site.due)) || this.rests(`site ${site.id}`, 120))) continue;
      this.visited.set(`site ${site.id}`, p.s.time);
      if (p.land.isOutpost(site)) for (const c of site.due ?? []) yield* p.fetch(c.id, c.n);
      yield* p.work(site.id);
      const now = p.s.placed.find((q) => q.id === site.id);
      if (!now || now.built || `${now.progress} ${JSON.stringify(now.due)}` !== before) return "";
    }
    if (yield* this.chores.grow()) return "";
    for (const q of p.s.placed) if (q.rise?.due.length && !p.land.isOutpost(q) && (yield* p.bringRise(q))) return "";
    for (const q of p.s.placed) if (p.def(q.build).herd && !this.rests(`herd ${q.id}`, 60) && (this.visited.set(`herd ${q.id}`, p.s.time), (yield* p.herd(q)))) return "";
    if (yield* this.out.haul()) return "";
    if (yield* this.chores.sow()) return "";
    if (yield* this.chores.rope()) return "";
    if (yield* this.build()) return "";
    if (yield* this.chores.world()) return "";
    yield* this.chores.hands();
    return this.lack;
  }

  // ---------- buildings ----------

  /** One more of this trade: a piece of a quarter, or a building. */
  trade(def: BuildDef, most = 1): Act | null {
    const { p } = this;
    // tables with nobody at them: hands or matter are what lacks, not one more table
    if (def.tableOf) {
      const same = p.s.placed.filter((q) => q.part && tradeOf(p.def(q.build)) === tradeOf(def) && p.def(q.build).tableOf);
      if (same.reduce((n, q) => n + q.part!.n - this.crew(q), 0) > 1) return null;
    }
    if (def.hidden || def.tableOf) return p.quarters.more(waysTo(p.rules, def), most);
    const way = wayTo(p, def);
    if (!way) return null;
    if (way.gates.length) return { do: "study", gates: way.gates };
    const at = def.extractor && p.land.source(def.extractor.item);
    return at && p.land.isOutpost(at) ? null : this.single(def, at || undefined); // an outpost: see `trip`
  }

  /** A building of its own that digs what these posts pick (a quarry), beside a good place: three at most. */
  pit(def: BuildDef): Act | null {
    const { p } = this, item = def.extractor?.item, b = item && p.rules.builds.find((x) => x.extractor?.item === item && !x.hidden && this.open(x.id));
    const at = b && p.land.source(item!);
    return b && at && !p.land.isOutpost(at) && p.all(b.id).length < 3 ? this.single(b, at) : null;
  }

  /**
   * The land is bare about those who take `item`: a quarter of their own in the richest field in reach, its road
   * (`connect`), its reserve, then its people. Null: every rich field near has its pickers.
   */
  camp(item: string): Act | null {
    const { p } = this, { camp } = p.land, post = p.rules.builds.find((b) => b.hidden && b.extractor?.item === item && !b.extractor.restPerMin && b.age <= p.s.age);
    const way = post && waysTo(p.rules, post).find((w) => gatesOf(p, w)?.length === 0);
    if (!way) return null;
    const left = (t: Point) => p.land.standing(t, FIELD, item), rich = RICH * post.extractor!.need, all = p.quarters.of(way.grow.id);
    const mine = all.filter((q) => left(q) >= rich);
    for (const q of mine) {
      if (p.quarters.count(q, way.kind.id) && !p.role("depot").some((d) => dist(d, q) < NEAR_PILE) && this.open("woodpile") && !this.rests(`pile ${q.id}`, 900)) {
        const pile = this.single(p.def("woodpile"), { x: q.x, y: q.y });
        if (pile.do === "pay") return { ...pile, run: () => (this.visited.set(`pile ${q.id}`, p.s.time), pile.run()) };
      }
      const act = p.quarters.count(q, way.kind.id) < HABITS.pickers ? p.quarters.within(q, [way.kind.id]) : null;
      if (act) return act;
    }
    if (mine.filter((q) => p.quarters.count(q, way.kind.id)).length >= HABITS.fields || all.some((q) => !q.built || !q.grow!.grown.length)) return null;
    // the way there takes the mayor from the city for minutes: the last one shows first what it brings
    if (this.rests(`far ${item}`, HABITS.farAgain)) return null;
    let best = 0, at: Point | null = null;
    for (let x = -FAR_OUT; x <= FAR_OUT; x += 8) {
      for (let y = -FAR_OUT; y <= FAR_OUT; y += 8) {
        const t = { x: Math.round(camp.x) + x, y: Math.round(camp.y) + y }, d = Math.hypot(x, y);
        if (d < 24 || d > FAR_OUT || p.world.water(t.x, t.y) || all.some((q) => dist(q, t) < 2 * FIELD) || this.rests(`field ${item} ${x} ${y}`, 1800)) continue;
        const n = left(t), worth = n - d / 2;
        if (n >= rich && worth > best) [best, at] = [worth, t];
      }
    }
    if (!at) return null;
    const to = at, key = `field ${item} ${to.x - Math.round(camp.x)} ${to.y - Math.round(camp.y)}`;
    return { do: "pay", what: `${way.grow.id} by the ${item}`, item, cost: p.cost(way.grow), run: () => (this.visited.set(key, p.s.time), this.visited.set(`far ${item}`, p.s.time), p.raise(way.grow.id, to, false, undefined, item)) };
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
    if (w.type === "grown") {
      const act = p.quarters.grown(w.build, w.n, w.kind), kind = p.def(w.build).grows?.kinds.find((k) => k.id === w.kind);
      const item = kind?.gives?.work && p.def(kind.gives.work.build).extractor?.item;
      // no place beside what it picks: where the land has the most of it, a little farther
      return (item && act?.do === "pay" && this.rests(noPlace(act), 600) && this.camp(item)) || act;
    }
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
    if (w.type === "seen") {
      // the mayor goes there and touches it
      const see = function* (): Steps<boolean> {
        yield* p.as("trip", () => p.pick(w.item, 1, p.land.source(w.item) ?? p.land.camp));
        return holds(w, p.s, p.rules);
      };
      return { do: "pay", what: `see ${w.item}`, cost: [], run: see };
    }
    return null;
  }

  private great(def: BuildDef): Act | null {
    const { p } = this;
    if (p.all(def.id).length) return { do: "wait", what: def.id };
    if (!def.hidden) {
      const way = wayTo(p, def);
      return !way ? null : way.gates.length ? { do: "study", gates: way.gates } : this.single(def);
    }
    // a block of its quarter, ordered once the town is large enough
    const ways = waysTo(p.rules, def);
    if (ways.some((w) => p.quarters.of(w.grow.id).some((q) => p.quarters.count(q, w.kind.id)))) return { do: "wait", what: def.id };
    if (this.people() < (def.stages?.[0].people ?? 0)) return { do: "wait", what: `${def.id} people` };
    const act = p.quarters.more(ways);
    // the block of a monument is ordered at once: its pieces are brought as they are made, never held all together
    return act?.do === "pay" && ways.some((w) => act.what === `${w.grow.id}.${w.kind.id}`) ? { ...act, cost: [] } : act;
  }

  /** One more unit among the kinds that pass, the best for its price first. */
  private kinds(test: (k: GrowKind) => boolean, worth: (w: Way) => number, most: number, study = false, near?: Point): Act | null {
    const { p } = this, ways = allWays(p.rules).filter((w) => w.grow.age <= p.s.age && test(w.kind)).sort((a, b) => worth(b) - worth(a));
    const act = p.quarters.more(ways, most, near);
    return act?.do === "study" && !study ? null : act;
  }

  /** Homes; a garden or a court they lack may ask for a research first. */
  homes(near?: Point): Act | null {
    const { p } = this;
    // no more people while the food would not last, but those without a bed get theirs
    if (this.upkeep.full() && !homesNow(p.s, p.rules).homeless.length) return null;
    // nor a new wave of beds while those empty would not be fed
    if (this.daily.larder().later && this.asksPeople() <= this.people() && !homesNow(p.s, p.rules).homeless.length) return null;
    // the best home the city can pay now: beds first, but nothing it cannot make
    const pay = (w: Way) => w.kind.cost.every((c) => p.have(c.id) >= c.n || p.recipe(c.id)) ? 1000 : 0;
    return this.kinds((k) => !!k.gives?.beds && k.gives.beds > 1, (w) => pay(w) + w.kind.gives!.beds!, this.asksPeople() > this.beds() || (p.s.age > 1 && this.idle() < FEW_FREE) ? 30 : p.s.age < 3 ? 1 : 2, true, near);
  }

  /** Places for one item: a block that lists it, else one of its age (quarterRoom.ts, `accepts`). */
  store(item: string): Act | null {
    const { p } = this, age = itemAge(p.rules, item);
    // enough places for what is made: more only when not one is left for this item
    if (p.roomOf(item) > 0 && stocked(p.s, p.rules)) return null;
    const act = this.kinds((k) => !!k.gives?.capacity && (k.accepts ? k.accepts.includes(item) : (k.gives.storeAge ?? age) === age), (w) => (w.grow.archive ? -5000 : 0) + (w.kind.cost.every((c) => p.have(c.id) >= c.n) ? 1000 : 0) + w.kind.gives!.capacity! / 10, 2);
    // a few piles of its own, no more: full ones are emptied by what is made next. Not one place left and nothing
    // to pay a store with: more piles, or nothing more can be put away
    const stuck = p.roomOf(item) < STORE_STACK && !!act && act.do === "pay" && !!p.lacks(act.cost);
    const own = this.open("woodpile") && p.all("woodpile").length < (p.roomOf(item) < STORE_STACK ? 3 * PILES : PILES);
    return own && (stuck || !act) ? this.single(p.def("woodpile")) : act;
  }

  private reserves = () => this.p.role("depot").filter((d) => d.built && !this.p.land.isOutpost(d));
  /** Does what is dug find no place about the mines? They stop as soon as the first pile is full. */
  crammed(item: string): boolean {
    const { p } = this, posts = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item && !!p.def(q.build).extractor!.restPerMin);
    if (!posts.length || this.low(item) === false) return false;
    const depots = this.reserves();
    return posts.every((at) => depots.filter((d) => dist(d, at) < STORE_NEAR).reduce((n, d) => n + p.roomOf(item, [d]), 0) < STORE_STACK / 3);
  }

  /** Places for `item` where those who bring it go, when the reserves there are full though others are not. */
  storeBy(item: string): Act | null {
    const { p } = this, age = itemAge(p.rules, item), depots = this.reserves();
    const takes = (k: GrowKind) => !!k.gives?.capacity && (k.accepts ? k.accepts.includes(item) : (k.gives.storeAge ?? age) === age);
    for (const at of p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item)) {
      const near = depots.filter((d) => dist(d, at) < STORE_NEAR).sort((a, b) => dist(a, at) - dist(b, at));
      if (near.some((d) => p.roomOf(item, [d]) >= STORE_STACK)) continue;
      const homes = [...new Set(near.map((d) => p.s.placed.find((q) => q.id === (d.part?.of ?? d.id))!))].filter((q) => q?.grow);
      if (homes.some((q) => q.grow!.order?.units.some((u) => p.def(q.build).grows!.kinds.some((k) => k.id === u.kind && takes(k))))) return null;
      for (const q of homes) {
        const act = p.quarters.within(q, p.def(q.build).grows!.kinds.filter(takes).map((k) => k.id));
        if (act?.do === "pay") return act;
      }
      // no reserve there takes more: one of its own beside the post, once
      const own = allWays(p.rules).find((w) => takes(w.kind) && !w.grow.archive && gatesOf(p, w)?.length === 0);
      if (own && homes.length < 2 && !p.s.placed.some((q) => q.grow && !q.grow.grown.length && q.build === own.grow.id)) return p.quarters.place(own.grow, undefined, at);
    }
    return null;
  }

  /** Halls: places for more hands at the workshops of a quarter whose trades are all taken. */
  halls(): Act | null {
    const { p } = this;
    const busy = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q)).filter((q) => {
      const parts = p.s.placed.filter((x) => x.part?.of === q.id && (p.def(x.build).workshop || p.def(x.build).extractor));
      return parts.length > 0 && parts.every((x) => (x.part!.hands ?? 0) === 0 || this.crew(x) >= placesOf(p.def(x.build), x));
    });
    const ways = busy.flatMap((q) => p.def(q.build).grows!.kinds.filter((k) => k.gives?.hands).map((kind) => ({ grow: p.def(q.build), kind })));
    const act = ways.length ? p.quarters.more(ways, 0) : null;
    return act?.do === "pay" ? act : null;
  }

  /** Is there too little of this raw thing in the reserves? */
  low = (item: string) => this.p.have(item) < 60 + 25 * this.age;

  crew = (q: Placed) => this.p.s.citizens.filter((z) => z.job === q.id).length;

  /** Where the people walk the longest to work: the next homes are rather there. */
  farthest(): Point | undefined {
    const need = this.daily.note.needs.find((n) => n.kind === "far");
    return need && this.p.s.placed.find((q) => q.id === need.id && !this.p.land.isOutpost(q));
  }

  /** The reserves and their carriers go to the workshops that wait for them. */
  private pulls(def: BuildDef): Point | undefined {
    const { p } = this, holds = (id?: string) => !!id && ["depot", "relay"].includes(p.def(id).role);
    if (!def.grows?.kinds.some((k) => k.gives?.capacity || holds(k.gives?.work?.build))) return;
    const id = this.daily.worst(), worst = p.s.placed.find((q) => q.id === id && !p.land.isOutpost(q));
    if (p.s.age >= YOUNG || (worst && dist(worst, p.land.camp) <= YOUNG_REACH)) return worst;
    // young city: by the quarter that works the farthest from any reserve
    const stores = p.role("depot"), away = (q: Placed) => Math.min(Infinity, ...stores.map((d) => dist(d, q)));
    return p.s.placed.filter((q) => q.grow?.grown.length && dist(q, p.land.camp) <= YOUNG_REACH && p.s.placed.some((x) => x.part?.of === q.id && (p.def(x.build).workshop || p.def(x.build).extractor))).sort((a, b) => away(b) - away(a))[0];
  }

  /** More carriers, in reach of `at`: a building of their own in the rules that have one, else a block of a storage quarter. */
  relay(at?: Placed): Act | null {
    const { p } = this, def = p.def("relay");
    if (this.open("relay")) return this.single(def, at && { x: at.x, y: at.y });
    const ways = waysTo(p.rules, def), near = (q: Point) => !at || dist(q, at) < HABITS.relayReach;
    const stores = ways.flatMap((w) => p.quarters.of(w.grow.id).map((q) => ({ w, q }))), close = at && stores.find((x) => near(x.q));
    if (close) return p.quarters.within(close.q, [close.w.kind.id]) ?? p.quarters.more(ways, 8, at);
    const live = ways.filter((w) => gatesOf(p, w)?.length === 0).sort((a, b) => b.grow.age - a.grow.age)[0];
    // one still without its carriers comes first: the next one goes where they do not reach
    const waits = stores.some(({ w, q }) => !p.quarters.count(q, w.kind.id));
    return at && live && stores.length && !waits && stores.length < HABITS.relayPlaces ? p.quarters.place(live.grow, undefined, at) : p.quarters.more(ways, 8, at);
  }

  /** Carriers for the workshops of a trade (answers.ts). */
  serve = (trade: string): Act | null => this.answers.serve(trade);

  /** The things wanted, each with what it is worth to the town: `build` begins with the one worth the most. */
  private *wishes(): Generator<Wish> {
    const { p, age } = this, n = (id: string) => p.all(id).length;
    if (!n("campfire")) yield { why: "fire", worth: WORTH.fire(), act: () => this.single(p.def("campfire")) };
    if (p.s.ended) return; // the rocket left: what is made now is for the hold (colony.ts)
    const { goals } = this, people = this.people(), asked = this.asksPeople(), last = this.lastPeople(), goal = this.idle() < FEW_FREE ? Infinity : Math.max(PEOPLE[age - 1], last && last + SPARE), coming = p.s.families ?? 0, beds = this.beds() + p.quarters.coming((k) => k.gives?.beds ?? 0);
    if (goals[0]?.id !== this.told.id) this.told = { id: goals[0]?.id, since: p.s.time };
    // the beds come just in time: those of the people who can arrive while a home is built, not all of them at once
    // (they are what comes the slowest: as long as nobody is free, the next age wants them too)
    const soon = Math.min(goal, people + coming + Math.ceil(HABITS.homeLead * 60 / p.rules.settings.arrivalEvery));
    const wanted = Math.max(people + coming, soon, Math.min(goal, people + 2));
    const x: Pressures = { told: p.s.time - this.told.since, beds: Math.max(0, wanted - beds) / wanted, aged: p.s.time - (p.s.ageAt?.[p.s.age] ?? 0), carriers: 0 };
    // the quests of the age, the one in hand first, the others prepared beside it
    for (const [k, o] of goals.entries()) {
      // the stock counts for nothing here: that many more must be made
      if (o.when.type === "produced") this.asked.push({ id: o.when.item, n: p.have(o.when.item) + p.heaped(o.when.item) + o.when.n - (p.s.stats.produced[o.when.item] ?? 0) });
      yield { why: o.id, worth: k ? WORTH.next(k / goals.length, this.free()) : WORTH.quest(x), act: () => this.quest(o) };
    }
    // a deposit on the other side of the water: the research of the bridge
    const bridge = p.land.overWater && bridgeCost(p.s, p.rules) === undefined ? p.rules.unlocks.find((u) => u.effects.bridge !== undefined) : undefined;
    if (bridge) yield { why: "bridge", worth: WORTH.quest(x), act: () => {
      const gates = chain(p, bridge.id);
      return gates?.length ? { do: "study", gates } : null;
    } };
    // (at once when what feeds the city waits for it)
    for (const m of this.bill.monuments) if (!n(m.id) && (goals.length <= LAST_QUESTS || x.told > LASTS || age >= AT_ONCE || m.id === this.opens)) yield { why: "great work", worth: m.id === this.opens ? WORTH.quest(x) : WORTH.work(x), act: () => this.great(m) };
    // the families of a stage and the people the next one asks for wait for free beds
    const links = this.outlook?.links ?? [], come = links.find((l) => l.item === "people")?.minutes ?? 0, others = links.find((l) => l.item !== "people")?.minutes ?? 0;
    const urgent = beds < people + coming ? WORTH.beds(x) : 0, great = beds < soon ? asked > people && others < HABITS.ahead ? WORTH.stage(1) : WORTH.stage(come / Math.max(1, others)) : 0;
    // nobody is free: the hands are what lacks the most
    const arms = beds < Math.min(goal, people + coming + 3) ? WORTH.arms(this.idle()) : 0;
    if (urgent || great || arms || (people + 2 > beds && beds < goal && (this.idle() < 6 || age === 1))) yield { why: "beds", worth: Math.max(urgent, great, arms) || WORTH.beds(x), act: () => this.homes(this.farthest()) };
    // room for each thing the city makes: some blocks hold only what they list
    const full = [...this.bill.need.keys()].filter((item) => itemAge(p.rules, item) <= age && p.roomOf(item) < 40 + 10 * age);
    for (const item of full.sort((a, b) => p.roomOf(a) - p.roomOf(b)).slice(0, 4)) yield { why: `room for ${item}`, worth: 0.04 + 0.08 * (1 - p.roomOf(item) / (40 + 10 * age)), act: () => this.store(item) };
    // food: looked ahead, weighed by the hunger to come or by the one of today
    const larder = this.daily.larder(), hunger = this.daily.note.needs.find((n) => n.kind === "hunger")?.share ?? 0;
    if (larder.share || larder.later || larder.thin) yield { why: "food", worth: Math.max(larder.share, hunger, larder.later ? WORTH.beds(x) : 0, WORTH.food(larder.thin)), act: () => {
      const { now, study, opens } = this.answers.food();
      this.opens = opens;
      this.studies.first = study;
      return now ?? (study.length ? { do: "study", gates: study } : null);
    } };
    else this.studies.first = [];
    for (const w of this.betters()) yield { ...w, act: () => w.act };
    yield* this.late();
    for (const { need, act } of this.answers.all(new Set(this.outlook?.links.map((l) => l.item)))) yield { why: need.kind, worth: need.share, act };
    const shops = p.s.placed.filter((q) => (p.def(q.build).workshop || p.def(q.build).extractor) && !q.conf?.off && !p.land.isOutpost(q)).length;
    const porters = p.s.placed.reduce((k, q) => k + (p.def(q.build).role === "relay" && !p.def(q.build).carry && !p.land.isOutpost(q) ? placesOf(p.def(q.build), q) : 0), 0) + p.quarters.coming((k) => k.gives?.work && p.def(k.gives.work.build).role === "relay" ? 1 : 0);
    const crewed = Math.max(2, Math.min(shops * this.crews.porters, people * HABITS.porterShare));
    x.carriers = Math.max(0, crewed - porters) / crewed;
    if (age > 1 && shops && !this.crews.unladen() && (x.carriers || (p.s.age >= 5 && this.crews.starved() > porters / 6 && porters < people / 2 && !this.rests("carriers", 90)))) {
      yield {
        why: "carriers", worth: WORTH.carriers(x), act: () => {
          // beside the workshops that have no carriers near
          const far = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q) && p.s.placed.some((x) => x.part?.of === q.id && p.def(x.build).workshop) && !p.role("relay").some((r) => dist(r, q) < HABITS.relayReach));
          const act = this.relay(far.sort((q, r) => dist(q, p.land.camp) - dist(r, p.land.camp))[0]);
          return act?.do === "pay" ? { ...act, run: () => (this.visited.set("carriers", p.s.time), act.run()) } : act;
        },
      };
    }
    // a machine without power makes nothing: before one more trade
    for (const act of power(p, this)) yield { why: "power", worth: WORTH.power(), act: () => act };
    yield { why: "comfort", worth: WORTH.comfort(), act: () => p.quarters.comfort() };
    // the transport researches, one at a time (gros_porteurs first: it may help the carriers)
    const next = TRANSPORT.find((id) => !p.s.unlocks.includes(id) && (p.rules.unlocks.find((u) => u.id === id)?.age ?? 99) <= p.s.age), gates = next ? chain(p, next) : null;
    if (gates?.length) yield { why: "transport", worth: WORTH.transport(), act: () => this.studies.list.length ? null : { do: "study", gates } };
    const studies = p.s.placed.reduce((k, q) => k + (p.def(q.build).school && !q.build.startsWith("school") ? q.part?.n ?? 1 : 0), 0);
    if (studies < Math.min(STUDIES[age - 1], people / 7)) yield { why: "studies", worth: WORTH.studies(), act: () => this.kinds((k) => /^study/.test(k.gives?.work?.build ?? ""), (w) => Number(w.kind.gives!.work!.build.slice(5)), 1) };
    // the town wants a feast before the great work opens: its shops bring it sooner
    if (feteAsked(p.s, p.rules)) for (const id of SHOP_BUILDS) if (!p.all(id).length) yield { why: "feast", worth: WORTH.feast(), act: () => this.trade(p.def(id)) };
    if (age >= 2) {
      const dark = p.s.placed.find((q) => !q.part && !p.land.isOutpost(q) && (q.grow || p.def(q.build).extractor) && !p.s.placed.some((f) => p.def(f.build).light && dist(f, q) < LIGHT));
      if (dark && this.open("campfire")) yield { why: "light", worth: WORTH.light(), act: () => this.single(p.def("campfire"), { x: dark.x, y: dark.y - 4 }) };
      yield* this.trees();
    }
    // the square of the town, last of all: never while somebody has no bed
    if (this.beds() >= people) yield { why: "square", worth: WORTH.square(), act: () => dressSquare(p, p.quarters) };
  }

  /** What comes too slowly for the age, the slowest first, with whatever can be done for it. */
  private *late(): Generator<Wish> {
    const { outlook } = this;
    if (!outlook) return;
    const free = this.free(), made = new Set<string>(), costs = new Map<string, number>();
    // what somebody waits for today weighs as much as the time it costs them
    for (const n of this.daily.note.needs) if (n.item && ["site", "study", "input", "plants"].includes(n.kind)) costs.set(n.item, Math.max(costs.get(n.item) ?? 0, n.share));
    const list = outlook.links.filter((l) => l.item !== "people").map((l) => ({ l, worth: Math.max(WORTH.late(Means.late(l, outlook.best, this.goals.length), l, free), costs.get(l.item) ?? 0) }));
    for (const { l, worth } of list.filter((x) => x.worth > 0).sort((a, b) => b.worth - a.worth).slice(0, LINKS)) {
      // one more place without anybody for it gives nothing
      if (free <= HABITS.free && (l.cause === "places" || l.cause === "spent") && !costs.has(l.item)) continue;
      made.add(l.item);
      yield { why: `late ${l.item} (${l.cause})`, item: l.item, worth, act: () => this.answer(l.item, this.means.bring(l.item, l.minutes / outlook.best)) };
    }
    // what makes no piece of its own (an engine), or only beside another one
    for (const def of this.bill.missing.values()) if (![...outlook.links].some((l) => outs(def, l.item) > 0)) yield { why: "trade", worth: WORTH.trade(), act: () => this.trade(def, def.extractor ? 4 : 1) };
  }

  /** An answer as an act; one that says why nothing can be done is written down for the council. */
  private answer(item: string, a: Answer): Act | null {
    const { unsure } = this.daily.note;
    if (typeof a !== "string") return delete unsure[`manque ${item}`], a;
    unsure[`manque ${item}`] = `je ne sais pas quoi faire : ${a}`;
    return null;
  }

  /** The bonuses, looked at again every half minute: they need no more (bonuses.ts). */
  private betters(): Better[] {
    if (this.p.s.time - this.better.at >= 30) this.better = { at: this.p.s.time, list: better(this) };
    return this.better.list;
  }
  private better: { at: number; list: Better[] } = { at: -1e9, list: [] };

  /** What a nursery makes grow. */
  grown = (def: BuildDef) => harvestRuleFor(this.p.rules, def.planter!.sheet, def.planter!.label)?.gives?.id;

  /** A young city has nurseries enough: those that stand and those ordered. */
  planted(): boolean {
    const { p } = this;
    if (p.s.age >= HABITS.nurseryFrom) return false;
    let n = 0;
    for (const q of p.s.placed) {
      if (p.def(q.build).planter) n += placesOf(p.def(q.build), q);
      for (const u of q.grow?.order?.units ?? []) {
        const build = p.def(q.build).grows!.kinds.find((k) => k.id === u.kind)?.gives?.work?.build;
        if (build && p.def(build).planter) n += u.n * placesOf(p.def(build));
      }
    }
    return n >= HABITS.nurseryHands;
  }

  /** One more nursery of what `item` grows on, or its research (`share`: nurseries for each place that cuts); null: enough of them, or no hands for those there are. */
  nursery(item: string, study = true, share = HABITS.nurseries): Act | null {
    const { p } = this, cut = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item);
    const there = p.s.placed.filter((q) => p.def(q.build).planter && this.grown(p.def(q.build)) === item);
    if (!cut.length || this.planted() || there.length >= Math.max(1, Math.ceil(cut.length * share)) || there.some((q) => !q.built || !this.crew(q))) return null;
    // no more plants than those who pick them can take
    const sowed = there.reduce((n, q) => n + placesOf(p.def(q.build), q) * p.def(q.build).planter!.perMin, 0), taken = cut.reduce((n, q) => n + this.crew(q) * p.def(q.build).extractor!.perMin, 0);
    if (there.length && sowed >= taken) return null;
    for (const def of p.rules.builds) {
      const act = def.planter && def.age <= this.age && this.grown(def) === item ? this.trade(def, 4) : null;
      if (act && (study || act.do !== "study")) return act;
    }
    return null;
  }

  /**
   * Pickers and fields of the same plant go by pairs, quarter by quarter: one more picker where the ripe plants wait,
   * one more field where the pickers have none left. Null when each has its share, or when nothing there can be paid.
   */
  paired(item: string): Act | null {
    const { p } = this, post = p.rules.builds.find((b) => b.extractor?.item === item && b.hidden && b.age <= this.age);
    const field = p.rules.builds.find((b) => b.planter && b.age <= this.age && this.grown(b) === item);
    if (!post || !field || waysTo(p.rules, field).some((w) => gatesOf(p, w)?.length)) return null;
    const count = (home: Placed, build: string) => p.s.placed.reduce((n, q) => n + (q.part?.of === home.id && q.build === build ? q.part.n : 0), 0);
    const homes = waysTo(p.rules, post).flatMap((w) => p.quarters.of(w.grow.id).map((q) => ({ q, kind: w.kind.id })))
      .map((h) => ({ ...h, ripe: p.land.standing(h.q, field.planter!.radius, item), hands: count(h.q, post.id), beds: count(h.q, field.id) }));
    const pay = (home: Placed, kinds: string[]) => {
      const act = p.quarters.within(home, kinds);
      return act?.do === "pay" && !p.lacks(act.cost) ? act : null;
    };
    for (const h of homes.filter((x) => x.ripe >= (x.hands + 1) * RIPE).sort((x, y) => y.ripe - x.ripe)) {
      const act = pay(h.q, [h.kind]);
      if (act) return act;
    }
    const kinds = waysTo(p.rules, field).map((w) => w.kind.id);
    for (const h of homes.filter((x) => x.hands > x.beds && x.ripe < x.hands).sort((x, y) => (y.hands - y.beds) - (x.hands - x.beds))) {
      const act = pay(h.q, kinds);
      if (act) return act;
    }
    return null;
  }

  /**
   * No ground is rich enough in `item` for a new quarter: a post in the quarter that has the most of it about, and the
   * nursery that plants round it (`trees`), its research first. Null: nothing plants it, or no quarter has room.
   */
  sown(item: string): Act | null {
    const { p } = this, post = p.rules.builds.find((b) => b.extractor?.item === item && b.hidden && b.age <= this.age);
    const def = p.rules.builds.find((b) => b.planter && b.age <= this.age && this.grown(b) === item);
    if (!post || !def) return null;
    const gates = waysTo(p.rules, def).map((w) => gatesOf(p, w)).find((g) => g);
    if (!gates) return null;
    if (gates.length) return { do: "study", gates };
    const about = (q: Placed) => p.land.standing(q, def.planter!.radius, item);
    const homes = waysTo(p.rules, post).flatMap((w) => p.quarters.of(w.grow.id).map((q) => ({ q, kind: w.kind.id, n: about(q) }))).sort((a, b) => b.n - a.n);
    let dear: Act | null = null;
    for (const { q, kind } of homes) {
      const act = p.quarters.within(q, [kind]);
      if (act?.do !== "pay") continue;
      if (!p.lacks(act.cost)) return act;
      dear ??= act;
    }
    // no camp has room for its pickers and its field: a new one, once those that were founded have grown
    const grow = waysTo(p.rules, post)[0]?.grow, camps = grow ? p.quarters.of(grow.id) : [];
    return grow && camps.length && camps.every((q) => p.quarters.units(q) >= 4) ? p.quarters.place(grow) : dear;
  }

  /** Nurseries where the city cuts what its reserves lack. */
  private *trees(): Generator<Wish> {
    const items = new Set(this.p.rules.builds.flatMap((def) => def.planter && def.age <= this.age ? this.grown(def) ?? [] : []));
    const enough = (60 + 25 * this.age) * HABITS.treesAhead;
    for (const item of items) if (this.p.have(item) < enough) yield { why: `nursery for ${item}`, worth: WORTH.trees(1 - this.p.have(item) / enough), act: () => this.nursery(item, this.p.have("tablet") >= SPARE_TABLETS) };
  }

  /** Does what is wanted most, one thing; `orders`: only what is said and not done with the hands, several at once. */
  private *build(orders = false): Steps<boolean> {
    const { p, goals } = this, short = new Set<string>(), owed = p.quarters.owed(), ordering = new Set(p.s.placed.flatMap((q) => (q.grow?.order?.units ?? []).map((u) => `${q.build}.${u.kind}`)));
    /** What the city saves for others than `key`: a wish worth much more may still take from it. */
    const saved = (key: string, worth: number) => [...this.savings].flatMap(([k, s]) => k !== key && worth < s.worth * KEPT ? s.cost : []);
    /** What lacks for this price, beside `kept`. */
    const beside = (cost: Stack[], kept: Stack[], but?: Set<string>) => {
      const sum = new Map<string, number>();
      for (const c of kept) sum.set(c.id, (sum.get(c.id) ?? 0) + c.n);
      return p.lacks([...[...sum].map(([id, n]) => ({ id, n: Math.min(n, p.have(id)) })), ...cost], but);
    };
    const still = new Set<string>(), saves = (why: string) => [...this.savings.keys()].some((k) => k.startsWith(`${why}|`)), up = new Set<string>(), poor = new Set<string>();
    /** The first ones that lack something are saved for, from one round to the next. */
    const keep = (key: string, worth: number, cost: Stack[]) => {
      if (still.size >= SAVED || still.has(key)) return;
      still.add(key);
      this.savings.set(key, { worth, cost });
    };
    if (this.away) for (const c of this.inHand) owed.set(c.id, (owed.get(c.id) ?? 0) + c.n);
    let said = 0;
    this.asked = [];
    this.studies.list = [];
    this.lack = "";
    let k = 0, first: Stack[] | undefined;
    // the act of a wish is looked for when its turn comes; then it may be worth less, when its price takes long to gather
    const list = [...this.wishes()].map((w) => ({ ...w, rank: w.worth * (saves(w.why) ? KEPT : 1), found: undefined as Act | undefined }));
    while (list.length) {
      let at = 0;
      for (let i = 1; i < list.length; i++) if (list[i].rank > list[at].rank) at = i;
      const [w] = list.splice(at, 1), { why, worth } = w, act = w.found ?? w.act();
      if (!act || act.do === "wait") continue;
      if (act.do === "study") {
        for (const u of act.gates) if (!this.studies.list.includes(u)) this.studies.list.push(u);
        continue;
      }
      if (this.barred(act)) continue;
      if (!w.found) {
        // (what others wait for costs nothing more to the age)
        const rank = (w.rank - (w.item && up.has(w.item) ? 0 : this.price(act.cost))) / (1 + (why === goals[0]?.id || this.savings.has(`${why}|${act.what}`) ? 0 : this.daily.wait(act.cost) / HABITS.patience));
        if (rank <= 0) continue;
        if (list.some((x) => x.rank > rank)) {
          list.push({ ...w, rank, found: act });
          continue;
        }
      }
      // the planks of the next mine are not spent on what can wait
      const planks = act.cost.find((c) => c.id === "plank")?.n ?? 0;
      // the last ropes, where fiber grows no more, are for what is picked or sown: without them no plant would ever come back
      const ropes = act.cost.find((c) => c.id === "rope")?.n ?? 0;
      if (ropes && this.age > 1 && !act.what.startsWith("grow_harvest") && p.have("rope") + p.have("fiber") / 3 - ropes < SEED_ROPES && causeOf(this, "fiber").cause === "spent") continue;
      if (planks && this.age > 1 && CAN_WAIT.has(why) && p.have("plank") - planks < HABITS.planks) continue;
      // one after the other: the same piece again once the first has grown, but for what holds the age back
      if (act.order && ordering.has(act.what) && !why.startsWith("late") && why !== "beds") continue;
      // the same thing for another wish: it lacks as much
      if (poor.has(act.what)) continue;
      // the quest in hand and what the city saves for come before the orders in hand
      const key = `${why}|${act.what}`, mine = why === goals[0]?.id || this.savings.has(key), founds = !!w.item && up.has(w.item) && !makersOf(this, w.item).some((q) => q.built);
      const raw = founds ? p.lacks(act.cost, short) : mine ? beside(act.cost, saved(key, worth)) : beside(act.cost, [...[...owed].map(([id, n]) => ({ id, n })), ...saved(key, worth)], short);
      // what the hands would make it of is not what lacks when a workshop makes it
      const no = raw && !act.cost.some((c) => c.id === raw) ? act.cost.find((c) => p.have(c.id) < c.n && makersOf(this, c.id).some((q) => q.built))?.id ?? raw : raw;
      if (!no && orders && !act.order && (!mine || this.away)) {
        // for the hands, later: its price is kept
        for (const c of act.cost) owed.set(c.id, (owed.get(c.id) ?? 0) + c.n);
        continue;
      }
      if (!no) {
        if (!act.order) this.inHand = act.cost;
        const done = yield* act.run();
        if (!act.order) this.inHand = [];
        this.choose({ at: p.s.time, why, what: act.what, worth, done, ...(done ? {} : { lack: "no place" }) });
        this.savings.delete(key);
        if (done) {
          this.refused.delete(noPlace(act));
          p.note?.(`${why}: ${act.what}`);
          this.billed = -1e9;
          if (!orders || ++said >= ORDERS) return true;
          for (const c of act.cost) owed.set(c.id, (owed.get(c.id) ?? 0) + c.n);
          continue;
        }
        this.visited.set(noPlace(act), p.s.time);
        this.refused.set(noPlace(act), (this.refused.get(noPlace(act)) ?? 0) + 1);
        if (!this.lack) this.homeless = { trade: act.what, ...(act.item ? { item: act.item } : {}) };
        this.lack ||= `${act.what}: no place`;
        continue;
      }
      // what brings the thing it waits for is worth as much, and comes first
      if (!up.has(no)) {
        up.add(no);
        // its price is kept from now on; only what founds the trade it waits for may take from it
        keep(key, worth, act.cost);
        const had = list.findIndex((x) => x.item === no), way = had < 0 ? { why: `late ${no} (for ${why})`, item: no, worth, act: () => this.answer(no, this.means.bring(no)), found: undefined, rank: 0 } : list.splice(had, 1)[0];
        list.push({ ...w, found: act }, { ...way, worth: Math.max(way.worth, worth), rank: Math.max(way.rank, w.rank + 1e-6) });
        continue;
      }
      this.lack ||= `${act.what} (${why}): ${no}`;
      first ??= act.cost;
      // the city saves for the first ones: nothing of their price is spent on the next ones; then only what they lack is kept
      poor.add(act.what);
      keep(key, worth, act.cost);
      if (k++ < 6) for (const c of act.cost) if (p.lacks([c])) short.add(c.id);
      if (this.asked.length < 40) this.asked.push(...act.cost);
    }
    for (const k of [...this.savings.keys()]) if (!still.has(k)) this.savings.delete(k);
    this.asked.push(...this.upkeep.paving());
    if (orders) return said > 0;
    // nothing could be paid: what the first one waits for may be held in a full workshop
    if (first && (yield* p.relieve(first))) return true;
    for (const q of p.s.placed) {
      if (q.built && q.grow && !q.grow.grown.length && q.grow.order?.asked) this.daily.note.unsure[`quartier ${q.id}`] = "je ne sais pas quoi faire : son départ n'a pas de place, rien n'y pousse";
    }
    for (const [id, why] of p.land.stuck) this.daily.note.unsure[`place ${id}`] = why;
    return false;
  }

  /** What a price costs the age, in the measure of the wishes: the part it takes of what comes too slowly. */
  private price(cost: Stack[]): number {
    const { outlook } = this;
    return outlook ? Math.max(0, ...cost.map((c) => {
      const l = outlook.links.find((x) => x.item === c.id);
      return l ? Math.min(1, c.n / l.need) * WORTH.late(Means.late(l, outlook.best, this.goals.length), l, HANDS) : 0;
    })) : 0;
  }

  private choose(c: Choice): void {
    this.choices.push(c);
    if (this.choices.length > CHOICES) this.choices.shift();
  }

  raws(): string[] {
    return [...this.bill.need.keys()].filter((i) => this.p.world.of(i).length > 0 && this.p.land.source(i) && !this.p.rules.unlocks.some((u) => u.effects.ores?.includes(i) && !this.p.s.unlocks.includes(u.id)));
  }
}
