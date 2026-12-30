/**
 * What the mayor knows of its city: it looks at everybody all day long, and at each review (every 20 minutes of the
 * game) counts what cost the people the most time since the last one (`Daily.note.needs`, the worst first). Its
 * decisions answer these needs (lever/needs.ts). An answer that did not help is left aside for a while, and a need it has
 * no answer to is written down (`unsure`), for the council.
 */
import { placesOf } from "../../conf.ts";
import { stateOf } from "../../people/crewShown.ts";
import { fedEffect } from "../../research/effects.ts";
import { homesNow } from "../../people/homes.ts";
import { quarterLacks, quarterOfPlaced } from "../../quarters/bonus.ts";
import type { BuildDef, Citizen, GameState, Placed, Rules, Stack } from "../../types.ts";
import { gone, spent } from "./chain.ts";
import { HABITS } from "./habits.ts";
import type { Hands } from "../act/hands.ts";
import { type Occupancy, occupancy } from "../see/occupancy.ts";
import { outs } from "../../rules/lookup.ts";
import { type Moves, noMoves } from "../lever/rearrange.ts";
import { spans, type Survey, survey } from "../see/survey.ts";

/** Seconds of game between two looks, and between two reviews. */
const LOOK = 5;
/** Under this share of the time of all, a need is not one; how many are kept. */
const MOST = 12;
/** A site or a study that waits stops a part of the town. */
const WAITING = 0.25;
/** What the lack of decor takes from the work of those who live there, the lack of seats from their walks. */
const DECOR = 0.1, REST = 0.15;
/** A way this much longer than the straight line is as good as it gets. */
const STRAIGHT = 1.2;
/** The age of the carters of the mines and harvests. */
const CARTERS = 3;
/** Pieces in a second of a thing the city did not make lately. */
const SLOW = 0.02;
/** A street nobody walked on for so many reviews is idle. */
export const IDLE = 2;

/**
 * - `site`: what the mayor builds waits for `item`; `study`: no research runs, the next one waits for `item`;
 * - `place`: the building `trade` finds no place (a quarter for `item`);
 * - `input`: the workshops `trade` wait for `item`; `glut`: the workers of `trade` have made enough;
 * - `full`: the workshops `trade` stop because nobody takes away what they made;
 * - `hunger`: people who found nothing to eat, at what they lose of their pace and of their loads;
 * - `plants`: the posts `trade` wait until `item` grows again; `haul`: those of the quarter `id` carry far what they dug or cut;
 * - `carriers`: they have nothing to carry;
 * - `comfort`: the quarter `id` lacks decor or seats;
 * - `far`: the people walk long to the quarter `id`; `detour`: the way from `id` to `to` is much longer than the straight line;
 * - `move`, `useless`, `idle`: a quarter to put up elsewhere or to take down, a street nobody walks on (rearrange.ts).
 */
export interface Need {
  kind: "site" | "plants" | "haul" | "study" | "place" | "input" | "full" | "glut" | "stuffed" | "carriers" | "comfort" | "hunger" | "far" | "detour" | "move" | "useless" | "idle";
  trade?: string;
  item?: string;
  id?: number;
  to?: number;
  /** Share of the time of all that it cost. */
  share: number;
}

/** How the people of a trade spent their time at their post: at work, full of what nobody took, without what they need. */
export interface TradeTime {
  work: number;
  full: number;
  dry: number;
}

export type Doing = "work" | "walk" | "wait" | "rest" | "free";

/** Does it bring something to eat that was not food before (a kitchen only changes what there is)? */
export function feeds(rules: Rules, def: BuildDef): boolean {
  const foods = rules.settings.foods ?? [], w = def.workshop;
  return (!!def.extractor || !!w && !w.in.some((c) => foods.includes(c.id))) && foods.some((id) => outs(def, id) > 0);
}

/** Does it make more food of the food it takes (a smokehouse)? */
export function stretches(rules: Rules, def: BuildDef): boolean {
  const foods = rules.settings.foods ?? [], sum = (l: { id: string; n: number }[]) => l.reduce((n, c) => n + (foods.includes(c.id) ? c.n : 0), 0), w = def.workshop;
  return !!w && !def.tableOf && sum(w.in) > 0 && sum(w.out) > sum(w.in);
}

/** Can it work: the city holds what it takes, or somebody makes it? */
export function supplied(p: Hands, def: BuildDef): boolean {
  return (def.workshop?.in ?? []).every((c) => p.have(c.id) >= c.n || p.s.placed.some((q) => q.built && outs(p.def(q.build), c.id) > 0));
}

/** What the village eats against what it holds and makes, one piece for each mouth in a day. */
export interface Larder {
  /** Those who live there and those who are about to come. */
  mouths: number;
  stock: number;
  /** Pieces in a day of the posts that stand or are ordered. */
  made: number;
  /** Share of the time of all that the hunger to come would cost; 0: the food holds. */
  share: number;
  /** More beds stand empty than a day fills, and the food would not do for them. */
  later: boolean;
  /** What lacks, from 0 to 1, for the common meals to leave something to everybody: more food is made, nobody is kept out. */
  thin: number;
}

/** What is kept with a game that is taken up again. */
export interface DailyNote {
  /** Time of the game of this review, and how many there were. */
  at: number;
  turn: number;
  needs: Need[];
  /** Time of all, by what they did. */
  doing: Record<Doing, number>;
  survey: Survey | null;
  /** What is built, kept and empty inside the streets. */
  ground: Occupancy | null;
  /** The last review at which somebody walked on each tile of path. */
  steps: Record<string, number>;
  /** The longest walks between two places: their ids, and the time walked (shortcuts.ts). */
  trips: [number, number, number][];
  trades: Record<string, TradeTime>;
  /** Pieces of each thing the city made in a second. */
  flow: Record<string, number>;
  /** Seconds the people of each quarter waited for carriers. */
  held: Record<number, number>;
  /** Seconds the people of each quarter worked at their posts. */
  worked: Record<number, number>;
  /** What is being taken away, and what was (rearrange.ts). */
  moves: Moves;
  /** Since when a food post stands or is ordered without its people. */
  vacant: Record<string, number>;
  /** The homes whose free beds the mayor closed for lack of food: the beds left open. */
  shut: Record<number, number>;
  /** What was done since: the need, how much it cost then, at which review, and what for it. */
  given: Record<string, { share: number; turn: number; what: string }>;
  /** The answers that did not help a need: another one is tried next. */
  tried: Record<string, string[]>;
  /** The needs for which all was tried, and the review they count again. */
  aside: Record<string, number>;
  /** The needs it does not know what to do for, and why. */
  unsure: Record<string, string>;
}

export const needKey = (n: Need): string => [n.kind, n.trade ?? "", n.item ?? "", n.id ?? "", n.to ?? ""].join(" ").trim();

const nothing = (): Record<Doing, number> => ({ work: 0, walk: 0, wait: 0, rest: 0, free: 0 });

export class Daily {
  note: DailyNote = { at: 0, turn: 0, needs: [], doing: nothing(), survey: null, ground: null, steps: {}, trips: [], trades: {}, flow: {}, held: {}, worked: {}, moves: noMoves(), vacant: {}, shut: {}, given: {}, tried: {}, aside: {}, unsure: {} };
  private next = -1;
  private costs = new Map<string, Need>();
  private doing = nothing();
  private trades: Record<string, TradeTime> = {};
  private held: Record<number, number> = {};
  private worked: Record<number, number> = {};
  /** What was made at the last review. */
  private made: Record<string, number> | null = null;
  /** Time walked between two places, there and back. */
  private walked = new Map<string, { a: Placed; b: Placed; time: number }>();

  /** `raws`: the raw things the city needs; `reviewed`: called once the needs are known. */
  constructor(private p: Hands, private raws: () => string[], private reviewed: () => void) {}

  /** Will the food last? Looked ahead, before anybody is hungry: the reserves and what the posts will bring. */
  larder(): Larder {
    const { p } = this, { s, rules } = p, day = rules.settings.lively?.day, length = rules.settings.dayMinutes * 60;
    const foods = rules.settings.foods ?? [], stock = foods.reduce((n, id) => n + p.stored(id) + p.made(id).reduce((k, q) => k + (q.store.find((x) => x.id === id)?.n ?? 0), 0), 0);
    if (!day || !foods.length) return { mouths: 0, stock, made: 0, share: 0, later: false, thin: 0 };
    const rate = (def: BuildDef) => (def.extractor?.perMin ?? foods.reduce((n, id) => n + outs(def, id), 0)) * HABITS.know.foodYield * length / 60;
    // an empty or ordered post counts only for a short while, and as far as somebody is free to take it
    let there = 0, coming = 0, free = s.citizens.filter((z) => z.job === null && z.phase !== "arriving").length;
    const filled = (key: string, empty: number) => {
      if (!empty) return delete this.note.vacant[key], 0;
      if (s.time - (this.note.vacant[key] ??= s.time) >= HABITS.know.foodFill) return 0;
      const n = Math.min(empty, free);
      free -= n;
      return n;
    };
    for (const q of s.placed) {
      const def = p.def(q.build);
      // a post with nothing left to take brings nothing, whoever stands there
      if (!p.land.isOutpost(q) && !gone(p, q) && !spent(p, q) && feeds(rules, def) && supplied(p, def)) {
        const places = Math.max(1, placesOf(def, q)), place = rate(def) * (q.part?.n ?? 1) / places;
        const crew = q.built ? Math.min(places, p.crew(q.id).length) : 0;
        there += place * crew;
        coming += place * filled(`${q.id}`, places - crew);
      }
      for (const u of q.grow?.order?.units ?? []) {
        const work = def.grows!.kinds.find((k) => k.id === u.kind)?.gives?.work?.build;
        if (work && feeds(rules, p.def(work))) coming += rate(p.def(work)) * filled(`${q.id} ${u.kind}`, u.n);
      }
    }
    const homes = homesNow(s, rules), empty = homes.freeBeds + homes.closed, daily = Math.ceil(length / rules.settings.arrivalEvery);
    const living = s.citizens.length + (s.families ?? 0), mouths = living + Math.min(empty, daily);
    // hungry today, or on the whole since the last review (at what each one loses)
    const lost = day.hungryPace + 1 - day.vigourLow, seen = (this.note.needs.find((n) => n.kind === "hunger")?.share ?? 0) / lost;
    const hungry = Math.max(s.citizens.filter((z) => z.day?.hungry).length / Math.max(1, s.citizens.length), seen), starving = hungry > 0.1 ? hungry : 0;
    // people go hungry: the posts bring no more than what was seen
    if (this.note.turn && starving && stock < mouths) there = Math.min(there, foods.reduce((n, id) => n + (this.note.flow[id] ?? 0), 0) * length);
    const made = there + coming, need = mouths * HABITS.know.foodDays;
    // with that many hungry today, nothing foreseen says that all is well
    const unfed = Math.max(starving, need ? 1 - (stock + made * HABITS.know.foodDays) / need : 0);
    const later = empty > daily && stock + made * HABITS.know.foodDays < (living + empty) * HABITS.know.foodDays;
    // what was made lately, not what the posts could make; the game and the roots of the land run out: half of it is counted
    const wild = (id: string) => rules.builds.some((b) => b.extractor?.item === id);
    const seenMade = this.note.turn ? foods.reduce((n, id) => n + (this.note.flow[id] ?? 0) * (wild(id) ? 0.5 : 1), 0) * length : made;
    const thin = fedEffect(s, rules) ? Math.min(1, Math.max(0, 1 - (seenMade + coming) / (mouths * HABITS.know.foodEach))) : 0;
    return { mouths, stock, made, share: unfed * lost, later, thin };
  }

  /** After each second of the game. */
  look(s: GameState): void {
    if (s.time < this.next) return;
    const dt = this.next < 0 ? 0 : LOOK + s.time - this.next;
    this.next = s.time + LOOK;
    if (dt) this.count(s, dt);
    if (Math.floor(s.time / HABITS.know.review) !== Math.floor(this.note.at / HABITS.know.review)) this.close(s);
  }

  /** The mayor waited this long, and why. */
  waited(why: Pick<Need, "kind" | "item" | "trade">, seconds: number): void {
    if (seconds > 0) this.add({ ...why, share: seconds * this.p.s.citizens.length * WAITING });
  }

  /** The needs still to answer; `again`: those answered that may take their next step already. */
  open = (again: (n: Need) => boolean = () => false): Need[] => this.note.needs.filter((n) => (!this.note.given[needKey(n)] || again(n)) && !((this.note.aside[needKey(n)] ?? -1) > this.note.turn));

  given(n: Need, what: string): void {
    // judged from the first step on
    this.note.given[needKey(n)] ??= { share: n.share, turn: this.note.turn, what };
  }

  /** Nothing can be done, or nothing more: what was tried may be tried again later. */
  unsure(n: Need, why: string): void {
    const k = needKey(n), tried = this.note.tried[k];
    this.note.unsure[k] = tried ? `${why} ; déjà essayé : ${tried.join(", ")}` : why;
    if (!tried) return;
    this.note.aside[k] = this.note.turn + HABITS.know.reviewsAside;
    delete this.note.tried[k];
  }

  private add(n: Need): void {
    const k = needKey(n), was = this.costs.get(k);
    if (was) was.share += n.share;
    else this.costs.set(k, { ...n });
  }

  private count(s: GameState, dt: number): void {
    const placed = new Map(s.placed.map((q) => [q.id, q]));
    const root = (id: number | null | undefined) => {
      const q = id == null ? undefined : placed.get(id);
      return q?.part ? placed.get(q.part.of) : q;
    };
    const { steps, turn } = this.note, step = ({ x, y }: { x: number; y: number }) => {
      const k = `${Math.floor(x)},${Math.floor(y)}`;
      if (s.paths[k]) steps[k] = turn + 1;
    };
    step(this.p.pos);
    const day = this.p.rules.settings.lively?.day, lost = day ? day.hungryPace + 1 - day.vigourLow : 0;
    for (const z of s.citizens) {
      step(z);
      if (lost && z.day?.hungry) this.add({ kind: "hunger", share: dt * lost });
      const state = stateOf(z), job = z.job === null ? undefined : placed.get(z.job);
      const doing: Doing = state === "rest" ? "rest" : !job && state !== "walk" && state !== "work" ? "free" : state === "stuck" ? "wait" : state;
      this.doing[doing] += dt;
      if (!job) continue;
      if (doing === "work") this.trade(job.build).work += dt;
      const work = root(z.job);
      if (doing === "work" && work) this.worked[work.id] = (this.worked[work.id] ?? 0) + dt;
      if (doing === "wait") {
        this.idle(z, job, dt);
        if (work && ["input_empty", "no_relay", "output_full"].includes(z.why?.code ?? "")) this.held[work.id] = (this.held[work.id] ?? 0) + dt;
      }
      if (z.phase === "toPost" || z.phase === "home") {
        if (work?.grow) this.add({ kind: "far", id: work.id, share: dt });
        this.walk(root(z.home), work, dt);
      } else if (doing === "walk" && ["toDepot", "toSource", "toStore", "toWork"].includes(z.phase)) {
        this.walk(work, root(z.depot), dt);
        if (s.age >= CARTERS && z.phase === "toDepot" && work && this.p.def(job.build).extractor) this.add({ kind: "haul", id: work.id, share: dt });
      }
    }
  }

  /** Seconds before the city has all of this, as fast as it made it lately. */
  wait(cost: Stack[]): number {
    return Math.max(0, ...cost.map((c) => Math.max(0, c.n - this.p.have(c.id)) / Math.max(SLOW, this.note.flow[c.id] ?? 0)));
  }

  /** The quarter whose workshops wait for carriers the most, lately. */
  worst(): number | null {
    const sum = { ...this.note.held };
    for (const [id, n] of Object.entries(this.held)) sum[+id] = (sum[+id] ?? 0) + n;
    const best = Object.entries(sum).sort((a, b) => b[1] - a[1])[0];
    return best ? +best[0] : null;
  }

  private trade = (id: string): TradeTime => this.trades[id] ??= { work: 0, full: 0, dry: 0 };

  private walk(a: Placed | undefined, b: Placed | undefined, dt: number): void {
    if (!a || !b || a === b) return;
    const k = a.id < b.id ? `${a.id} ${b.id}` : `${b.id} ${a.id}`, w = this.walked.get(k);
    if (w) w.time += dt;
    else this.walked.set(k, { a, b, time: dt });
  }

  private idle(z: Citizen, job: Placed, dt: number): void {
    const code = z.why?.code, trade = job.build;
    if (code === "plants_regrow") return this.add({ kind: "plants", trade, item: this.p.def(trade).extractor?.item, share: dt });
    if (this.p.def(trade).role === "relay") return this.add({ kind: "carriers", share: dt });
    if (code === "input_empty" || code === "reserve_not_linked" || code === "no_relay") {
      // the reason carries the name the player reads
      const item = this.p.rules.items.find((x) => x.name === z.why!.vars?.item || x.id === z.why!.vars?.item);
      this.trade(trade).dry += dt;
      if (item) this.add({ kind: "input", trade, item: item.id, share: dt });
    } else if (code === "output_full") {
      this.trade(trade).full += dt;
      this.add({ kind: "full", trade, share: dt });
    } else if (code === "reserve_full" || code === "store_kind_full" || code === "store_age_full") this.add({ kind: "stuffed", trade, share: dt });
    else if (code === "enough_stock") this.add({ kind: "glut", trade, share: dt });
  }

  /** What people lose where they live. */
  private homes(s: GameState): void {
    const home = new Map<number, { q: Placed; n: number }>(), placed = new Map(s.placed.map((q) => [q.id, q]));
    for (const z of s.citizens) {
      const q = quarterOfPlaced(s, placed.get(z.home));
      if (q) home.set(q.id, { q, n: (home.get(q.id)?.n ?? 0) + 1 });
    }
    for (const { q, n } of home.values()) {
      const lack = quarterLacks(s, this.p.rules, q), lost = n / Math.max(1, s.citizens.length) * (lack.decor * DECOR * this.doing.work + lack.rest * REST * this.doing.walk);
      if (lost > 0) this.add({ kind: "comfort", id: q.id, share: lost });
    }
  }

  /** The time is up: the needs, and what the answers of the reviews before were worth. */
  private close(s: GameState): void {
    const { p } = this, all = Math.max(1, Object.values(this.doing).reduce((a, b) => a + b, 0)), span = spans(p), turn = this.note.turn + 1;
    this.homes(s);
    const made = { ...s.stats.produced }, since = Math.max(1, s.time - this.note.at), before = this.made;
    const flow = before ? Object.fromEntries(Object.entries(made).map(([k, n]) => [k, (n - (before[k] ?? 0)) / since])) : this.note.flow;
    this.made = made;
    const walks = [...this.walked.values()].sort((x, y) => y.time - x.time).slice(0, 40);
    for (const { a, b, time } of walks) {
      const way = span(a.id, b.id), line = Math.hypot(a.x - b.x, a.y - b.y) * STRAIGHT;
      if (way !== null && way > line) this.add({ kind: "detour", id: a.id, to: b.id, share: time * (1 - line / way) });
    }
    const needs = [...this.costs.values()].map((n) => ({ ...n, share: n.share / all })), { given, tried, aside } = this.note;
    for (const [k, g] of Object.entries(given)) {
      if (turn - g.turn < HABITS.know.judged) continue;
      if ((needs.find((n) => needKey(n) === k)?.share ?? 0) > g.share * HABITS.know.needHelped) (tried[k] ??= []).push(g.what);
      else delete tried[k];
      delete given[k];
    }
    for (const [k, until] of Object.entries(aside)) if (until <= turn) delete aside[k];
    const { steps } = this.note;
    // a street just laid has its chance
    for (const k of Object.keys(s.paths)) steps[k] ??= turn;
    for (const k of Object.keys(steps)) if (!s.paths[k]) delete steps[k];
    this.note = {
      at: s.time, turn, needs: needs.filter((n) => n.share >= HABITS.know.needLeast).sort((a, b) => b.share - a.share).slice(0, MOST),
      doing: this.doing, survey: survey(p, this.raws(), span), ground: occupancy(p, (k) => steps[k] > turn - IDLE), steps, trips: walks.map(({ a, b, time }) => [a.id, b.id, time]), trades: this.trades, flow, held: this.held, worked: this.worked, moves: this.note.moves, vacant: this.note.vacant, shut: this.note.shut, given, tried, aside, unsure: {},
    };
    this.costs.clear();
    this.walked.clear();
    this.trades = {};
    this.held = {};
    this.worked = {};
    this.doing = nothing();
    this.reviewed();
  }
}
