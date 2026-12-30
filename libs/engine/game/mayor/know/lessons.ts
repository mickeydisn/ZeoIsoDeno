/**
 * What the mayor learns from its own acts: each one was chosen for a wish that weighed so much; some time later the
 * same wish weighs less, or as much. An act that relieves its wish more than the others do is believed more the next
 * time, one that changes nothing is believed less. Nobody sets these numbers by hand: they come from this very city.
 */
import { HABITS } from "./habits.ts";

/** An act whose fruit is not known yet: the wish it was for, and what this wish weighed. */
interface Hope {
  what: string;
  wish: string;
  before: number;
  at: number;
  age: number;
}
/** What came of an act: how many times it was judged, and the sum of the shares of its wish it took away. */
export interface Lesson {
  n: number;
  gain: number;
}

export interface LessonsNote {
  hopes: Hope[];
  learnt: Record<string, Lesson>;
}

export class Lessons {
  private hopes: Hope[] = [];
  private learnt: Record<string, Lesson> = {};
  private all: Lesson = { n: 0, gain: 0 };
  private weights = new Map<string, number>();

  constructor(private now: () => { time: number; age: number }) {}

  /** A new round: the wishes are weighed again. */
  open(): void {
    this.weights.clear();
  }
  /** What this wish weighs now. */
  weigh(wish: string, worth: number): void {
    this.weights.set(wish, Math.max(worth, this.weights.get(wish) ?? 0));
  }

  /** The acts whose time has come are judged by what their wish weighs now (nothing: it is fulfilled). */
  judge(): void {
    const { time, age } = this.now(), ripe = this.hopes.filter((h) => time - h.at >= HABITS.know.verdict);
    if (!ripe.length) return;
    this.hopes = this.hopes.filter((h) => time - h.at < HABITS.know.verdict);
    // (another age asks for other things: that says nothing of the act)
    for (const h of ripe) if (h.age === age) this.learn(h.what, Math.max(-1, 1 - (this.weights.get(h.wish) ?? 0) / h.before));
  }

  private learn(what: string, gain: number): void {
    const l = this.learnt[what] ??= { n: 0, gain: 0 };
    for (const x of [l, this.all]) [x.n, x.gain] = [x.n + 1, x.gain + gain];
  }

  /** This act was done for this wish. Only a wish that is weighed teaches something. */
  hope(what: string, wish: string): void {
    const before = this.weights.get(wish), { time, age } = this.now();
    if (before) this.hopes.push({ what, wish, before, at: time, age });
  }

  /** How much of what is hoped from this act is believed: 1 when nothing is known of it, or when it does as well as the others. */
  trust(what: string): number {
    const l = this.learnt[what], { doubt, distrust, trust } = HABITS.know;
    if (!l) return 1;
    // a few cases say little: they are mixed with as many that did like all the others
    const usual = this.all.gain / this.all.n, seen = (l.gain + doubt * usual) / (l.n + doubt);
    return Math.min(trust, Math.max(distrust, 1 + seen - usual));
  }

  /** What was learnt, for those who watch. */
  get list(): Readonly<Record<string, Lesson>> {
    return this.learnt;
  }

  get note(): LessonsNote {
    return { hopes: this.hopes, learnt: this.learnt };
  }
  set note(n: LessonsNote) {
    this.hopes = n.hopes;
    this.learnt = n.learnt;
    this.all = Object.values(n.learnt).reduce((a, l) => ({ n: a.n + l.n, gain: a.gain + l.gain }), { n: 0, gain: 0 });
  }
}
