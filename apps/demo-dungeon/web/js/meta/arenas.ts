/** The arenas that were built, with their best scores and a small photograph. Apart from the progress: they are large. */
import type { Level } from "../beasts/hero.ts";
import { arenasOf, isOfDay } from "../decks/daily.ts";
import type { ArenaSave, DeckId } from "../decks/types.ts";
import { LEVEL_IDS } from "./badges.ts";
import type { Store } from "./progress.ts";

export const ARENAS = "demo-dungeon:arenas";
export const MOST_ARENAS = 24;
/** What became of an arena to keep: full, it is left out; unsaved, it is only there until the page is left. */
export type Keeping = "kept" | "full" | "unsaved";

const text = (v: unknown): boolean => typeof v === "string";
const num = (v: unknown): boolean => Number.isFinite(v);
const texts = (v: unknown): boolean => Array.isArray(v) && v.every(text);
/** Whether what was read can be grown again. */
function sound(v: unknown): v is ArenaSave {
  const a = v as ArenaSave | null;
  return !!a && a.v === 1 && text(a.id) && text(a.name) && num(a.seed) && num(a.made) && num(a.shine) && text(a.relief) && typeof a.complete === "boolean" &&
    texts(a.decks) && texts(a.pieces) && !!a.best && typeof a.best === "object" && (a.photo === undefined || text(a.photo)) &&
    Array.isArray(a.blocks) && a.blocks.every((b) => !!b && text(b.target) && (b.at === null || Array.isArray(b.at) && b.at.length === 2 && b.at.every(num)));
}

interface Day { day: string; all: boolean; level: Level; own: string; arenas: ArenaSave[] }
const isDay = (v: unknown): v is Day => {
  const d = v as Day | null;
  return !!d && text(d.day) && typeof d.all === "boolean" && text(d.level) && text(d.own) && Array.isArray(d.arenas) && d.arenas.every(sound);
};

export class Arenas {
  private all: ArenaSave[] = [];
  /** Those of the day, with their best scores, and the decks they were thrown from: one set a level for what was won, others with all unlocked, that looked at last first. */
  private days: Day[] = [];
  /** The level the arenas are thrown at. */
  private at: Level = "normal";
  constructor(private store: Store) {
    try {
      const had = JSON.parse(store.getItem(ARENAS) ?? "null");
      if (Array.isArray(had?.arenas)) this.all = had.arenas.filter(sound);
      if (Array.isArray(had?.days)) this.days = had.days.filter(isDay);
      if (LEVEL_IDS.includes(had?.level)) this.at = had.level;
    } catch { /* it cannot be read: none */ }
  }
  /** Written, without the oldest photographs if there is no room with them; false: it cannot be. */
  private save(): boolean {
    const out = [...this.all].sort((a, b) => a.made - b.made);
    for (let i = 0;; i++) {
      try {
        this.store.setItem(ARENAS, JSON.stringify({ level: this.at, days: this.days, arenas: out }));
        return this.all = out, true;
      } catch { /* private mode, quota */ }
      while (i < out.length && !out[i].photo) i++;
      if (i >= out.length) return false;
      const { photo: _, ...bare } = out[i];
      out[i] = bare;
    }
  }
  get level(): Level {
    return this.at;
  }
  set level(level: Level) {
    this.at = level, this.save();
  }
  /** Newest first. */
  list = (): ArenaSave[] => [...this.all].sort((a, b) => b.made - a.made);
  /** Those of that day at that level, for who has these decks there: they change with a new deck, as long as none was played. `all`: with all unlocked, others, apart. */
  today(day: string, own: readonly DeckId[], level: Level, all = false): ArenaSave[] {
    const is = (d: Day) => d.day === day && d.all === all && d.level === level;
    const has = own.join(), had = this.days.find(is), keeps = had && (had.own === has || had.arenas.some((a) => Object.keys(a.best).length));
    if (keeps && had === this.days[0]) return had.arenas;
    const now = keeps ? had : { day, all, level, own: has, arenas: arenasOf(day, own, level) };
    this.days = [now, ...this.days.filter((d) => d.day === day && !is(d))], this.save();
    return now.arenas;
  }
  /** A new one, or one that was changed (same id). */
  keep(a: ArenaSave): Keeping {
    const i = this.all.findIndex((o) => o.id === a.id);
    if (i < 0 && this.all.length >= MOST_ARENAS) return "full";
    if (i < 0) this.all.push(a);
    else this.all[i] = a;
    return this.save() ? "kept" : "unsaved";
  }
  rename(id: string, name: string): void {
    const a = this.all.find((o) => o.id === id);
    if (a && name.trim()) a.name = name.trim(), this.save();
  }
  remove(id: string): void {
    this.all = this.all.filter((o) => o.id !== id), this.save();
  }
  /** Keeps the score if it is the best of that arena at that level; true: it is a record. */
  best(id: string, level: Level, score: number): boolean {
    const a = [...this.all, ...this.days.flatMap((d) => d.arenas)].find((o) => o.id === id);
    if (!a || score <= (a.best[level] ?? 0)) return false;
    return a.best = { ...a.best, [level]: score }, this.save(), true;
  }
  /** Whether that arena of the day was not played yet, at any level. */
  fresh = (a: ArenaSave): boolean => isOfDay(a) && !this.days.some((d) => d.arenas.some((o) => o.seed === a.seed && Object.keys(o.best).length));
  clear(): void {
    this.all = [], this.days = [], this.save();
  }
}
