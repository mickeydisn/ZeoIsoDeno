/**
 * The mayor's decisions, one at a time: finish the sites, bring the quarters what they ordered, feed the research,
 * order what is wanted most, bring what the far outposts dug, then work with its hands. What is wanted is read from
 * the quest first, as a player does, then from what the city lacks: beds, places, hands, trades. Everything is read
 * from the state, so a game can be taken up again from a save.
 */
import { feteAsked } from "../street.ts";
import { busiestUpgrade, KEEP, spareOf } from "../streets/busiest.ts";
import { roadKinds } from "../streets/stretch.ts";
import { STORE_STACK } from "../stacks.ts";
import { linkedIn, pileLimit, stocked } from "../limits.ts";
import { openChoices } from "../choices.ts";
import { peopleShort } from "../building.ts";
import { stagesDone } from "../monuments.ts";
import { groupSize } from "../settlers.ts";
import { SHOP_BUILDS } from "./idle.ts";
import { placesOf, wantedOf } from "../conf.ts";
import { launchMissing } from "../ending.ts";
import { growMissing } from "../growing.ts";
import type { GrowKind } from "../growTypes.ts";
import { powerFactor } from "../power.ts";
import { takesHands } from "../handHelp.ts";
import { itemAge } from "../levels.ts";
import { currentObjective, holds } from "../objectives.ts";
import { placeOf } from "../parts.ts";
import { tradeMove } from "../tradeAdvice.ts";
import { harvestRuleFor } from "../rules.ts";
import { availableBuilds } from "../state.ts";
import { tableBuilds } from "../tableWork.ts";
import type { BuildDef, ObjectiveDef, Placed, Point, Stack, UnlockDef } from "../types.ts";
import { bedsOf } from "../effects.ts";
import { missingInput } from "../workshops.ts";
import { inCapOf } from "../workshopStock.ts";
import { carrierWish } from "../carrierGear.ts";
import { Answers } from "./answers.ts";
import { joinQuarter } from "./crossing.ts";
import { Daily, type DailyNote, feeds, supplied } from "./daily.ts";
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

/** People wanted at each age (the quests of the long line ask 12, 30 and 45). */
const PEOPLE = [12, 26, 40, 56, 76, 96, 100, 112, 124];
/** Units of study wanted at each age. */
const STUDIES = [2, 3, 4, 5, 6, 7, 7, 7, 7];
const LIGHT = 24;
/** Quests looked at ahead of the one in hand. */
const AHEAD = 4;
/** Transport researches the robot takes on top of the quests, in this order (the port is a store now, not a transport). */
const TRANSPORT = ["gros_porteurs", "rail_electrique"];

/** Reserves of their own, at most, beside those of the quarters. */
const PILES = 8;
/** Beds beyond what a stage of a monument asks: some are always on their way. */
const SPARE = 4;

/** One wish: what it is for, and what to do for it. */
interface Wish {
  why: string;
  act: Act | null;
  /** Share of the time of all it is worth (worth.ts). */
  worth: number;
}

/** Tiles of a stretch of road, about: what is made for the next one. */
const STRETCH = 45;

/** The name under which an act that found no place rests. */
export const noPlace = (act: { what: string; item?: string }): string => `no ${act.what} ${act.item ?? ""}`;

/** Kept with a game that is taken up again. */
export interface Mind {
  daily: DailyNote;
  porters: number;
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
  /** What the next research waits for when none runs. */
  private held?: string;
  /** The last quarter that found no place, and what it is for. */
  private homeless: { trade: string; item?: string } | null = null;
  private studies: UnlockDef[] = [];
  readonly visited = new Map<string, number>();
  private out = new Outposts(this);
  /** What cost the people the most time lately. */
  readonly daily: Daily;
  private answers = new Answers(this);
  /** Carriers wanted for each workshop. */
  private porters = HABITS.porters;
  /** The trades that made enough: one worker less. */
  private eased = new Set<string>();

  constructor(readonly p: Hands) {
    this.daily = new Daily(p, () => this.bill ? this.raws() : [], () => this.review());
    p.seen = (s) => this.daily.look(s);
    p.quarters.pulls = (def) => this.pulls(def);
    p.land.plan.closed = () => this.daily.note.moves.closed;
  }

  /** What the mayor knows, to keep with a game that is taken up again. */
  get mind(): Mind {
    return structuredClone({ daily: this.daily.note, porters: this.porters });
  }
  set mind(m: Mind) {
    this.daily.note = { ...this.daily.note, ...structuredClone(m.daily) };
    this.porters = m.porters;
    this.ease();
  }

  /** The settings until the next review, from the needs of the last one. */
  review(): void {
    const { p } = this, needs = this.daily.note.needs;
    // workshops that wait for what the reserves hold want carriers; carriers that wait want none more
    const unserved = needs.reduce((n, x) => n + (x.kind === "full" || (x.kind === "input" && p.stored(x.item!) > 20) ? x.share : 0), 0), idle = needs.find((x) => x.kind === "carriers")?.share ?? 0;
    if (Math.abs(unserved - idle) > 0.01) this.porters = Math.min(HABITS.portersMost, Math.max(HABITS.portersLeast, this.porters + (unserved > idle ? 0.1 : -0.1)));
    this.ease();
  }

  private ease(): void {
    this.eased = new Set(this.daily.note.needs.flatMap((x) => x.kind === "glut" ? [x.trade!] : []));
  }

  get age() {
    return Math.min(9, this.p.s.age);
  }

  people = () => this.p.s.citizens.length;
  beds = () => this.p.s.placed.reduce((n, q) => n + (this.p.land.isOutpost(q) ? 0 : bedsOf(this.p.s, this.p.rules, q)), 0);
  /** Those of the city without a post of their own (a helper leaves its place when asked). */
  private idle = () => this.p.s.citizens.filter((z) => (z.job === null || z.helps) && z.phase !== "arriving" && !this.p.land.isOutpost(z)).length;
  /** More people without a post than the city will need, for all the stages of its great work: a group may leave for a village. */
  crowded = () => {
    const last = Math.max(0, ...(this.bill?.monuments ?? []).flatMap((m) => m.stages ?? []).map((x) => x.people ?? 0));
    return this.idle() > 12 && (last ? this.people() - groupSize(this.p.rules) >= last : this.people() >= PEOPLE[this.age - 1]);
  };
  /** The people the next stage of a great work of this age asks for (0: none). */
  private asksPeople = () => Math.max(0, ...(this.bill?.monuments ?? []).map((m) => m.stages?.[this.p.all(m.id)[0]?.stage ?? 0]?.people ?? 0));
  /** A research that waits for a stage of a monument not done yet. */
  private early = (u: UnlockDef) => !!u.stage && stagesDone(this.p.s, this.p.rules, u.stage.build) < u.stage.n;
  open = (id: string) => availableBuilds(this.p.s, this.p.rules).some((b) => b.id === id);
  /** Is something of this kind of answer known to fail for now? */
  rests = (k: string, seconds: number) => this.p.s.time - (this.visited.get(k) ?? -1e9) < seconds;

  /** One decision. Gives what was missing, or "" when something was done. */
  *step(): Steps<string> {
    const { p } = this, before = p.s.time, lack = this.lack, item = lack.split(": ")[1];
    try {
      return yield* this.decide();
    } finally {
      const time = p.s.time - before, known = (id?: string) => !!id && p.rules.items.some((x) => x.id === id);
      if (known(item)) this.daily.waited({ kind: "site", item }, time);
      else if (item === "no place") this.daily.waited({ kind: "place", trade: lack.split(": ")[0], ...this.homeless }, time);
      if (!p.s.research && known(this.held)) this.daily.waited({ kind: "study", item: this.held }, time);
    }
  }

  private *decide(): Steps<string> {
    const { p } = this;
    if (p.s.time - this.billed > 20) {
      this.bill = billOf(p, this.asked, this.studies);
      this.billed = p.s.time;
      p.quarters.wanted = new Set([...this.bill.missing.values()].map((d) => d.id));
    }
    if (p.s.time - this.staffed > 20) this.staff();
    // a monument is done: the first bonus it offers
    for (const c of openChoices(p.s, p.rules)) p.send({ type: "chooseBonus", build: c.build, option: c.options[0].id });
    this.welcome();
    yield* this.research();
    yield* this.connect();
    this.commerce();
    const gear = carrierWish(p.s, p.rules);
    if (gear) p.send({ type: "equip", id: gear.id });
    this.pave();
    for (const site of p.s.placed.filter((q) => !q.built && !p.def(q.build).salvage)) {
      const before = `${site.progress} ${JSON.stringify(site.due)}`;
      yield* this.monument(site);
      // far away: only with all it waits for
      if (p.land.isOutpost(site) && ((site.due && p.lacks(site.due)) || this.rests(`site ${site.id}`, 120))) continue;
      this.visited.set(`site ${site.id}`, p.s.time);
      if (p.land.isOutpost(site)) for (const c of site.due ?? []) yield* p.fetch(c.id, c.n);
      yield* p.work(site.id);
      const now = p.s.placed.find((q) => q.id === site.id);
      if (!now || now.built || `${now.progress} ${JSON.stringify(now.due)}` !== before) return "";
    }
    if (yield* this.grow()) return "";
    for (const q of p.s.placed) if (q.rise?.due.length && !p.land.isOutpost(q) && (yield* p.bringRise(q))) return "";
    for (const q of p.s.placed) if (p.def(q.build).herd && !this.rests(`herd ${q.id}`, 60) && (this.visited.set(`herd ${q.id}`, p.s.time), (yield* p.herd(q)))) return "";
    if (yield* this.out.haul()) return "";
    if (yield* this.sow()) return "";
    if (yield* this.build()) return "";
    if (yield* this.world()) return "";
    yield* this.hands();
    return this.lack;
  }

  /** A field sows from the reserves: the first wheat is picked by hand and put there. */
  private *sow(): Steps<boolean> {
    const { p } = this;
    if (!p.all("field").length || p.stored("grain") > 3 || !p.depots().length || !p.land.source("grain") || this.rests("sow", 240)) return false;
    this.visited.set("sow", p.s.time);
    const before = p.stored("grain");
    yield* p.pick("grain", 10, p.pos);
    if (!p.held("grain")) return false;
    yield* p.empty([]);
    return p.stored("grain") > before;
  }

  /**
   * No more people while the food would not last. A stage that waits for people is not held back by what is only
   * foreseen: they come as long as no more than one in ten is hungry today.
   */
  private full(): boolean {
    if (!this.daily.larder().share) return false;
    return this.asksPeople() <= this.people() || this.p.s.citizens.filter((z) => z.day?.hungry).length > this.people() / 10;
  }

  /** While the city is full, the free beds are closed: nobody more is drawn in. They open again after. */
  private welcome(): void {
    const { p } = this, note = this.daily.note, open = (id: number, beds: number | null) => p.send({ type: "configure", id, set: { beds } });
    const full = this.full(), asked = this.asksPeople();
    if (asked > this.people() && (full || (this.beds() <= this.people() && !this.homes()))) {
      note.unsure.people = `je ne sais pas quoi faire : l'étage attend ${asked} habitants, ${this.people()} sont là, ${full ? "la nourriture manque" : "aucune maison de plus n'est possible"}`;
    } else delete note.unsure.people;
    if (!full) {
      for (const q of p.s.placed) if (note.shut[q.id] !== undefined && q.conf?.beds === note.shut[q.id]) open(q.id, null);
      note.shut = {};
      return;
    }
    for (const [id, free] of homesNow(p.s, p.rules).free) {
      const q = p.s.placed.find((x) => x.id === id)!;
      // (beds somebody else closed stay as they are)
      if (p.land.isOutpost(q) || (q.conf?.beds !== undefined && q.conf.beds !== note.shut[id])) continue;
      note.shut[id] = bedsOf(p.s, p.rules, q) - free;
      open(id, note.shut[id]);
    }
  }

  /** The villages: a road, a trading post, a route, one move at a time (../tradeAdvice.ts). */
  private commerce(): void {
    const { p } = this;
    if (this.rests("trade", 30)) return;
    this.visited.set("trade", p.s.time);
    const move = tradeMove(p.s, p.rules, p.world.view);
    if (move) p.send(move.type === "tradeRoute" ? { ...move, mayor: true } : move);
  }

  /** One stretch of road bettered at times. What the first wish waits for is left alone, and what the works in hand need. */
  private pave(): void {
    const { p } = this;
    if (this.rests("pave", 90)) return;
    this.visited.set("pave", p.s.time);
    const free = spareOf(p.s, p.rules), wanted = this.lack.split(": ")[1];
    const next = busiestUpgrade(p.s, p.rules, (item) => item === wanted ? 0 : free(item), p.land.camp);
    if (next) p.send({ type: "repave", tiles: next.tiles, kind: next.kind });
  }

  /** What the next stretch of road takes: made and kept beside the rest, so that the roads get better all along the game. */
  private paving(): Stack[] {
    const kind = roadKinds(this.p.s, this.p.rules)[0], item = kind && this.p.rules.settings.pathKinds[kind].item;
    return item ? [{ id: item, n: KEEP + STRETCH }] : [];
  }

  /** What stands apart from the paths of the city is joined to them. */
  private *connect(): Steps {
    const { p } = this;
    for (const q of p.s.placed) {
      // joined, but far round the water: a bridge is tried again from time to time
      if (q.grow?.grown.length && !q.part && !p.land.isOutpost(q) && p.land.linked(q) && !this.rests(`round ${q.id}`, 600)) {
        this.visited.set(`round ${q.id}`, p.s.time);
        yield* joinQuarter(p, q);
      }
      if (q.part || (p.land.isOutpost(q) && !p.quarters.digs(q)) || p.def(q.build).salvage || p.def(q.build).pole || (q.grow && !q.grow.grown.length) || p.land.linked(q) || this.rests(`link ${q.id}`, 120)) continue;
      // its street first: two wide, along the plan of the city
      if (q.grow && p.land.plan.join(q)) p.land.plan.mend();
      if (p.land.linked(q)) continue;
      this.visited.set(`link ${q.id}`, p.s.time);
      const why = yield* joinQuarter(p, q);
      if (why) this.daily.note.unsure[`link ${q.id}`] = why;
    }
  }

  // ---------- buildings ----------

  /** Brings their pieces to the quarters that have an order. */
  private *grow(): Steps<boolean> {
    const { p } = this, left = (q: Placed) => growMissing(p.rules, q, q.input), now = (q: Placed) => p.s.placed.find((x) => x.id === q.id)!;
    // what the city has of it now, the rest when it is made
    const ready = p.s.placed.filter((x) => x.grow?.order && x.built && (!p.land.isOutpost(x) || p.quarters.digs(x)) && !this.rests(`bring ${x.id}`, 6))
      .map((q) => ({ q, missing: left(q).filter((m) => !p.lacks([{ id: m.id, n: Math.min(m.n, 8) }])) })).filter((x) => x.missing.length);
    if (!ready.length) return false;
    const [first] = ready, list = ready.sort((a, b) => dist(a.q, first.q) - dist(b.q, first.q)).slice(0, HABITS.round), before = list.map(({ q }) => JSON.stringify(left(q)));
    yield* p.supplyRound(list);
    const done = list.map(({ q }, i) => JSON.stringify(left(now(q))) !== before[i]);
    list.forEach(({ q }, i) => done[i] || this.visited.set(`bring ${q.id}`, p.s.time));
    return done.some(Boolean);
  }

  /** One more of this trade: a piece of a quarter, or a building. */
  trade(def: BuildDef, most = 1): Act | null {
    const { p } = this;
    if (def.hidden || def.tableOf) return p.quarters.more(waysTo(p.rules, def), most);
    const way = wayTo(p, def);
    if (!way) return null;
    return way.gates.length ? { do: "study", gates: way.gates } : this.single(def, def.extractor && p.land.source(def.extractor.item) || undefined);
  }

  /** A building of its own that digs what these posts pick (a quarry), beside a good place: three at most. */
  pit(def: BuildDef): Act | null {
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
    if (w.type === "unlocked") {
      const gates = chain(p, w.unlock);
      // waiting for the great work: it does not hold the great work back
      return !!gates?.length && !gates.some(this.early);
    }
    return w.type === "produced" || w.type === "crafted";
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
    if (this.full() && !homesNow(p.s, p.rules).homeless.length) return null;
    // nor a new wave of beds while those empty would not be fed
    if (this.daily.larder().later && this.asksPeople() <= this.people() && !homesNow(p.s, p.rules).homeless.length) return null;
    // the best home the city can pay now: beds first, but nothing it cannot make
    const pay = (w: Way) => w.kind.cost.every((c) => p.have(c.id) >= c.n || p.recipe(c.id)) ? 1000 : 0;
    return this.kinds((k) => !!k.gives?.beds && k.gives.beds > 1, (w) => pay(w) + w.kind.gives!.beds!, this.asksPeople() > this.beds() ? 30 : p.s.age < 3 ? 1 : 2, true, near);
  }

  /** Places for one item: a block that lists it, else one of its age (quarterRoom.ts, `accepts`). */
  private store(item: string): Act | null {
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

  /** Is there too little of this raw thing in the reserves? */
  low = (item: string) => this.p.have(item) < 60 + 25 * this.age;

  crew = (q: Placed) => this.p.s.citizens.filter((z) => z.job === q.id).length;

  /** People at a workshop that lacks what the reserves hold: too few carriers. */
  private starved = () => this.p.s.citizens.filter((z) => {
    const q = z.job !== null && z.why && ["input_empty", "reserve_not_linked"].includes(z.why.code) ? this.p.s.placed.find((x) => x.id === z.job) : undefined;
    const w = q && this.p.def(q.build).workshop, no = w && missingInput(q!, w);
    return !!no && this.p.stored(no) > 20;
  }).length;

  private atWork = (q: Placed) => this.p.s.citizens.filter((z) => z.job === q.id && !z.why).length;

  /** Where the people walk the longest to work: the next homes are rather there. */
  farthest(): Point | undefined {
    const need = this.daily.note.needs.find((n) => n.kind === "far");
    return need && this.p.s.placed.find((q) => q.id === need.id && !this.p.land.isOutpost(q));
  }

  /** The reserves and their carriers go to the workshops that wait for them. */
  private pulls(def: BuildDef): Point | undefined {
    const { p } = this, holds = (id?: string) => !!id && ["depot", "relay"].includes(p.def(id).role);
    if (!def.grows?.kinds.some((k) => k.gives?.capacity || holds(k.gives?.work?.build))) return;
    const id = this.daily.worst();
    return p.s.placed.find((q) => q.id === id && !p.land.isOutpost(q));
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

  /** The things wanted, each with what it is worth to the town: `build` begins with the one worth the most. */
  private *wishes(): Generator<Wish> {
    const { p, age } = this, n = (id: string) => p.all(id).length;
    if (!n("campfire")) yield { why: "fire", worth: WORTH.fire(), act: this.single(p.def("campfire")) };
    if (p.s.ended) return; // the rocket left: what is made now is for the hold (colony.ts)
    // the quest in hand, and what it needs before
    const quests: ObjectiveDef[] = [];
    for (let o = currentObjective(p.s, p.rules, "minute"); o && quests.length < AHEAD; o = p.rules.objectives.find((x) => x.id === o!.next) ?? null) quests.push(o);
    const seen = new Set<string>();
    const quest = function* (this: Brain, list: ObjectiveDef[], worth: number): Generator<Wish> {
      for (const o of list) {
        const act = this.quest(o);
        if (!act || act.do === "wait" || seen.has(JSON.stringify(act))) continue;
        yield { why: o.id, worth, act };
      }
    }.bind(this);
    const people = this.people(), asked = this.asksPeople(), goal = Math.max(PEOPLE[age - 1], asked && asked + SPARE), coming = p.s.families ?? 0, beds = this.beds();
    if (quests[0]?.id !== this.told.id) this.told = { id: quests[0]?.id, since: p.s.time };
    const wanted = Math.max(people + coming, asked && asked + SPARE, Math.min(goal, people + 2));
    const x: Pressures = { told: p.s.time - this.told.since, beds: Math.max(0, wanted - beds) / wanted, aged: p.s.time - (p.s.ageAt?.[p.s.age] ?? 0), carriers: 0 };
    yield* quest(quests.slice(0, 1), WORTH.quest(x));
    // the families of a stage and the people the next one asks for wait for free beds
    if (beds < people + coming || (asked && beds < asked + SPARE) || (people + 2 > beds && beds < goal && (this.idle() < 6 || age === 1))) yield { why: "beds", worth: asked && beds < asked + SPARE ? WORTH.stage() : WORTH.beds(x), act: this.homes(this.farthest()) };
    // room for each thing the city makes: some blocks hold only what they list
    const full = [...this.bill.need.keys()].filter((item) => itemAge(p.rules, item) <= age && p.roomOf(item) < 40 + 10 * age);
    for (const item of full.sort((a, b) => p.roomOf(a) - p.roomOf(b)).slice(0, 4)) yield { why: `room for ${item}`, worth: 0.04 + 0.08 * (1 - p.roomOf(item) / (40 + 10 * age)), act: this.store(item) };
    // food: looked ahead, weighed by the hunger to come or by the one of today
    const larder = this.daily.larder(), hunger = this.daily.note.needs.find((n) => n.kind === "hunger")?.share ?? 0;
    if (larder.share || larder.later) yield { why: "food", worth: Math.max(larder.share, hunger, larder.later ? WORTH.beds(x) : 0), act: this.answers.food() };
    for (const { need, act } of this.answers.all()) yield { why: need.kind, worth: need.share, act };
    const shops = p.s.placed.filter((q) => (p.def(q.build).workshop || p.def(q.build).extractor) && !q.conf?.off && !p.land.isOutpost(q)).length;
    const porters = p.s.placed.reduce((k, q) => k + (p.def(q.build).role === "relay" && !p.def(q.build).carry && !p.land.isOutpost(q) ? placesOf(p.def(q.build), q) : 0), 0);
    const crewed = Math.max(2, Math.min(shops * this.porters, people * HABITS.porterShare));
    x.carriers = Math.max(0, crewed - porters) / crewed;
    if (age > 1 && shops && (x.carriers || (p.s.age >= 5 && this.starved() > porters / 6 && porters < people / 2 && !this.rests("carriers", 90)))) {
      // beside the workshops that have no carriers near
      const far = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q) && p.s.placed.some((x) => x.part?.of === q.id && p.def(x.build).workshop) && !p.role("relay").some((r) => dist(r, q) < HABITS.relayReach));
      const act = this.relay(far.sort((q, r) => dist(q, p.land.camp) - dist(r, p.land.camp))[0]);
      yield { why: "carriers", worth: WORTH.carriers(x), act: act?.do === "pay" ? { ...act, run: () => (this.visited.set("carriers", p.s.time), act.run()) } : act };
    }
    // a machine without power makes nothing: before one more trade
    for (const act of power(p, this)) yield { why: "power", worth: WORTH.power(), act };
    // the trades that lack
    for (const def of this.bill.missing.values()) {
      const src = def.extractor && !def.hidden ? p.land.source(def.extractor.item) : null;
      if (src && p.land.isOutpost(src)) continue; // an outpost: see `trip`
      yield { why: "trade", worth: WORTH.trade(), act: src && wayTo(p, def)?.gates.length === 0 ? this.single(def, src) : this.trade(def, def.extractor ? 4 : 1) };
    }
    yield* quest(quests.slice(1), WORTH.next());
    yield { why: "comfort", worth: WORTH.comfort(), act: p.quarters.comfort() };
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
        yield { why: "transport", worth: WORTH.transport(), act: { do: "study", gates } };
        break;
      }
    }
    // the great work comes after the quests of the age, as the player is told
    if (!quests[0] || !this.ofAge(quests[0]) || p.s.time - this.told.since > 900) for (const m of this.bill.monuments) if (!n(m.id)) yield { why: "great work", worth: WORTH.work(x), act: this.great(m) };
    const studies = p.s.placed.reduce((k, q) => k + (p.def(q.build).school && !q.build.startsWith("school") ? q.part?.n ?? 1 : 0), 0);
    if (studies < Math.min(STUDIES[age - 1], people / 7)) yield { why: "studies", worth: WORTH.studies(), act: this.kinds((k) => /^study/.test(k.gives?.work?.build ?? ""), (w) => Number(w.kind.gives!.work!.build.slice(5)), 1) };
    // more of the trades that have too much to do
    const T = Math.max(4, this.horizon());
    const heavy = [...this.bill.minutes].flatMap(([trade, m]) => {
      const list = p.s.placed.filter((q) => tradeOf(p.def(q.build)) === trade && !p.land.isOutpost(q)), def = list[0] && p.def(list[0].build);
      if (!def || (def.extractor && !def.hidden)) return [];
      const places = list.reduce((k, q) => k + placesOf(def, q), 0);
      // all hands are at it and the reserves stay empty: one more post, whatever the count says
      const short = !!def.extractor && this.low(def.extractor.item) && list.reduce((k, q) => k + this.crew(q), 0) >= places;
      const load = Math.max(m / T - places * 0.9, short ? 1 : 0);
      return load > 0.4 ? [{ def, load }] : [];
    }).sort((a, b) => b.load - a.load);
    if (this.idle() > 1) for (const h of heavy.slice(0, 3)) yield { why: "more", worth: WORTH.more(), act: this.trade(h.def, h.def.extractor ? 4 : h.def.age <= 1 ? 2 : 1) ?? this.pit(h.def) };
    // the town wants a feast before the great work opens: its shops bring it sooner
    if (feteAsked(p.s, p.rules)) for (const id of SHOP_BUILDS) if (!p.all(id).length) yield { why: "feast", worth: WORTH.feast(), act: this.trade(p.def(id)) };
    if (heavy.length && this.idle() > 2) yield { why: "hands", worth: WORTH.hands(), act: this.halls() };
    if (age >= 2) {
      const dark = p.s.placed.find((q) => !q.part && !p.land.isOutpost(q) && (q.grow || p.def(q.build).extractor) && !p.s.placed.some((f) => p.def(f.build).light && dist(f, q) < LIGHT));
      if (dark && this.open("campfire")) yield { why: "light", worth: WORTH.light(), act: this.single(p.def("campfire"), { x: dark.x, y: dark.y - 4 }) };
      yield* this.trees();
    }
    // the square of the town, last of all: never while somebody has no bed
    const dress = beds >= people && dressSquare(p, p.quarters);
    if (dress) yield { why: "square", worth: WORTH.light(), act: dress };
  }

  /** What a nursery makes grow. */
  private grown = (def: BuildDef) => harvestRuleFor(this.p.rules, def.planter!.sheet, def.planter!.label)?.gives?.id;

  /** One more nursery of what `item` grows on, or its research (`share`: nurseries for each place that cuts); null: enough of them, or no hands for those there are. */
  nursery(item: string, study = true, share = HABITS.nurseries): Act | null {
    const { p } = this, cut = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item);
    const there = p.s.placed.filter((q) => p.def(q.build).planter && this.grown(p.def(q.build)) === item);
    if (!cut.length || there.length >= Math.max(1, Math.ceil(cut.length * share)) || there.some((q) => !q.built || !this.crew(q))) return null;
    for (const def of p.rules.builds) {
      const act = def.planter && def.age <= this.age && this.grown(def) === item ? this.trade(def, 4) : null;
      if (act && (study || act.do !== "study")) return act;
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
    for (const { q, kind } of homes) {
      const act = p.quarters.within(q, [kind]);
      if (act?.do === "pay") return act;
    }
    return null;
  }

  /** Nurseries where the city cuts what its reserves lack. */
  private *trees(): Generator<Wish> {
    const items = new Set(this.p.rules.builds.flatMap((def) => def.planter && def.age <= this.age ? this.grown(def) ?? [] : []));
    for (const item of items) if (this.low(item)) yield { why: `nursery for ${item}`, worth: WORTH.trees(1 - this.p.have(item) / (60 + 25 * this.age)), act: this.nursery(item, false) };
  }

  private *build(): Steps<boolean> {
    const { p } = this, short = new Set<string>();
    this.asked = [];
    this.studies = [];
    this.lack = "";
    let k = 0, first: Stack[] | undefined;
    // worth less when the city has to wait long to pay for it
    const rank = ({ worth, act }: Wish) => worth / (1 + (act?.do === "pay" ? this.daily.wait(act.cost) / HABITS.patience : 0));
    for (const { why, act } of [...this.wishes()].map((w) => ({ ...w, rank: rank(w) })).sort((a, b) => b.rank - a.rank)) {
      if (!act || act.do === "wait") continue;
      if (act.do === "study") {
        for (const u of act.gates) if (!this.studies.includes(u)) this.studies.push(u);
        continue;
      }
      if (this.rests(noPlace(act), 90)) continue;
      const no = p.lacks(act.cost, short);
      if (!no) {
        if (yield* act.run()) {
          p.note?.(`${why}: ${act.what}`);
          this.billed = -1e9;
          return true;
        }
        this.visited.set(noPlace(act), p.s.time);
        if (!this.lack) this.homeless = { trade: act.what, ...(act.item ? { item: act.item } : {}) };
        this.lack ||= `${act.what}: no place`;
        continue;
      }
      this.lack ||= `${act.what} (${why}): ${no}`;
      first ??= act.cost;
      // what the first ones wait for is not spent on the next ones
      if (k++ < 6) for (const c of act.cost) if (p.lacks([c])) short.add(c.id);
      if (this.asked.length < 40) this.asked.push(...act.cost);
    }
    this.asked.push(...this.paving());
    // nothing could be paid: what the first one waits for may be held in a full workshop
    if (first && (yield* p.relieve(first))) return true;
    for (const q of p.s.placed) {
      if (q.built && q.grow && !q.grow.grown.length && q.grow.order?.asked) this.daily.note.unsure[`quartier ${q.id}`] = "je ne sais pas quoi faire : son départ n'a pas de place, rien n'y pousse";
    }
    for (const [id, why] of p.land.stuck) this.daily.note.unsure[`place ${id}`] = why;
    return false;
  }

  /** The materials of the next stage of a monument, in the bag and the reserves beside it. */
  private *monument(site: Placed): Steps {
    const { p } = this, def = p.def(site.build), stage = def.stages?.[site.stage ?? 99];
    if (!stage || site.due || peopleShort(p.s, def, site)) return;
    const f = site.costFactor ?? 1;
    const cost = stage.cost.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * f)) }));
    if (site.progress < (site.stage! / def.stages!.length) - 1e-6 || p.lacks(cost)) return;
    yield* p.empty(cost);
    // the outputs of the workshops do not count for the monument: they go to the bag
    for (const c of cost) if (p.held(c.id) + p.stored(c.id, p.depots(site, 29)) < c.n) yield* p.fetch(c.id, c.n);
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
    // the settings below change neither the paths nor the buildings: who is linked to whom is worked out once
    const linked = linkedIn(p.s, p.rules);
    const wanted = this.lack.split(": ")[1], larder = this.daily.larder();
    // the food posts are manned as long as the reserves alone do not hold the days wanted
    const short = larder.share > 0 || larder.later || larder.stock < larder.mouths * HABITS.foodDays;
    // what the sites waited for since the last review is made by all the hands that fit, as what the first wish lacks
    const waited = [wanted, ...this.daily.note.needs.flatMap((n) => n.kind === "site" ? n.item! : [])].filter(Boolean);
    this.staffed = p.s.time;
    const byTrade = new Map<string, Placed[]>();
    for (const q of p.s.placed) {
      const def = p.def(q.build), t = tradeOf(def);
      if (q.built && (def.workshop || def.extractor)) (byTrade.get(t) ?? byTrade.set(t, []).get(t)!).push(q);
    }
    for (const [trade, list] of byTrade) {
      const def = p.def(list[0].build), table = !!def.tableOf, minutes = this.bill.minutes.get(trade) ?? 0;
      const item = def.extractor?.item ?? def.workshop!.out[0].id, stock = p.have(item);
      const near = list.filter((q) => !p.land.isOutpost(q));
      const base = !table && ["wood", "stone", "fiber", "meat", "root", "plank", "cutstone", "rope"].includes(item) && this.low(item);
      let rest = Math.max(minutes / T, minutes > 0 || base ? 0.5 : 0);
      // what the first wish waits for is made by all the hands that fit
      const first = list.some((q) => tableBuilds(p.rules, q).concat(def).some((b) => waited.some((id) => outs(b, id) > 0)));
      if (first) rest = Math.max(rest, table ? 1 : 3);
      // what the land gives and the reserves lack: everybody who has nothing else to do
      if (def.extractor && rest > 0 && this.low(item)) rest = Math.max(rest, near.reduce((n, q) => n + this.crew(q), 0) + this.idle() - HABITS.free);
      // the food would not last: every post that brings some is taken, by those with nothing better to do first
      // (one that stops for enough stock is let go while no hunger is foreseen)
      const feed = short && !table && feeds(p.rules, def) && supplied(p, def) && !(this.eased.has(trade) && !larder.share && !larder.later);
      if (feed) rest = Math.max(rest, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0));
      // yesterday it had made enough: hands for the others
      if (this.eased.has(trade) && !feed && !first && !this.low(item)) rest = Math.min(rest, Math.max(0.5, near.reduce((n, q) => n + placesOf(p.def(q.build), q), 0) - 1));
      const priority = feed || first || (!table && stock < 12 && minutes > 0) || item === "wood" ? 2 : 1;
      for (const q of list) {
        // nothing left to take about it: one person stays to see it, the others go where they are of use
        const far = p.land.isOutpost(q), places = q.empty === "plants_gone" ? 1 : placesOf(p.def(q.build), q);
        let crew = far ? (minutes > 0 || p.stored(item, p.depots(q, 20)) < 150 ? places : 0) : Math.min(places, Math.max(0, Math.ceil(rest - 0.15)));
        rest -= crew;
        // nobody asked for it, but it has what it needs: it goes on, up to a small stock
        if (!crew && !far && !table && stock < 30 + 10 * this.age && (def.workshop?.in ?? []).every((c) => p.have(c.id) > 40)) crew = 1;
        const set: Record<string, unknown> = {};
        // one stack for each building that makes it, more only while a price waited for asks for it all at once
        const limit = Math.max(...(table ? tableBuilds(p.rules, q).map((b) => b.workshop!.out[0].id) : [item]).map((id) =>
          Math.max(pileLimit(p.s, p.rules, id, linked), Math.ceil(this.asked.reduce((n, c) => n + (c.id === id ? c.n : 0), 0)))));
        if (q.conf?.stopAt !== limit) set.stopAt = limit;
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
    // the nurseries of what lacks are served first
    for (const q of p.s.placed) {
      const def = p.def(q.build), item = q.built && def.planter && this.grown(def);
      const priority = item && this.low(item) ? 2 : 1;
      if (item && (q.conf?.priority ?? 1) !== priority) p.send({ type: "configure", id: q.id, set: { priority } });
      // a full grove keeps one planter
      if (item && q.part && priority === 1 && wantedOf(def, q) > 1 && p.s.citizens.some((z) => z.job === q.id && z.why?.code === "grove_full")) p.send({ type: "configure", id: q.id, set: { crew: 1 } });
      else if (item && q.part && priority === 2 && q.conf?.crew === 1) p.send({ type: "configure", id: q.id, set: { crew: placesOf(def, q) } });
    }
    this.rest();
  }

  /** Carriers that had nothing to carry at the last review leave some of their places, and take them back after. */
  private rest(): void {
    const { p } = this, idle = this.daily.note.needs.find((n) => n.kind === "carriers")?.share ?? 0;
    const kept = idle > 0.12 ? 0.6 : idle > 0.06 ? 0.75 : 1;
    for (const q of p.role("relay")) {
      const def = p.def(q.build);
      if (!q.built || def.carry || p.land.isOutpost(q)) continue;
      const places = placesOf(def, q), crew = Math.ceil(places * kept);
      if (wantedOf(def, q) !== crew) p.send({ type: "configure", id: q.id, set: { crew } });
    }
  }

  // ---------- research ----------

  private *research(): Steps {
    const { p } = this, now = p.s.research?.unlock;
    // the research the quest or the first wish waits for comes before the others, even one that runs
    const first = this.studies.filter((u) => !p.s.unlocks.includes(u.id));
    // one whose price nothing here can make yet would stop all the others
    const can = (u: UnlockDef) => {
      const fed = p.s.research?.unlock === u.id ? p.s.research.fed : p.s.kept?.[u.id] ?? {};
      return u.cost.every((c) => p.have(c.id) >= c.n - (fed[c.id] ?? 0) || p.recipe(c.id) || p.world.of(c.id).length > 0 || p.s.placed.some((q) => q.built && outs(p.def(q.build), c.id) > 0 && !p.land.isOutpost(q)));
    };
    const run0 = p.rules.unlocks.find((u) => u.id === now), held = !!run0 && can(run0);
    const ready = (list: UnlockDef[]) => list.filter((u) => u.id !== now && !this.early(u) && can(u)).filter((u) => !p.s.unlocks.includes(u.id) && (u.needs ?? []).every((n) => p.s.unlocks.includes(n)));
    const next = ready(first)[0] ?? (held ? undefined : ready(this.bill.unlocks).sort((a, b) => a.cost.reduce((n, c) => n + c.n, 0) - b.cost.reduce((n, c) => n + c.n, 0))[0]);
    if (next && next.id !== now && !(held && first.some((u) => u.id === now))) {
      const no = p.send({ type: "research", unlock: next.id }).some((e) => e.type === "refused");
      if (!no) this.billed = -1e9;
    }
    const stuck = p.s.research ? undefined : first.find((u) => (u.needs ?? []).every((n) => p.s.unlocks.includes(n)) && !this.early(u));
    this.held = stuck?.cost.find((c) => p.have(c.id) < c.n)?.id;
    const run = p.s.research, u = run && p.rules.unlocks.find((x) => x.id === run.unlock);
    if (!u || p.land.isOutpost(p.pos)) return;
    for (const c of u.cost) {
      const left = c.n - (run!.fed[c.id] ?? 0);
      if (left <= 0 || p.held(c.id) >= Math.min(left, 3)) continue;
      const stock = p.have(c.id);
      if (stock > 0) yield* p.take(c.id, Math.min(left, 20));
      else if (p.recipe(c.id) && !p.lacks([{ id: c.id, n: Math.min(5, left) }])) yield* p.fetch(c.id, Math.min(5, left));
    }
    // no carrier yet: the player brings the vials to the studies too
    if (p.role("relay").length) return;
    const school = p.role("school")[0];
    if (school) for (const c of u.cost) if (p.held(c.id) > 4) ((yield* p.walkTo(school, 2)), p.send({ type: "deposit", id: school.id, item: c.id, n: p.held(c.id) - 3 }));
  }

  // ---------- the player's hands ----------

  raws(): string[] {
    return [...this.bill.need.keys()].filter((i) => this.p.world.of(i).length > 0 && this.p.land.source(i) && !this.p.rules.unlocks.some((u) => u.effects.ores?.includes(i) && !this.p.s.unlocks.includes(u.id)));
  }

  private *hands(): Steps {
    const { p } = this;
    // no carrier, or workshops that wait for what the reserves hold: the player brings it
    if ((!p.role("relay").length || this.starved() > 0) && (yield* this.feed())) return;
    if (yield* this.fuel()) return;
    if (yield* this.lend()) return;
    // what the hands know how to make and a workshop asks for (pots, wheels, pistons)
    for (const q of p.s.placed.filter((x) => x.built && !x.conf?.off && !p.land.isOutpost(x) && !p.def(x.build).tableOf)) {
      const w = p.def(q.build).workshop;
      for (const c of w?.in ?? []) {
        const n = Math.min(10, this.bill.need.get(c.id) ?? 0);
        if (n < 1 || !p.recipe(c.id) || p.have(c.id) + Hands.in(q.input, c.id) >= Math.max(4, c.n * 2) || p.lacks([{ id: c.id, n: n + p.have(c.id) }])) continue;
        yield* p.fetch(c.id, n + p.have(c.id));
        yield* p.walkTo(q, 2);
        return void p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(p.held(c.id), inCapOf(p.s, p.rules, q, c.id) - Hands.in(q.input, c.id)) });
      }
    }
    const tool = ["axe", "pickaxe", "knife"].find((t) => !p.s.tools.includes(t));
    if (tool && p.all("slab")[0]?.built && (yield* p.craft(tool))) return;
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
      yield* p.empty();
      return yield* p.wait(4);
    }
    if (top.far) return yield* this.out.trip(top.item, top.src, top.need);
    yield* p.empty([]);
    yield* p.pick(top.item, Math.max(20, Math.min(top.need, 60)), p.pos);
    yield* p.empty([]);
  }

  /** The first coal of a new engine is brought by hand. */
  private *fuel(): Steps<boolean> {
    const { p } = this;
    for (const q of p.s.placed) {
      const f = q.built && p.def(q.build).power?.fuel;
      if (!f || Hands.in(q.input, f.item) > 2 || p.have(f.item) < 5 || this.rests(`fuel ${q.id}`, 60)) continue;
      this.visited.set(`fuel ${q.id}`, p.s.time);
      yield* p.take(f.item, 20);
      yield* p.walkTo(q, 2);
      if (p.send({ type: "deposit", id: q.id, item: f.item, n: p.held(f.item) }).some((e) => e.type === "deposited")) return true;
    }
    return false;
  }

  /** What is waited for comes out of a workshop: the hands go there (handHelp.ts), or to the one that makes what it lacks. */
  private *lend(): Steps<boolean> {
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
      if (q && (yield* p.help(q, 6))) return true;
    }
    return false;
  }

  /** Without a carrier the player feeds the workshops and empties them. */
  private *feed(): Steps<boolean> {
    const { p } = this;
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

  // ---------- the world: parts of the capsule, the launch ----------

  private *world(): Steps<boolean> {
    const { p } = this, { rules } = p;
    for (const part of rules.parts ?? []) {
      if (part.age > p.s.age || p.s.found?.[part.id] !== undefined || this.people() < 5 || !p.role("relay").length) continue;
      if (p.s.time - (this.visited.get(part.id) ?? -1e9) < 600) continue;
      this.visited.set(part.id, p.s.time);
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
