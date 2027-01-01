/** The arenas that were built, with their best scores and a small photograph. Apart from the progress: they are large. */
import type { ArenaSave } from "../decks/types.ts";
import { LEVEL_IDS } from "./badges.ts";
import type { Store, Track } from "./progress.ts";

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

export class Arenas {
  private all: ArenaSave[] = [];
  /** The level the arenas are thrown at. */
  private at: Track = "normal";
  constructor(private store: Store) {
    try {
      const had = JSON.parse(store.getItem(ARENAS) ?? "null");
      if (Array.isArray(had?.arenas)) this.all = had.arenas.filter(sound);
      if ([...LEVEL_IDS, "3d"].includes(had?.level)) this.at = had.level;
    } catch { /* it cannot be read: none */ }
  }
  /** Written, without the oldest photographs if there is no room with them; false: it cannot be. */
  private save(): boolean {
    const out = [...this.all].sort((a, b) => a.made - b.made);
    for (let i = 0;; i++) {
      try {
        this.store.setItem(ARENAS, JSON.stringify({ level: this.at, arenas: out }));
        return this.all = out, true;
      } catch { /* private mode, quota */ }
      while (i < out.length && !out[i].photo) i++;
      if (i >= out.length) return false;
      const { photo: _, ...bare } = out[i];
      out[i] = bare;
    }
  }
  get level(): Track {
    return this.at;
  }
  set level(level: Track) {
    this.at = level, this.save();
  }
  /** Newest first. */
  list = (): ArenaSave[] => [...this.all].sort((a, b) => b.made - a.made);
  /** A surprise is played once: it is kept among one's arenas, as thrown (same id), the newest first. When they are all there, the oldest thrown one makes room; none thrown, it is not kept. */
  played(a: ArenaSave): void {
    if (this.all.some((o) => o.id === a.id)) return;
    if (this.all.length >= MOST_ARENAS) {
      const old = this.all.filter((o) => o.thrown).sort((x, y) => x.made - y.made)[0];
      if (!old) return;
      this.all = this.all.filter((o) => o !== old);
    }
    this.all.push({ ...a, thrown: true, made: Math.max(Date.now(), ...this.all.map((o) => o.made + 1)) }), this.save();
  }
  /** A surprise kept before it was grown: its blocks, so that it is not thrown again. */
  built({ id, blocks, shine }: ArenaSave): void {
    const bare = this.all.filter((o) => o.id === id && !o.blocks.length);
    for (const o of bare) o.blocks = blocks, o.shine = shine;
    if (bare.length && blocks.length) this.save();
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
  /** A night was played there: won or lost is counted, and the score kept if it is the best of that level; true: it is a record. */
  best(id: string, level: Track, score: number, won = false): boolean {
    const all = this.all.filter((o) => o.id === id);
    if (!all.length) return false;
    const record = score > (all[0].best[level] ?? 0);
    for (const a of all) {
      if (won) a.wins = (a.wins ?? 0) + 1, a.medals = [...new Set([...(a.medals ?? []), level])];
      else a.losses = (a.losses ?? 0) + 1;
      if (record) a.best = { ...a.best, [level]: score };
    }
    return this.save(), record;
  }
  clear(): void {
    this.all = [], this.save();
  }
}
