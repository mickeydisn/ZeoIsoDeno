/**
 * The pieces riding one line of belt. A line is `tiles.length` tiles long; a piece is [item, position], the
 * position in tiles from the start, the front piece first. Pieces never overlap: a stopped piece stops the
 * ones behind it, so a line with nowhere to put fills up and stands still.
 */
import type { BeltPiece } from "../types.ts";

/** Tiles between two pieces: four to a tile. */
export const GAP = 0.25;
/** Where a line gives its pieces away: the middle of its last tile. */
export const endOf = (tiles: number) => tiles - 0.5;

const round = (v: number) => Math.round(v * 1000) / 1000;

/** A place along the line where a piece may leave it; `take` says if it did. */
export interface Stop {
  at: number;
  /** How far before its place a piece may already be taken (the hand that picks what it needs). */
  reach?: number;
  /** `passes`: the piece goes beyond the place this time (asked once for each piece that goes on). */
  take: (item: string, passes: boolean) => boolean;
}

/**
 * Moves the pieces `step` tiles (the list is replaced, never changed: a tick shares the old one). When nothing
 * moves and nothing leaves, the same list comes back: a jammed line sleeps.
 */
export function advance(line: readonly BeltPiece[], step: number, end: number, stops: Stop[]): BeltPiece[] {
  const out: BeltPiece[] = [];
  let limit = end, still = true;
  // the front piece waits at the end: the hand there picks further back what fits
  const jam = !!line.length && line[0][1] >= end;
  for (const [item, at] of line) {
    const to = round(Math.max(at, Math.min(at + step, limit)));
    if (stops.some((s) => at <= s.at && to >= s.at - (jam ? s.reach ?? 0 : 0) && s.take(item, to > s.at))) continue;
    if (to !== at) still = false;
    out.push([item, to]);
    limit = to - GAP;
  }
  return still && out.length === line.length ? line as BeltPiece[] : out;
}

/** Puts a piece at `at` when there is a free place there; says if it did. */
export function insert(line: BeltPiece[], item: string, at: number): boolean {
  let i = 0;
  while (i < line.length && line[i][1] > at) i++;
  if ((i > 0 && line[i - 1][1] - at < GAP - 1e-6) || (i < line.length && at - line[i][1] < GAP - 1e-6)) return false;
  line.splice(i, 0, [item, at]);
  return true;
}
