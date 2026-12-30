/**
 * Where the camera and the player are at the time of a picture. The page sends them with their time, each time it steps; a
 * page that works hard steps late, and drawn as received the land would stop, then jump. They are drawn a little after, on
 * the way between two of them, or a little further when the next one is late. Pure.
 */
import type { IsoView } from "@iso-engine/iso/view.ts";

export interface Glided {
  view: IsoView;
  /** The player; null: nobody. */
  who: { x: number; y: number } | null;
}
interface Seen extends Glided {
  at: number;
}

/** Ms: how long after their time they are drawn, and how far past the last one a walk goes on. */
const AFTER = 1000 / 60, FURTHER = 25;
/** Tiles, ms: further apart, it is another place, or another walk. */
const FAR = 4, LONG = 200;

export class Glide {
  private seen: Seen[] = [];

  clear(): void {
    this.seen.length = 0;
  }

  add(at: number, { view, who }: Glided): void {
    const last = this.seen.at(-1);
    if (last && (at <= last.at || at - last.at > LONG || Math.abs(view.x - last.view.x) + Math.abs(view.y - last.view.y) > FAR || !who !== !last.who)) this.clear();
    this.seen.push({ at, view, who });
    if (this.seen.length > 8) this.seen.shift();
  }

  /** Something is still on its way at `now`. */
  moving(now: number): boolean {
    const last = this.seen.at(-1);
    return !!last && this.seen.length > 1 && now - AFTER < last.at + (this.walks() ? FURTHER * 2 : 0);
  }

  /** Null: nothing was said. */
  at(now: number): Glided | null {
    const { seen } = this, t = now - AFTER, last = seen.at(-1);
    if (!last) return null;
    if (seen.length < 2 || t <= seen[0].at) return seen[0];
    if (t < last.at) {
      const i = seen.findIndex((s) => s.at > t);
      return between(seen[i - 1], seen[i], (t - seen[i - 1].at) / (seen[i].at - seen[i - 1].at));
    }
    // only a walk goes on by itself, and comes back if it was over
    const late = t - last.at, before = seen.at(-2)!;
    return this.walks() && late > 0 && late < FURTHER * 2 ? between(before, last, 1 + Math.min(late, FURTHER * 2 - late) / (last.at - before.at)) : last;
  }

  private walks(): boolean {
    const a = this.seen.at(-2)?.who, b = this.seen.at(-1)?.who;
    return !!a && !!b && (a.x !== b.x || a.y !== b.y);
  }
}

function between(a: Seen, b: Seen, k: number): Glided {
  const mix = (p: number, q: number) => p === q ? p : p + (q - p) * k;
  return {
    view: { ...b.view, x: mix(a.view.x, b.view.x), y: mix(a.view.y, b.view.y), z: mix(a.view.z, b.view.z), zoom: k > 1 ? b.view.zoom : mix(a.view.zoom, b.view.zoom) },
    who: a.who && b.who && { x: mix(a.who.x, b.who.x), y: mix(a.who.y, b.who.y) },
  };
}
