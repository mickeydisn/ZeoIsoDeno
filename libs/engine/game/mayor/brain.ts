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
import type { Placed } from "../types.ts";
import { Chores } from "./act/chores.ts";
import { Crews } from "./act/crews.ts";
import type { Hands } from "./act/hands.ts";
import { Larders } from "./act/larders.ts";
import { Hamlets } from "./act/hamlets.ts";
import { Outposts } from "./act/outposts.ts";
import type { Steps } from "./act/steps.ts";
import { Studies } from "./act/studies.ts";
import { Unstick } from "./act/unstick.ts";
import { Upkeep } from "./act/upkeep.ts";
import { Arbiter, NO_PLACE } from "./choose/arbiter.ts";
import { EIGHTH } from "./know/hauls.ts";
import { Knowledge, type Mind } from "./know/knowledge.ts";
import type { Choice, Outlook } from "./know/outlook.ts";
import type { Bill } from "./know/plan.ts";
import { Needs } from "./lever/needs.ts";
import { HABITS } from "./know/habits.ts";
import { current } from "./lever/power.ts";
import { feeds, pulls } from "./lever/stores.ts";
import { wishes } from "./wish/list.ts";
import { siteOf } from "./place/site.ts";

export type { Mind } from "./know/knowledge.ts";

/** Seconds between two rounds of orders, while the hands are busy far away and at home. */
const AFAR = 30, THINK = 20;
/** Seconds between two looks at who works where. */
const STAFFED = 20;
/** Without carriers: seconds between two rounds of the full workshops. */
const ALONE = 45;
/** Seconds before the same far site, or the same herd, is gone to again. */
const SITE_AGAIN = 120, HERD_AGAIN = 60;

export class Brain {
  readonly know: Knowledge;
  private needs: Needs;
  private arbiter: Arbiter;
  private out: Outposts;
  private chores: Chores;
  private hamlets: Hamlets;
  private crews: Crews;
  private upkeep: Upkeep;
  private studies: Studies;
  private larders: Larders;
  private unstick: Unstick;
  private founded = false;

  constructor(readonly p: Hands) {
    const know = this.know = new Knowledge(p);
    this.needs = new Needs(know);
    this.out = new Outposts(know);
    this.chores = new Chores(know, this.out);
    this.hamlets = new Hamlets(know);
    this.crews = new Crews(know);
    this.upkeep = new Upkeep(know);
    this.studies = new Studies(know);
    this.larders = new Larders(know);
    this.arbiter = new Arbiter(know, this.needs, () => this.upkeep.paving());
    this.unstick = new Unstick(know, () => this.arbiter.first, (c) => this.arbiter.choices.push(c));
    know.reviewed = () => this.crews.review();
    p.quarters.pulls = (def) => pulls(know, def);
    p.quarters.feeds = (kind) => feeds(know, kind);
    p.quarters.missed = (act) => HABITS.lever.retry > 0 && know.memory.missedIn(act, HABITS.lever.retry);
    p.quarters.lights = (build) => current(p, build);
    p.quarters.afar = this.hamlets;
    p.land.plan.closed = () => know.daily.note.moves.closed;
  }

  // ---------- for those who watch ----------

  /** What the mayor knows, to keep with a game that is taken up again. */
  get mind(): Mind {
    return this.know.mind;
  }
  set mind(m: Mind) {
    this.know.mind = m;
    this.crews.ease();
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
  /** All it would like now and what each is worth, the most first (reads only: no act is looked for). */
  wished(): { topic: string; why: string; item?: string; worth: number }[] {
    return [...wishes(this.know, this.needs)].map(({ topic, why, item, worth }) => ({ topic, why, item, worth })).sort((a, b) => b.worth - a.worth);
  }

  // ---------- one decision ----------

  /** One decision. Gives what was missing, or "" when something was done. */
  *step(): Steps<string> {
    const { p, know } = this, before = p.s.time, { lacking } = know;
    try {
      // the head goes on while the hands walk and dig: orders are given all along, from wherever the mayor is
      const work = this.decide();
      for (;;) {
        const next = work.next();
        if (next.done) return next.value;
        yield next.value;
        if (!know.memory.rests("think", AFAR)) this.afar();
      }
    } finally {
      const time = p.s.time - before, known = (id?: string) => !!id && p.rules.items.some((x) => x.id === id);
      if (known(lacking?.item)) know.daily.waited({ kind: "site", item: lacking!.item }, time);
      else if (know.homeless && lacking?.item === NO_PLACE) know.daily.waited({ kind: "place", ...know.homeless }, time);
      if (!p.s.research && known(this.studies.held)) know.daily.waited({ kind: "study", item: this.studies.held }, time);
    }
  }

  /** Looks at the city from afar and says what is only an order. */
  private afar(): void {
    const { know, arbiter } = this, { lacking, homeless } = know;
    know.memory.mark("think");
    this.look();
    this.studies.order();
    arbiter.away = true;
    // (an order takes no time: the steps end at once)
    for (const _ of arbiter.round(true));
    arbiter.away = false;
    [know.lacking, know.homeless] = [lacking, homeless];
  }

  /** The count of what is left, what holds it back, who works where, and what the larders fetch. */
  private look(): void {
    this.know.look();
    if (this.p.s.time - this.crews.staffed > STAFFED) this.crews.staff();
    this.needs.trains.retune();
    this.larders.serve();
  }

  private *decide(): Steps<string> {
    const { p, chores, upkeep, know: { memory } } = this;
    this.found();
    this.look();
    // a monument is done: the first bonus it offers
    for (const c of openChoices(p.s, p.rules)) p.send({ type: "chooseBonus", build: c.build, option: c.options[0].id });
    upkeep.welcome();
    yield* this.studies.research();
    yield* upkeep.connect();
    if (yield* upkeep.restart()) return "";
    upkeep.commerce();
    const gear = carrierWish(p.s, p.rules);
    if (gear) p.send({ type: "equip", id: gear.id });
    upkeep.pave();
    // the head before the hands: all that is only an order is said at once, the carriers begin while the mayor walks
    if (!memory.rests("think", THINK)) {
      memory.mark("think");
      yield* this.arbiter.round(true);
    }
    if (yield* this.unstick.tend()) return "";
    for (const work of this.works()) if (yield* work()) return "";
    yield* chores.hands();
    return this.lack;
  }

  /** The works of the hands, in their order: the first that does something is the decision. */
  private works(): (() => Steps<boolean>)[] {
    const { p, chores, out, know: { memory } } = this;
    return [
      () => chores.aside(),
      // with no seed left nothing grows back: a few minutes of its hands save days
      () => chores.seeds(),
      // what holds the age back and lies far away comes before the pieces of the quarters
      () => out.haul(true),
      () => chores.dig(),
      () => this.sites(),
      // where no carrier comes the full workshops stop until the hands take what they hold: that comes before one more delivery
      () => this.relieve(),
      () => this.overdue(),
      () => chores.grow(),
      () => this.hamlets.tend(),
      () => this.each((q) => !!q.rise?.due.length && !p.land.isOutpost(q), (q) => p.bringRise(q)),
      () => this.each((q) => !!p.def(q.build).herd && !memory.rests(`herd ${q.id}`, HERD_AGAIN), (q) => (memory.mark(`herd ${q.id}`), p.herd(q))),
      () => out.haul(),
      () => chores.sow(),
      () => chores.rope(),
      () => this.build(),
      () => chores.world(),
    ];
  }

  /** The first building of this sort where the work does something. */
  private *each(which: (q: Placed) => boolean, work: (q: Placed) => Steps<boolean>): Steps<boolean> {
    for (const q of this.p.s.placed) if (which(q) && (yield* work(q))) return true;
    return false;
  }

  /** Nothing stands yet: the city goes where the land is good. */
  private found(): void {
    const { p } = this;
    if (this.founded) return;
    this.founded = true;
    if (p.s.age > 1 || p.s.citizens.length || !p.s.placed.every((q) => p.def(q.build).salvage)) return;
    p.land.camp = siteOf(p, p.land.camp);
    p.note?.(`city at ${p.land.camp.x},${p.land.camp.y}`);
  }

  /** The buildings under work: what they wait for, then the work itself. */
  private *sites(): Steps<boolean> {
    const { p, know: { memory } } = this;
    for (const site of p.s.placed.filter((q) => !q.built && !p.def(q.build).salvage)) {
      const before = `${site.progress} ${JSON.stringify(site.due)}`, key = `site ${site.id}`, far = p.land.isOutpost(site);
      yield* this.chores.monument(site);
      // far away: only with all it waits for
      if (far && ((site.due && p.lacks(site.due)) || memory.rests(key, SITE_AGAIN))) continue;
      memory.mark(key);
      if (far) for (const c of site.due ?? []) yield* p.fetch(c.id, c.n);
      yield* p.work(site.id);
      const now = p.at(site.id);
      if (!now || now.built || `${now.progress} ${JSON.stringify(now.due)}` !== before) return true;
    }
    return false;
  }

  /** Does this thing stay in the workshops, with nobody to take it away? */
  private left = (item: string): boolean => !this.p.role("relay").length || this.know.hauls.moved(item, EIGHTH, "out") === 0;

  private *relieve(): Steps<boolean> {
    const { arbiter: { first }, know: { memory } } = this;
    if (!first || memory.rests("relieve", ALONE) || !(yield* this.p.relieve(first, this.left))) return false;
    memory.mark("relieve");
    return true;
  }

  /** The deliveries never end in a large city: what waits to be founded takes its turn. */
  private *overdue(): Steps<boolean> {
    return this.arbiter.overdue() && (yield* this.build());
  }

  /** What is wanted most; when nothing could be paid, what the first wish waits for may be held in a full workshop. */
  private *build(): Steps<boolean> {
    const { p, arbiter } = this;
    if (yield* arbiter.round()) return true;
    if (arbiter.first && (yield* p.relieve(arbiter.first, this.left))) return true;
    const { unsure } = this.know.daily.note;
    for (const q of p.s.placed) {
      if (q.built && q.grow && !q.grow.grown.length && q.grow.order?.asked) unsure[`quartier ${q.id}`] = "je ne sais pas quoi faire : son départ n'a pas de place, rien n'y pousse";
    }
    for (const [id, why] of p.land.stuck) unsure[`place ${id}`] = why;
    return false;
  }
}
