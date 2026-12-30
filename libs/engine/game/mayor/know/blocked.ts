/**
 * Does the city go on? The mayor looks at what its first wishes lack: a thing that lacks for minutes, and of which no more
 * comes, is a block, whatever the thing and whatever the reason. What it does about it is in act/unstick.ts.
 */
import { HABITS } from "./habits.ts";

/** A thing that lacks: since when, how much of it was there at best, and when that rose last. */
interface Seen {
  from: number;
  seen: number;
  best: number;
  rose: number;
}

export class Blocked {
  private seen = new Map<string, Seen>();

  constructor(private now: () => number) {}

  /** `item` lacks now: `n` are wanted, the city has `have`. True: it lacks for long, and no more of it comes. */
  look(item: string, n: number, have: number): boolean {
    const now = this.now(), was = this.seen.get(item);
    if (!was || now - was.seen > HABITS.know.lost) return this.seen.set(item, { from: now, seen: now, best: have, rose: now }), false;
    was.seen = now;
    // (a crumb is no progress: a tenth of what is wanted)
    if (have >= was.best + Math.max(1, n / 10)) was.best = have, was.rose = now;
    return now - was.rose >= HABITS.act.blocked;
  }

  /** Something changed: it has its time again. */
  moved(item: string): void {
    const was = this.seen.get(item);
    if (was) was.rose = this.now();
  }

  /** Does it lack still? */
  lacks = (item: string): boolean => this.now() - (this.seen.get(item)?.seen ?? -1e9) <= HABITS.know.lost / 2;

  /** Seconds without any progress. */
  since = (item: string): number => this.now() - (this.seen.get(item)?.rose ?? this.now());
}

/** What was learnt of each way out: how often it was tried, how often it helped. */
export type Tally = Record<string, { n: number; ok: number }>;

/** The ways out, the ones that helped the most in this very city first; those that were never tried keep their order. */
export function byLuck<T extends { way: string }>(list: T[], tally: Tally): T[] {
  const luck = (m: T, i: number) => ((tally[m.way]?.ok ?? 0) + 1) / ((tally[m.way]?.n ?? 0) + 2) - 0.03 * i;
  return list.map((m, i) => ({ m, luck: luck(m, i) })).sort((a, b) => b.luck - a.luck).map((x) => x.m);
}
