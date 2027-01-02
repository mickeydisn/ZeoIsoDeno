/** The surprise grown ahead, while it is composed: one thread, whose words are kept until that arena is asked for. */
import type { ArenaAsk, ArenaTold } from "./arenaWorker.ts";
import { kitDecksOf } from "./ground.ts";
import type { ArenaSave, DeckId } from "./types.ts";

export type Opening = Extract<ArenaAsk, { open: unknown }>["open"];
/** What a thread is told to open an arena; `from` gives the address of the kits of a deck. */
export const openingOf = ({ seed, relief, site, decks, pieces, blocks, size, most }: ArenaSave, from: (id: DeckId) => string, played = false, whole = false): Opening =>
  ({ save: { seed, relief, decks, pieces, blocks, size, most, ...(site && { site }) }, from: kitDecksOf(decks).map(from), played, whole });

export class Ahead<T extends Pick<Worker, "postMessage" | "terminate" | "onmessage" | "onerror">> {
  private had: { key: string; own: T; told: ArenaTold[]; to?: (t: ArenaTold) => void; failed?: (why: string) => void; dead?: true } | null = null;
  constructor(private make: () => T) {}

  /** Begins to grow it; the same asked again goes on. */
  prepare(open: Opening): void {
    const key = JSON.stringify(open);
    if (this.had?.key === key) return;
    this.drop();
    const own = this.make(), had: NonNullable<Ahead<T>["had"]> = this.had = { key, own, told: [] };
    own.onmessage = ({ data }: MessageEvent<ArenaTold>) => had.to ? had.to(data) : had.told.push(data);
    own.onerror = (e: ErrorEvent) => (had.dead = true, console.error(e), had.failed?.(e.message));
    own.postMessage({ open } satisfies ArenaAsk);
  }
  /** The thread of this very arena, the caller's from now on: `listen` hears what was told already, then the rest. None, or another arena: null. */
  take(open: Opening): { own: T; listen(told: (t: ArenaTold) => void, failed: (why: string) => void): void } | null {
    const had = this.had;
    if (!had || had.dead || had.key !== JSON.stringify(open)) return this.drop(), null;
    this.had = null;
    return { own: had.own, listen: (told, failed) => (had.to = told, had.failed = failed, had.told.splice(0).forEach(told)) };
  }
  drop(): void {
    this.had?.own.terminate(), this.had = null;
  }
}
