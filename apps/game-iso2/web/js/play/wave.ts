/**
 * The wave of a growth, as a pure function of the time: each new tile drops into place, then a ring spreads from it
 * over the building, tile by tile; a tile reached goes dark and comes back closed around the tiles grown so far.
 * The building stays closed and whole all along: a tile keeps its old self until a ring reaches it. A yard shows its earth
 * first, then its props drop on it.
 */
import type { LayoutTile } from "../../../../../libs/engine/generator/building/villageLayout.ts";

/** Seconds, before the whole is stretched or hurried: between two new tiles, the drop, a ring, a tile gone dark. */
const GAP = 0.5, DROP = 0.3, RING = 0.14, DARK = 0.28;
/** The wave lasts no less, and no more, than this. */
export const SHORTEST = 3, LONGEST = 9;
/** Levels a new tile falls from. */
const HIGH = 5;

export interface WaveTile {
  tile: LayoutTile;
  /** In the dark of a ring. */
  dark: boolean;
  /** A tile that does not change: the ring only dims it. */
  dim?: boolean;
  /** 0: nothing of it is seen yet, only its ground. */
  alpha: number;
  /** Levels above its place. */
  lift: number;
}

export interface Wave {
  from: ReadonlyMap<string, LayoutTile>;
  to: ReadonlyMap<string, LayoutTile>;
  /** The grown tiles, in the order they were placed. */
  added: readonly { x: number; y: number }[];
  /** `after[i]`: the building closed once the new tile `i` stands, when it is known; else the ring gives `to`. */
  after?: readonly (ReadonlyMap<string, LayoutTile> | undefined)[];
}

/** Open ground of a court or a yard: bare, or with props of the yard kits on it. */
export const isYard = (t: LayoutTile): boolean => !t.solid && t.items.every((i) => i.key.includes("yard_"));

const keyOf = (t: { x: number; y: number }): string => `${t.x},${t.y}`;
const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const looks = (t: LayoutTile | undefined): string => t ? t.items.map((i) => `${i.key}:${i.up}:${i.ox}:${i.oy}`).join() : "";

/** Seconds between two new tiles: a long order goes faster. */
const gapOf = (n: number): number => Math.min(GAP, 6 / Math.max(1, n));

/** The length of the wave before it is stretched or hurried. */
function raw(w: Wave): number {
  const all = [...w.from.values(), ...w.to.values()];
  return Math.max(DROP + DARK, ...w.added.map((a, i) => i * gapOf(w.added.length) + 2 * DROP + Math.max(0, ...all.map((t) => far(a, t))) * RING + DARK));
}

export const waveSeconds = (w: Wave): number => Math.min(LONGEST, Math.max(SHORTEST, raw(w)));

/** The tiles to draw `seconds` after the start; null when the wave is over (draw `to`). */
export function waveAt(w: Wave, seconds: number): WaveTile[] | null {
  const length = waveSeconds(w);
  if (seconds >= length) return null;
  const t = seconds * raw(w) / length, gap = gapOf(w.added.length), order = new Map(w.added.map((a, i) => [keyOf(a), i]));
  // when a new tile stands: a yard has its earth first
  const ready = w.added.map((a, i) => i * gap + (w.to.has(keyOf(a)) && isYard(w.to.get(keyOf(a))!) ? 2 : 1) * DROP);
  const out: WaveTile[] = [], shut = w.added.map((_, i) => i === w.added.length - 1 ? w.to : w.after?.[i] ?? w.to);
  for (const key of new Set([w.from, w.to, ...shut].flatMap((m) => [...m.keys()]))) {
    const mine = order.get(key), at = (w.to.get(key) ?? w.from.get(key) ?? shut.find((m) => m.has(key))!.get(key))!;
    const stands = mine !== undefined && t >= ready[mine] - DROP;
    // its self so far, and what the ring passing over it now does to it
    let now = w.from.get(key), dark = false, dim = false, gone = 0;
    if (mine !== undefined && t >= mine * gap) now = shut[mine].get(key) ?? w.to.get(key);
    const rings = w.added.map((a, i) => ({ i, at: ready[i] + far(a, at) * RING })).sort((a, b) => a.at - b.at);
    for (const ring of rings) {
      if (ring.i === mine || t < ring.at) continue;
      // a tile still to come keeps its old self: the final close would show it before its time
      if (mine !== undefined && t < mine * gap && shut[ring.i] === w.to) continue;
      // an older close never comes back over a newer one
      if (mine !== undefined && t >= mine * gap && ring.i < mine) continue;
      const next = shut[ring.i].get(key);
      if (t < ring.at + DARK) {
        const changes = looks(now) !== looks(next);
        dark ||= changes, dim ||= !changes;
        if (now && !next) gone = (t - ring.at) / DARK;
      }
      if (t >= ring.at + DARK / 2 && (next || t >= ring.at + DARK)) now = next;
    }
    if (mine !== undefined && t >= mine * gap) {
      // a new tile: its ground, then it drops into place
      const falls = ready[mine] - DROP;
      if (!now) continue;
      if (!stands) out.push({ tile: now, dark: false, alpha: 0, lift: 0 });
      else {
        const left = Math.max(0, 1 - (t - falls) / DROP);
        out.push({ tile: now, dark: dark || t < ready[mine] + DARK, alpha: 1, lift: left * left * HIGH });
      }
      continue;
    }
    // a tile that goes fades in the ring; one that does not change only dims
    if (!now || gone >= 0.95) continue;
    out.push({ tile: now, dark, ...(dim && !dark ? { dim: true } : {}), alpha: 1 - gone, lift: 0 });
  }
  return out;
}
