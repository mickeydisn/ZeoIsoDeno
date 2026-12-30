/**
 * What the mayor remembers of its own acts, in one place, saved with the game: when it did a thing last, what found no
 * place, what it waits for and saves for, and what came of each answer. A game taken up again forgets nothing.
 */
import type { MonoOp } from "../../mono/types.ts";
import type { Stack } from "../../types.ts";
import type { Tally } from "./blocked.ts";
import { HABITS } from "./habits.ts";

/** What was done for a thing that lacks: when, and how much of it came then (lever/means.ts). */
export interface Try {
  what: string;
  at: number;
  rate: number;
}

/** A wish the city saves for: what it is for, the act, its worth and its price. */
export interface Saving {
  why: string;
  worth: number;
  cost: Stack[];
}

/** A long line laid bit by bit, as the city has the wood for it (lever/trains.ts). */
export interface Works {
  name: string;
  items: string[];
  backs?: string[][];
  /** What is to be done, in order, with the price of each; and how much of it is done. */
  ops: MonoOp[];
  prices: Stack[][];
  done: number;
  /** The numbers its stations had in the plan, and those they got, in the same order. */
  planned: number[];
  got: number[];
  /** The stations that stood before. */
  before: number[];
}

/** The memory as it is saved. */
export interface MemoryNote {
  marks: Record<string, number>;
  missed: Record<string, { n: number; at: number }>;
  vain: Record<string, number>;
  waits: Record<string, { from: number; seen: number }>;
  savings: Record<string, Saving>;
  line?: Works;
  left?: string[];
  ways?: Tally;
}

type Named = { what: string; item?: string };

const NEVER = -1e9;
/** Marks older than this say nothing any more: they are not saved. */
const OLD = 7200;

export class Memory {
  private marks = new Map<string, number>();
  private missed = new Map<string, { n: number; at: number }>();
  private vain = new Map<string, number>();
  private waits = new Map<string, { from: number; seen: number }>();
  /** The wishes the city saves for, from one round to the next. */
  readonly savings = new Map<string, Saving>();
  /** The long line in hand. */
  line?: Works;
  /** The track of lines taken back that is still to be erased. */
  left: string[] = [];
  /** What was done for each thing that lacked. */
  tries: Record<string, Try[]> = {};
  /** What came of each way out of a block (act/unstick.ts). */
  ways: Tally = {};

  constructor(private now: () => number) {}

  // ---------- when ----------

  mark = (key: string): void => void this.marks.set(key, this.now());
  unmark = (key: string): void => void this.marks.delete(key);
  /** When it was marked last; long ago when it never was. */
  at = (key: string): number => this.marks.get(key) ?? NEVER;
  /** Was it marked less than so many seconds ago? */
  rests = (key: string, seconds: number): boolean => this.now() - this.at(key) < seconds;

  // ---------- what found no place, or was waited for in vain ----------

  private name = (act: Named) => `${act.what} ${act.item ?? ""}`;

  noPlace(act: Named): void {
    const k = this.name(act);
    this.missed.set(k, { n: (this.missed.get(k)?.n ?? 0) + 1, at: this.now() });
  }

  /** It was done: the next refusal counts as a first one. */
  placed(act: Named): void {
    const was = this.missed.get(this.name(act));
    if (was) was.n = 0;
  }

  /** What was refused may be tried again at once. */
  forgive(): void {
    this.missed.clear();
    this.vain.clear();
  }
  /** This act is left for another answer. */
  leave = (what: string): void => void this.vain.set(what, this.now());

  /** Did it find no place in the last seconds? */
  missedIn = (act: Named, seconds: number): boolean => this.now() - (this.missed.get(this.name(act))?.at ?? NEVER) < seconds;

  /** Is it left aside for now: no place lately, or saved for in vain (its price goes as fast as it comes)? `firm`: it is the quest in hand or a home, that nothing can replace: only the ground may refuse it. */
  barred(act: Named & { recipe?: string }, firm = false): boolean {
    if (!firm && this.now() - (this.vain.get(act.what) ?? NEVER) < HABITS.know.givenUp) return true;
    // (a piece made by hand only missed what somebody else took on the way: it is tried again at once)
    if (act.recipe) return false;
    const n = this.missed.get(this.name(act))?.n || 1;
    return this.missedIn(act, Math.min(HABITS.know.longestRest, HABITS.know.rest * 2 ** (n - 1)));
  }

  /** One more round without its price. `firm`: it has no other answer, it is never left aside. True: it was waited for too long. */
  waited(key: string, act: Named, firm: boolean): boolean {
    const now = this.now(), was = this.waits.get(key), from = was && now - was.seen < HABITS.know.lost ? was.from : now;
    this.waits.set(key, { from, seen: now });
    if (now - from < HABITS.know.inVain || firm) return false;
    this.waits.delete(key);
    this.savings.delete(key);
    this.vain.set(act.what, now);
    return true;
  }

  /** Does the city save for this wish, whatever the act? */
  saves = (why: string): boolean => [...this.savings.values()].some((s) => s.why === why);

  // ---------- with the game ----------

  get note(): MemoryNote {
    const now = this.now(), young = <T>(m: Map<string, T>, at: (x: T) => number) => Object.fromEntries([...m].filter(([, x]) => now - at(x) < OLD));
    return {
      marks: young(this.marks, (x) => x),
      missed: young(this.missed, (x) => x.at),
      vain: young(this.vain, (x) => x),
      waits: young(this.waits, (x) => x.seen),
      savings: Object.fromEntries(this.savings),
      ways: this.ways,
      ...(this.line ? { line: this.line } : {}),
      ...(this.left.length ? { left: this.left } : {}),
    };
  }
  set note(n: MemoryNote) {
    this.marks = new Map(Object.entries(n.marks));
    this.missed = new Map(Object.entries(n.missed));
    this.vain = new Map(Object.entries(n.vain));
    this.waits = new Map(Object.entries(n.waits));
    this.line = n.line;
    this.left = n.left ?? [];
    this.ways = n.ways ?? {};
    this.savings.clear();
    for (const [k, s] of Object.entries(n.savings)) this.savings.set(k, s);
  }
}
