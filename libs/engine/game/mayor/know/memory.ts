/**
 * What the mayor remembers of its own acts, in one place, saved with the game: when it did a thing last, what failed
 * (aside.ts), what it waits for and saves for, and the answers it gave. A game taken up again forgets nothing.
 */
import type { MonoOp } from "../../mono/types.ts";
import type { Stack } from "../../types.ts";
import { Failures } from "./aside.ts";
import { HABITS } from "./habits.ts";

/** What was done for a thing that lacks: when, and how much of it came then (lever/means.ts). */
export interface Try {
  what: string;
  quarter?: number;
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
  /** The outpost where it ends. */
  village?: string;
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
  failed?: Record<string, string>;
  /** What found no place, how many times in a row and when last. */
  misses?: Record<string, { n: number; at: number }>;
  waits: Record<string, { from: number; seen: number }>;
  savings: Record<string, Saving>;
  line?: Works;
  left?: string[];
  stocks?: StockNote;
}

/** Places in the storages (act/places.ts): what he gave each one, when, the stacks wanted, and since when an age lacks places. */
export interface StockNote {
  at: number;
  given: Record<string, Record<string, number>>;
  want: Record<string, number>;
  short: Record<string, number>;
}

type Named = { what: string; item?: string; at?: number };

/** A piece or a level is named with its quarter. */
const id = (act: Named): string => act.at === undefined ? act.what : `${act.what}#${act.at}`;

const NEVER = -1e9;
/** Marks older than this say nothing any more: they are not saved. */
const OLD = 7200;

export class Memory {
  private marks = new Map<string, number>();
  private waits = new Map<string, { from: number; seen: number }>();
  /** The wishes the city saves for, from one round to the next. */
  readonly savings = new Map<string, Saving>();
  /** The long line in hand. */
  line?: Works;
  /** The track of lines taken back that is still to be erased. */
  left: string[] = [];
  stocks: StockNote = { at: NEVER, given: {}, want: {}, short: {} };
  /** What was done for each thing that lacked. */
  tries: Record<string, Try[]> = {};
  readonly failed = new Failures();
  readonly misses = new Map<string, { n: number; at: number }>();

  /** `ground`: what a refused place depends on; `stock`: what a wish left for its price depends on; `held`: is that price all in the city? */
  constructor(private now: () => number, readonly ground: () => string = () => "", private stock: (item: string) => string = () => "", private held: (cost: Stack[]) => boolean = () => false) {}

  // ---------- when ----------

  mark = (key: string): void => void this.marks.set(key, this.now());
  unmark = (key: string): void => void this.marks.delete(key);
  /** When it was marked last; long ago when it never was. */
  at = (key: string): number => this.marks.get(key) ?? NEVER;
  /** Was it marked less than so many seconds ago? */
  rests = (key: string, seconds: number): boolean => this.now() - this.at(key) < seconds;

  // ---------- what failed: no place, or saved for in vain ----------

  private name = (act: Named) => `place ${id(act)} ${act.item ?? ""}`;
  noPlace = (act: Named): void => {
    const key = this.name(act);
    this.failed.put(key, this.ground());
    this.misses.set(key, { n: (this.misses.get(key)?.n ?? 0) + 1, at: this.now() });
  };
  /** It was done: forget the refusal. */
  placed = (act: Named): void => {
    this.failed.drop(this.name(act));
    this.misses.delete(this.name(act));
  };
  /**
   * Was no place found for it, on the ground as it still is, or too short a while ago? Each failure in a row doubles
   * the wait, whatever has changed meanwhile: the same thing is not tried over and over.
   */
  missed = (act: Named): boolean => {
    const key = this.name(act), miss = this.misses.get(key);
    return this.failed.holds(key, this.ground()) ||
      (!!miss && miss.n > 1 && this.now() - miss.at < Math.min(HABITS.know.missMost, HABITS.know.missAgain * 2 ** (miss.n - 2)));
  };

  /** This act is left for another answer, until there is more of `item` or more who make it. */
  leave = (what: string, item = ""): void => {
    if (item) this.failed.put(`left ${what}`, `${item}|${this.stock(item)}`);
  };

  /** Is it left aside for now: no place on this ground, or saved for in vain? `firm`: it is the quest in hand or a home, that nothing can replace: only the ground may refuse it. */
  barred(act: Named & { recipe?: string; cost?: Stack[] }, firm = false): boolean {
    // nothing of its price lacks: what was left for a good is taken up again
    if (!firm && act.cost && this.held(act.cost)) for (const name of [id(act), act.what]) this.failed.drop(`left ${name}`);
    // (left by its quarter here, or by its name alone when the mayor changes his goal: act/unstick.ts)
    for (const name of firm ? [] : [id(act), act.what]) {
      const was = this.failed.list[`left ${name}`];
      const item = was?.split("|")[0];
      if (item && this.failed.holds(`left ${name}`, `${item}|${this.stock(item)}`)) return true;
    }
    // (a piece made by hand only missed what somebody else took on the way: it is tried again at once)
    return !act.recipe && this.missed(act);
  }

  /** One more round without its price, `item` lacking. `firm`: it has no other answer, it is never left aside. True: it was waited for too long. */
  waited(key: string, act: Named, firm: boolean, item?: string): boolean {
    const now = this.now(), was = this.waits.get(key), from = was && now - was.seen < HABITS.know.lost ? was.from : now;
    this.waits.set(key, { from, seen: now });
    if (now - from < HABITS.know.inVain || firm) return false;
    this.waits.delete(key);
    this.savings.delete(key);
    this.leave(id(act), item);
    return true;
  }

  /** Does the city save for this wish, whatever the act? */
  saves = (why: string): boolean => [...this.savings.values()].some((s) => s.why === why);

  // ---------- with the game ----------

  get note(): MemoryNote {
    const now = this.now(), young = <T>(m: Map<string, T>, at: (x: T) => number) => Object.fromEntries([...m].filter(([, x]) => now - at(x) < OLD));
    return {
      marks: young(this.marks, (x) => x),
      failed: this.failed.list,
      misses: Object.fromEntries(this.misses),
      waits: young(this.waits, (x) => x.seen),
      savings: Object.fromEntries(this.savings),
      ...(this.line ? { line: this.line } : {}),
      ...(this.left.length ? { left: this.left } : {}),
      ...(this.stocks.at > NEVER ? { stocks: this.stocks } : {}),
    };
  }
  set note(n: MemoryNote) {
    this.marks = new Map(Object.entries(n.marks));
    this.failed.list = n.failed ?? {};
    this.misses.clear();
    for (const [k, v] of Object.entries(n.misses ?? {})) this.misses.set(k, v);
    this.waits = new Map(Object.entries(n.waits));
    this.line = n.line;
    this.left = n.left ?? [];
    this.stocks = n.stocks ?? { at: NEVER, given: {}, want: {}, short: {} };
    this.savings.clear();
    for (const [k, s] of Object.entries(n.savings)) this.savings.set(k, s);
  }
}
