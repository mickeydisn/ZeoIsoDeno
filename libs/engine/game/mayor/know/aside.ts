/**
 * Why a wish of the mayor is put aside: one record for each, the only thing the journals read about it.
 * Kept with the note of the review (`DailyNote.unsure`).
 */
export interface Aside {
  /** The wish, and the thing it brings. */
  wish: string;
  /** What put it aside, in a word, and in words. */
  code: string;
  detail: string;
  /** Time of the game it was first put aside for this, and the last time. */
  since: number;
  at: number;
  item?: string;
}

/** The record in words, to follow the name of the wish. */
export const said = (a: Aside): string => `${a.code}, ${a.detail}`;

export class Asides {
  /** Those of the review before: a wish still aside for the same reason keeps its date. */
  before: Record<string, Aside> = {};

  constructor(private time: () => number, private now: () => Record<string, Aside>) {}

  put(wish: string, code: string, detail: string, item?: string): void {
    const old = this.now()[wish] ?? this.before[wish], at = this.time();
    this.now()[wish] = { wish, code, detail, since: old?.code === code ? old.since : at, at, ...(item ? { item } : {}) };
  }

  /** It is taken up again. */
  back(wish: string): void {
    delete this.now()[wish];
    delete this.before[wish];
  }
}

/**
 * The one memory of what failed: each with what it depended on then, and tried again only once that has changed.
 * Saved with the rest of the mayor's memory (memory.ts).
 */
export class Failures {
  list: Record<string, string> = {};
  put = (key: string, on: string): void => void (this.list[key] = on);
  /** Did it fail, and has nothing it depended on changed since? */
  holds = (key: string, on: string): boolean => this.list[key] === on;
  drop = (key: string): void => void delete this.list[key];
}
