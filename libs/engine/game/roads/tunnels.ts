/**
 * Underground belts: a belt drawn across a building, a path or a rail goes under it. The tile before and the
 * tile after are its two mouths; the hidden tiles stay part of the line (the pieces ride them) but carry no path.
 *
 *   hiddenTiles(drawn, open, blocked, max) -> the tile keys of the stroke that go under
 *   cutUnder(belt, laid)                   -> the hidden tiles that still have both their mouths
 */
import { tileKey } from "./graph.ts";
import type { Belt, Point } from "../types.ts";

/** A step of one tile along x or y; null otherwise. */
const stepOf = (a: Point, b: Point) => (Math.abs(b.x - a.x) + Math.abs(b.y - a.y) === 1 ? `${b.x - a.x},${b.y - a.y}` : null);

/**
 * Runs of `blocked` tiles of a stroke, at most `max` long, straight from an `open` tile to another one.
 * A turn, a longer run or a run at the start or the end of the stroke is left alone.
 */
export function hiddenTiles(drawn: Point[], open: (k: string) => boolean, blocked: (k: string) => boolean, max: number): Set<string> {
  const out = new Set<string>(), keys = drawn.map((t) => tileKey(t.x, t.y));
  for (let i = 1; i < drawn.length; i++) {
    if (!blocked(keys[i]) || !open(keys[i - 1])) continue;
    const way = stepOf(drawn[i - 1], drawn[i]);
    let j = i;
    while (j < drawn.length && j - i <= max && !open(keys[j]) && blocked(keys[j]) && stepOf(drawn[j - 1], drawn[j]) === way) j++;
    if (way && j - i <= max && j < drawn.length && open(keys[j]) && stepOf(drawn[j - 1], drawn[j]) === way) {
      for (let k = i; k < j; k++) out.add(keys[k]);
    }
    i = j - 1;
  }
  return out;
}

/** The hidden tiles of a line whose two mouths are still laid. */
export function cutUnder(belt: Belt, laid: (k: string) => boolean): Set<string> {
  const under = new Set(belt.under ?? []), kept = new Set<string>();
  for (let i = 0; i < belt.tiles.length; i++) {
    if (!under.has(belt.tiles[i])) continue;
    let j = i;
    while (under.has(belt.tiles[j])) j++;
    const before = belt.tiles[i - 1], after = belt.tiles[j];
    if (before && after && laid(before) && laid(after)) { for (let k = i; k < j; k++) kept.add(belt.tiles[k]); }
    i = j;
  }
  return kept;
}
