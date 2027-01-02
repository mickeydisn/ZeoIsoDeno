/**
 * What the mayor does, of all that it wishes: the wish worth the most first, less what its price takes from the age,
 * and less when that price takes long to gather. What lacks for it is wished for in its turn, just as much. One rule
 * for all; what is never done now is in rules.ts, what can be spent in purse.ts.
 */
import type { Stack } from "../../types.ts";
import type { Act, Pay } from "../act/option.ts";
import type { Steps } from "../act/steps.ts";
import { makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { type Choice, locks } from "../know/outlook.ts";
import { held, madeFor, mayTake, reserve } from "../know/reserve.ts";
import { Means } from "../lever/means.ts";
import type { Needs } from "../lever/needs.ts";
import { wishes } from "../wish/list.ts";
import { weighed, type Wish } from "../wish/wish.ts";
import { WORTH } from "../wish/worth.ts";
import { Purse } from "./purse.ts";
import { heldBack } from "./rules.ts";

/** Orders given in one round, choices kept for the journal, and those not taken told with each. */
const CHOICES = 200, OTHERS = 3;
/** Wishes whose lacks are kept from the next ones, and prices asked for at most (the count of what is left, know/plan.ts). */
const ASKED = 40;
/** What an act that found no ground lacked. */
export const NO_PLACE = "no place";

/** A wish in the round: what it is worth now, and its act once it was looked for. */
interface Turn extends Wish {
  rank: number;
  found?: Pay;
}

export class Arbiter {
  /** The mayor thinks while the hands are busy elsewhere, and the price of what they do. */
  away = false;
  private inHand: Stack[] = [];
  /** The price of the first wish that lacks something. */
  first?: Stack[];
  /** Since when something that can be paid waits for the hands. */
  private waits?: number;
  /** Is it the first of a trade that locks the age? It does not wait its turn. */
  private pressing = false;
  /** Has it waited its turn behind the deliveries, which never end in a large city? */
  overdue = (): boolean => this.waits !== undefined && (this.pressing || this.k.p.s.time - this.waits >= HABITS.act.turn);
  /** The last decisions, for the journal. */
  readonly choices: Choice[] = [];
  /** The wishes of the last round, only to be shown. */
  listed: readonly Wish[] = [];
  /** `extra`: what is always asked for, beside the wishes. */
  constructor(private k: Knowledge, private needs: Needs, private extra: () => Stack[], public only?: ReadonlySet<string>) {}

  /** Does what is wanted most, one thing; `orders`: only what is said and not done with the hands, several at once. */
  *round(orders = false): Steps<boolean> {
    const { k } = this, { p, memory, lessons } = k, kept = reserve(k), goods = madeFor(k, kept), purse = new Purse(k, held(k) ? kept : []), ordering = new Set(p.s.placed.flatMap((q) => (q.grow?.order?.units ?? []).map((u) => `${q.build}.${u.kind}`)));
    /** The things brought because a wish waits for them; the acts that lack something, whatever the wish. */
    const up = new Set<string>(), poor = new Set<string>();
    if (this.away) purse.owe(this.inHand);
    k.asked = [];
    k.studies.list = [...k.prepared];
    k.lacking = null;
    let hands = false, pressing = false, said = 0, lacked = 0, first: Stack[] | undefined;
    lessons.open();
    const list: Turn[] = [...wishes(k, this.needs, this.only)].map((w) => ({ ...w, rank: w.worth * (memory.saves(w.why) ? HABITS.choose.kept : 1) }));
    for (const w of list) {
      const key = weighed(w);
      if (key) lessons.weigh(key, w.worth);
    }
    lessons.judge();
    this.listed = [...list];
    while (list.length) {
      const w = this.take(list), { why, worth } = w, act = w.found ?? this.look(w);
      // (left aside: it found no place lately, maybe for another wish of this round, or was saved for in vain)
      if (!act) continue;
      if (memory.barred(act, w.topic === "quest" || w.topic === "beds" || w.topic === "power")) {
        this.aside(w, "barred", `${act.what} : sans place sur ce terrain, ou économisé en vain`);
        continue;
      }
      const key = `${why}|${act.what}`, quest = w.topic === "quest", lock = !!w.item && locks(k.outlook?.links.find((l) => l.item === w.item));
      if (!w.found) {
        // (what others wait for costs nothing more to the age)
        const price = lock || w.item && up.has(w.item) ? 0 : this.price(act.cost), wait = quest || memory.savings.has(key) ? 0 : k.daily.wait(act.cost) / HABITS.lever.patience;
        const rank = (w.rank * lessons.trust(act.what) - price) / (1 + wait);
        if (rank <= 0) {
          this.aside(w, "price", `${act.what} coûte plus à l'âge qu'il ne rapporte`);
          continue;
        }
        if (list.some((x) => x.rank > rank)) {
          list.push({ ...w, rank, found: act });
          continue;
        }
      }
      // (the same thing for another wish: it lacks as much)
      const held = heldBack(w, act, { k, ordering }) ?? (!lock && poor.has(act.what) ? "poor" : undefined);
      if (held) {
        this.aside(w, held, held === "poor" ? `${act.what} manque déjà pour un souhait qui vaut plus` : `${act.what} retenu par la règle`);
        continue;
      }
      const vital = mayTake(k, w, act, goods), mine = quest || memory.savings.has(key), founds = !!w.item && up.has(w.item) && !makersOf(k, w.item).some((q) => q.built);
      const no = this.lack(act.cost, purse.lacks(act.cost, key, worth, { founds, mine, vital, first: act.first || lock }));
      if (!no && orders && !act.order && (!mine || this.away)) {
        // for the hands, later: its price is kept
        hands = true;
        pressing ||= lock;
        purse.owe(act.cost);
        this.aside(w, "hands", `${act.what} attend les mains, son prix est gardé`);
        continue;
      }
      if (!no) {
        if (!act.order) this.inHand = act.cost;
        p.reason = { topic: w.topic, ...(w.topic === "quest" || w.topic === "next" ? { quest: why } : {}), ...(w.item ? { item: w.item } : {}) };
        p.gone = undefined;
        const done = yield* act.run();
        if (!act.order) this.inHand = [], this.waits = undefined;
        this.tell({ at: p.s.time, why, what: act.what, worth, done, ...(act.because ? { because: act.because } : {}), ...(done ? {} : { lack: p.gone ?? NO_PLACE }) }, list);
        memory.savings.delete(key);
        if (done) {
          k.daily.asides.back(this.named(w));
          if (act.sort === "street" && act.line === "train") k.planned = undefined;
          memory.placed(act);
          const wish = weighed(w);
          if (wish) lessons.hope(act.what, wish);
          p.note?.(`${why}: ${act.what}${act.because ? ` (${act.because})` : ""}`);
          k.stale();
          if (!orders || ++said >= HABITS.choose.orders) return true;
          purse.owe(act.cost);
          continue;
        }
        // the goods went while he loaded: lacking, not refused by the ground; tried again in a later round
        if (p.gone) {
          this.aside(w, "lacks", `${act.what} attend ${p.gone}`);
          k.lacking ??= { what: act.what, item: p.gone, at: act.at };
          poor.add(act.what);
          k.stale();
          continue;
        }
        memory.noPlace(act);
        this.aside(w, "no place", `${act.what} ne trouve pas de place`);
        if (!k.lacking) k.homeless = { trade: act.what, ...(act.item ? { item: act.item } : {}) };
        k.lacking ??= { what: act.what, at: act.at, item: NO_PLACE };
        continue;
      }
      const reserved = !k.p.lacks(act.cost);
      this.aside(w, reserved ? "reserved" : "lacks", `${act.what} attend ${no}${reserved ? ", promis à d'autres" : ""}`);
      // what brings the thing it waits for is worth as much, and comes first
      if (!up.has(no)) {
        up.add(no);
        // its price is kept from now on; only what founds the trade it waits for may take from it
        purse.save(key, why, worth, act.cost);
        const had = list.findIndex((x) => x.item === no), way: Turn = had < 0 ? { topic: "late", why: `late ${no} (for ${why})`, item: no, worth, rank: 0, act: () => this.needs.means.act(no) } : list.splice(had, 1)[0];
        list.push({ ...w, found: act }, { ...way, worth: Math.max(way.worth, worth), rank: Math.max(way.rank, w.rank + 1e-6) });
        continue;
      }
      if (memory.waited(key, act, quest || w.topic === "late" || w.topic === "beds" || w.topic === "power", no)) {
        this.aside(w, "waited", `${act.what} : ${no} attendu trop longtemps`);
        continue;
      }
      k.lacking ??= { what: `${act.what} (${why})`, item: no, hand: act.sort === "hand", at: act.at };
      first ??= act.cost;
      // the city saves for the first ones: nothing of their price is spent on the next ones; then only what they lack is kept
      poor.add(act.what);
      purse.save(key, why, worth, act.cost);
      if (lacked++ < HABITS.choose.shut) purse.shut(act.cost);
      if (k.asked.length < ASKED) k.asked.push(...act.cost);
    }
    purse.close();
    k.asked.push(...this.extra(), ...kept);
    this.first = first;
    if (orders) this.waits = hands ? this.waits ?? p.s.time : undefined, this.pressing = pressing;
    return said > 0;
  }

  /** The wish worth the most, taken out of the list. */
  private take(list: Turn[]): Turn {
    let at = 0;
    for (let i = 1; i < list.length; i++) if (list[i].rank > list[at].rank) at = i;
    return list.splice(at, 1)[0];
  }

  /** The act of a wish, looked for when its turn comes. Null: nothing to do but wait, or a research (written down). */
  private look(w: Wish): Pay | null {
    const { k } = this, said = k.p.quarters.refusals;
    said.clear();
    k.noted = undefined;
    const act: Act | null = w.act();
    // nothing to pay: why, the refusal of the quarters first
    if (act?.do !== "pay") {
      const no = said.size ? { code: "no room", detail: [...said].slice(0, 4).join(" ; ") } : act?.do === "study" ? { code: "study", detail: `recherche à faire : ${act.gates.map((u) => u.id).join(", ")}` } : act ? { code: "wait", detail: act.what } : k.noted ?? { code: "nothing", detail: "rien de proposé" };
      this.aside(w, no.code, no.detail);
    }
    if (act?.do === "pay" && act.line === "train" && !k.memory.line) k.planned = act.cost;
    if (act?.do === "study") for (const u of act.gates) if (!k.studies.list.includes(u)) k.studies.list.push(u);
    return act?.do === "pay" ? act : null;
  }

  /** The name of a wish in its record: with its thing, so that two wishes of one sort keep their own. */
  private named(w: Wish): string {
    return w.item && !w.why.includes(w.item) ? `${w.why} ${w.item}` : w.why;
  }

  private aside(w: Wish, code: string, detail: string): void {
    this.k.daily.asides.put(this.named(w), code, detail, w.item);
  }

  /** The thing to bring: what the hands would make it of is not what lacks when a workshop makes it. */
  private lack(cost: Stack[], raw: string | null): string | null {
    const { p } = this.k;
    if (!raw || cost.some((c) => c.id === raw)) return raw;
    return cost.find((c) => p.have(c.id) < c.n && makersOf(this.k, c.id).some((q) => q.built))?.id ?? raw;
  }

  /** What a price costs the age, in the measure of the wishes: the part it takes of what comes too slowly. */
  private price(cost: Stack[]): number {
    const { outlook, goals } = this.k;
    return outlook ? Math.max(0, ...cost.map((c) => {
      const l = outlook.links.find((x) => x.item === c.id);
      return l ? Math.min(1, c.n / l.need) * WORTH.late(Means.late(l, outlook.best, goals.length), l, HABITS.choose.hands) : 0;
    })) : 0;
  }

  private tell(c: Choice, left: Turn[]): void {
    const over = [...left].sort((a, b) => b.rank - a.rank).slice(0, OTHERS).map((x) => ({ why: x.why, ...(x.found ? { what: x.found.what } : {}), rank: Math.round(x.rank * 1000) / 1000 }));
    this.choices.push({ ...c, over });
    if (this.choices.length > CHOICES) this.choices.shift();
  }
}
