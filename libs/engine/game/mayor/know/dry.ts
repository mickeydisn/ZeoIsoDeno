/**
 * The workshops that wait while the town holds what they eat: a reserve too far for the carriers. For each one and each
 * thing it eats, how much of the time it had less than a batch of it, lately. A larder beside it cures that (act/larders.ts).
 */
import type { Placed } from "../../types.ts";
import type { City } from "../see/city.ts";
import { HABITS } from "./habits.ts";

/** Seconds between two looks. */
const EVERY = 10;

export interface Want {
  shop: Placed;
  item: string;
  /** Share of the time it was dry, lately. */
  share: number;
}

/** A reserve that fetches what it holds (engine: storeFlow.ts). Read from the state: it is known after a save too. */
export const isLarder = (d: Placed): boolean => d.conf?.flow === "in";

export class Dry {
  /** `seen`: the last time it was dry, or at work once it had been (it keeps its larder while it works). */
  private pairs = new Map<string, { shop: number; item: string; mean: number; seen?: number }>();
  private at?: number;

  constructor(private city: City) {}

  look(): void {
    const { p } = this.city, now = p.s.time, dt = now - (this.at ?? now - EVERY);
    if (dt < EVERY) return;
    this.at = now;
    const weight = Math.min(1, dt / HABITS.know.drySpan), held = new Map<string, boolean>();
    for (const q of p.s.placed) {
      const w = q.built && !q.conf?.off && !p.land.isOutpost(q) ? p.def(q.build).workshop : undefined;
      if (!w || !this.city.crew(q)) continue;
      for (const c of w.in) {
        if (!held.has(c.id)) held.set(c.id, p.stored(c.id) > HABITS.know.dryHeld);
        const dry = held.get(c.id)! && (q.input?.find((x) => x.id === c.id)?.n ?? 0) < c.n;
        const key = `${q.id} ${c.id}`, x = this.pairs.get(key);
        if (!x && !dry) continue;
        const pair = x ?? { shop: q.id, item: c.id, mean: 0 };
        this.pairs.set(key, pair);
        pair.mean += weight * ((dry ? 1 : 0) - pair.mean);
        if (pair.mean >= HABITS.know.dryAt || pair.seen !== undefined) pair.seen = now;
      }
    }
    const long = HABITS.know.dryForget * p.rules.settings.dayMinutes * 60;
    for (const [key, x] of this.pairs) if (x.seen !== undefined ? now - x.seen > long : x.mean < 0.01) this.pairs.delete(key);
  }

  /** The workshops that are or were dry, with what they lacked, the worst first. */
  list(): Want[] {
    const { p } = this.city;
    return [...this.pairs.values()].flatMap((x) => {
      const shop = x.seen === undefined ? undefined : p.at(x.shop);
      return shop ? [{ shop, item: x.item, share: x.mean }] : [];
    }).sort((a, b) => b.share - a.share || a.shop.id - b.shop.id);
  }
}
