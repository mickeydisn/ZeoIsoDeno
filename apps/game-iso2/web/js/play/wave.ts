/**
 * The wave of a growth, as a pure function of the time: each new tile drops into place, then a ring spreads from it
 * over the building, tile by tile; a tile reached goes dark and comes back as its new self. The building stays
 * closed and whole all along: a tile keeps its old self until the first ring reaches it. A yard shows its earth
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
}

export const isYard = (t: LayoutTile): boolean => t.items.length > 0 && t.items.every((i) => i.key.includes("yard_"));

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
  const ready = w.added.map((a, i) => i * gap + (isYard(w.to.get(keyOf(a)) ?? { items: [] } as unknown as LayoutTile) ? 2 : 1) * DROP);
  const out: WaveTile[] = [];
  for (const key of new Set([...w.from.keys(), ...w.to.keys()])) {
    const was = w.from.get(key), will = w.to.get(key), at = (will ?? was)!, mine = order.get(key);
    // when the rings of the other new tiles reach this one
    const rings = w.added.flatMap((a, i) => i === mine ? [] : [ready[i] + far(a, at) * RING]);
    const dark = rings.some((r) => t >= r && t < r + DARK), reached = rings.some((r) => t >= r + DARK / 2);
    if (mine !== undefined && will) {
      const start = mine * gap, falls = ready[mine] - DROP;
      if (t >= falls) {
        const left = Math.max(0, 1 - (t - falls) / DROP);
        out.push({ tile: will, dark: dark || t < ready[mine] + DARK, alpha: 1, lift: left * left * HIGH });
      } else if (t >= start) out.push({ tile: will, dark: false, alpha: 0, lift: 0 });
      else if (was) out.push({ tile: was, dark, alpha: 1, lift: 0 });
      continue;
    }
    if (!w.added.length || (!was && !reached)) continue;
    const changes = looks(was) !== looks(will), now = reached ? will : was;
    // a tile that goes fades in the ring; one that does not change only dims
    if (!now) {
      const alpha = 1 - (t - Math.min(...rings)) / DARK;
      if (alpha > 0.05) out.push({ tile: was!, dark: true, alpha: Math.min(1, alpha), lift: 0 });
    } else out.push({ tile: now, dark: dark && changes, ...(dark && !changes ? { dim: true } : {}), alpha: 1, lift: 0 });
  }
  return out;
}
