/**
 * The mayor: it looks, it chooses, its hands do. One decision at a time: finish the sites, bring the quarters what they
 * ordered, feed the research, do what is wanted most, bring what the far outposts dug, then work with its hands.
 *
 *   see/    the city as it stands          know/   what it foresees and remembers
 *   wish/   what it would like             lever/  what it can do about it
 *   choose/ which one, now                 act/    how it is done            place/  and where
 *
 * Each folder reads only those before it, but `act` and `place`, which serve them all. Everything is read from the
 * state, so a game can be taken up again from a save.
 */
import { carrierWish } from "../carriers/carrierGear.ts";
import { openChoices } from "../goals/choices.ts";
import { sight } from "../land/fog.ts";
import { Chores } from "./act/chores.ts";
import { Crews } from "./act/crews.ts";
import type { Hands } from "./act/hands.ts";
import type { MayorConfig } from "./config.ts";
import { jobs } from "./act/jobs.ts";
import { Hamlets } from "./act/hamlets.ts";
import { Outposts } from "./act/outposts.ts";
import type { Steps } from "./act/steps.ts";
import { Studies } from "./act/studies.ts";
import { Unstick } from "./act/unstick.ts";
import { Upkeep } from "./act/upkeep.ts";
import { Villages } from "./act/villages.ts";
import { Arbiter, NO_PLACE } from "./choose/arbiter.ts";
import { Knowledge, type Mind } from "./know/knowledge.ts";
import type { Choice, Outlook } from "./know/outlook.ts";
import type { Bill } from "./know/plan.ts";
import { Needs } from "./lever/needs.ts";
import { HABITS, loadHabits } from "./know/habits.ts";
import { current } from "./lever/power.ts";
import { chain, feeds, pulls } from "./lever/stores.ts";
import { siteOf } from "./place/site.ts";
import { type Atlas, explore } from "./see/atlas.ts";

export type { Mind } from "./know/knowledge.ts";

export class Brain {
  readonly know: Knowledge;
  private needs: Needs;
  readonly arbiter: Arbiter;
  readonly out: Outposts;
  readonly chores: Chores;
  readonly hamlets: Hamlets;
  private crews: Crews;
  private upkeep: Upkeep;
  private villages: Villages;
  private studies: Studies;
  private unstick: Unstick;
  private founded = false;
  private exploring?: Generator<void, Atlas>;
  private wishes?: ReadonlySet<string>;
  /** How far places are from the chain of each workshop, worked out once a decision. */
  private chains = new Map<string, ReturnType<typeof chain>>();

  private only?: ReadonlySet<string>;
  /** On orders: the wish of the order alone, and no other job. */
  private ordered = false;
  /** Seconds of real time the mayor has spent thinking. */
  thought = 0;

  /** `config`: the wishes and jobs it has (config.ts); absent: all the usual ones. */
  constructor(readonly p: Hands, config?: Pick<MayorConfig, "wishes" | "jobs" | "goals">) {
    loadHabits(p.rules);
    const know = this.know = new Knowledge(p, config?.goals === "path");
    this.needs = new Needs(know);
    this.out = new Outposts(know);
    this.chores = new Chores(know, this.out);
    p.meanwhile = () => this.chores.meanwhile();
    this.hamlets = new Hamlets(know);
    this.crews = new Crews(know);
    this.upkeep = new Upkeep(know);
    this.villages = new Villages(know);
    this.studies = new Studies(know);
    this.only = config?.jobs && new Set(config.jobs);
    this.wishes = config?.wishes && new Set(config.wishes);
    this.arbiter = new Arbiter(know, this.needs, () => this.upkeep.paving(), this.wishes);
    this.unstick = new Unstick({ b: know, means: this.needs.means, out: this.out, free: () => !this.ordered }, () => this.arbiter.first, (c) => this.arbiter.choices.push(c));
    p.quarters.pulls = (def) => pulls(know, def);
    p.quarters.feeds = (kind) => feeds(know, kind);
    p.quarters.chain = (kind) => {
      if (!this.chains.has(kind.id)) this.chains.set(kind.id, chain(know, kind));
      return this.chains.get(kind.id);
    };
    p.quarters.missed = (act) => know.memory.missed(act);
    p.quarters.lights = (build) => current(p, build);
    p.quarters.afar = this.hamlets;
    p.land.plan.closed = () => know.daily.note.moves.closed;
  }

  /** Is this step or job one of its config? */
  private does = (name: string): boolean => this.ordered ? false : !this.only || this.only.has(name);

  /** Only what the player asks, or all that its config says. */
  protected asked(only: boolean): void {
    this.ordered = only;
    this.arbiter.only = only ? new Set(["orders"]) : this.wishes;
  }

  // ---------- for those who watch ----------

  /** What the mayor knows, to keep with a game that is taken up again. */
  get mind(): Mind {
    return this.know.mind;
  }
  set mind(m: Mind) {
    this.know.mind = m;
  }

  /** What the first thing wanted lacked, in words. */
  get lack(): string {
    const { lacking } = this.know;
    return lacking ? lacking.what + (lacking.item ? `: ${lacking.item}` : "") : "";
  }
  get bill(): Bill {
    return this.know.bill;
  }
  get daily(): Knowledge["daily"] {
    return this.know.daily;
  }
  get outlook(): Outlook | null {
    return this.know.outlook;
  }
  get choices(): readonly Choice[] {
    return this.arbiter.choices;
  }
  /** What came of its acts: which ones help their wish, and which do not (know/lessons.ts). */
  get lessons(): Knowledge["lessons"]["list"] {
    return this.know.lessons.list;
  }
  crowded = (): boolean => this.know.crowded();
  /** All it would like at its last round and what each is worth, the most first. */
  wished(): { topic: string; why: string; item?: string; worth: number }[] {
    return this.arbiter.listed.map(({ topic, why, item, worth }) => ({ topic, why, item, worth })).sort((a, b) => b.worth - a.worth);
  }

  // ---------- one decision ----------

  /** One decision. Gives what was missing, or "" when something was done. */
  *step(): Steps<string> {
    const { p, know } = this, before = p.s.time, { lacking } = know;
    if (!p.s.atlas) return yield* this.explore();
    this.chains.clear();
    try {
      // the head goes on while the hands walk and dig: orders are given all along, from wherever the mayor is
      const work = this.decide();
      for (;;) {
        const next = this.timed(() => work.next());
        if (next.done) return next.value;
        yield next.value;
        if (!know.memory.rests("think", HABITS.every.afar)) this.timed(() => this.afar());
      }
    } finally {
      const time = p.s.time - before, known = (id?: string) => !!id && p.rules.items.some((x) => x.id === id);
      if (known(lacking?.item)) know.daily.waited({ kind: "site", item: lacking!.item }, time);
      else if (know.homeless && lacking?.item === NO_PLACE) know.daily.waited({ kind: "place", ...know.homeless }, time);
      if (!p.s.research && known(this.studies.held)) know.daily.waited({ kind: "study", item: this.studies.held }, time);
    }
  }

  /** The land explored once, a piece at each decision; nothing else until it is done. */
  private *explore(): Steps<string> {
    const { p } = this, next = this.timed(() => (this.exploring ??= explore(p.rules, p.world.reader, p.land.camp)).next());
    if (next.done) this.exploring = undefined, p.send({ type: "atlas", atlas: next.value });
    yield* p.wait(1);
    return "j'explore la carte";
  }

  private timed<T>(think: () => T): T {
    const from = performance.now();
    try {
      return think();
    } finally {
      this.thought += (performance.now() - from) / 1000;
    }
  }

  /** Looks at the city from afar and says what is only an order. */
  private afar(): void {
    const { know, arbiter, p } = this, { lacking, homeless } = know, { reason } = p;
    know.memory.mark("think");
    this.look();
    if (this.does("research")) this.studies.order();
    arbiter.away = true;
    // (an order takes no time: the steps end at once)
    for (const _ of arbiter.round(true));
    arbiter.away = false;
    [know.lacking, know.homeless] = [lacking, homeless];
    p.reason = reason;
  }

  /** The count of what is left, what holds it back, and who works where. */
  private look(): void {
    this.know.look();
    if (this.p.s.time - this.crews.staffed > HABITS.every.staff) this.crews.staff();
    this.needs.trains.retune();
  }

  private *decide(): Steps<string> {
    const { p, chores, upkeep, know: { memory } } = this;
    p.reason = undefined;
    yield* this.found();
    this.look();
    // a monument is done: the first bonus it offers
    if (this.does("research")) for (const c of openChoices(p.s, p.rules)) p.send({ type: "chooseBonus", build: c.build, option: c.options[0].id });
    if (this.does("welcome")) upkeep.welcome();
    if (this.does("research")) yield* this.studies.research();
    if (this.does("connect")) yield* upkeep.connect();
    if (this.does("restart")) {
      yield* upkeep.shells();
      if (yield* upkeep.restart()) return "";
    }
    if (this.does("trade")) this.villages.tend();
    const gear = this.does("gear") && carrierWish(p.s, p.rules);
    if (gear) p.send({ type: "equip", id: gear.id });
    if (this.does("pave")) upkeep.pave();
    // the head before the hands: all that is only an order is said at once, the carriers begin while the mayor walks
    if (!memory.rests("think", HABITS.every.think)) {
      memory.mark("think");
      yield* this.arbiter.round(true);
    }
    if (yield* this.unstick.tend()) return "";
    for (const job of jobs(this)) {
      // (the choice of the wishes is every mayor's)
      if (job.name !== "build" && job.name !== "overdue" && !this.does(job.name)) continue;
      p.reason = { topic: job.name };
      if (!(yield* job.run())) continue;
      p.note?.(`hands: ${job.name}`);
      return "";
    }
    if (this.does("hands")) yield* chores.hands();
    // nothing to do while a quarter waits for a place: back to the camp, not where the last search left him
    const { camp } = p.land;
    if (p.land.stuck.size && Math.hypot(p.pos.x - camp.x, p.pos.y - camp.y) > 6) yield* p.as("trip", () => p.walkTo(camp, 4));
    return this.lack;
  }

  /** Nothing stands yet: the city goes where the land is good. */
  private *found(): Steps {
    const { p } = this;
    if (this.founded) return;
    this.founded = true;
    if (p.s.age > 1 || p.s.citizens.length || !p.s.placed.every((q) => p.def(q.build).salvage)) return;
    p.land.camp = siteOf(p, p.land.camp);
    p.note?.(`city at ${p.land.camp.x},${p.land.camp.y}`);
    // nothing is planned on a land nobody has seen: he goes there first
    if (!sight(p.s, p.rules)(p.land.camp.x, p.land.camp.y)) yield* p.as("trip", () => p.walkTo(p.land.camp, 4));
  }
}
