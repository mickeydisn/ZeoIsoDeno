/**
 * The free pieces of ways (`GrowKind.way`), shared by the two layouts (research.ts, grow.ts for the yards):
 *
 *   wide    a stretch of way becomes two tiles across
 *   plaza   a little square: a strip one tile wide and 3 to 5 long beside a stretch of way, and a second way along its
 *           other side. Planted, it is walked round: the two ways join at one of its ends
 *
 * Only the choice of the tiles; each layout keeps and draws them its own way. Pure.
 */
import { key, SIDES, type Spot, spot } from "./research/researchTiles.ts";

export interface WayGround {
  /** The ways there are. */
  ways: ReadonlySet<string>;
  /** May a new piece run along this way tile (false: it is part of another piece, or not level). */
  along?(k: string, first: string): boolean;
  /** Free for a new tile of a piece whose stretch starts at `first`: nothing stands there, no way. */
  open(k: string, first: string): boolean;
  /** The last word on a candidate (nothing is shut in). */
  keeps?(piece: Piece): boolean;
  /** How good a candidate is, apart from what the piece says itself. */
  worth?(piece: Piece, stretch0: string): number;
}

export interface Piece {
  /** The way there was, kept. */
  stretch: string[];
  /** Plaza: the little square. */
  strip: string[];
  /** The new way: the second side of the square, or the second lane of a wide way. */
  side: string[];
  /** A planted square: the tiles that join its two ways round one end. */
  link: string[];
  planted: boolean;
}

export const PLAZA_MIN = 3, PLAZA_MAX = 5;

/** The new tiles of a piece. */
export const freshOf = (p: Piece): string[] => [...p.strip, ...p.side, ...p.link];

/** The best place for one more piece, `long` tiles at most. Null: none. */
export function findPiece(how: "wide" | "plaza", g: WayGround, long: number, roll: (...n: number[]) => number): Piece | null {
  const min = how === "plaza" ? PLAZA_MIN : 1, max = how === "plaza" ? Math.min(long, PLAZA_MAX) : long;
  // a square: the longest most often, not always
  const want = how === "plaza" ? Math.max(min, max - [0, 0, 0, 1, 1, 2][Math.floor(6 * roll(61))]) : max;
  const sizes = [want, ...Array.from({ length: max - min + 1 }, (_, i) => max - i).filter((s) => s !== want)];
  const planted = how === "plaza" && roll(63) < 0.45;
  // along a way there is; else (a square) both its ways are new, at an end or a side of the network
  const near = new Set(how === "plaza" ? [...g.ways].flatMap((w) => nextTo(w).flatMap((m) => [m, ...nextTo(m)])) : []);
  for (const fresh of how === "plaza" ? [false, true] : [false]) {
    for (const size of sizes) {
      const found: { piece: Piece; worth: number }[] = [];
      for (const start of fresh ? near : g.ways) {
        const [x, y] = spot(start);
        for (const [ax, ay] of [[1, 0], [0, 1]]) {
          const cell = (i: number, line: number) => key(x + i * ax + line * ay, y + i * ay + line * ax);
          // (most starts fall here, before anything is made)
          if (!fresh) {
            let i = 0;
            while (i < size && g.ways.has(cell(i, 0)) && (g.along?.(cell(i, 0), start) ?? true)) i++;
            if (i < size) continue;
          }
          const run = (line: number) => Array.from({ length: size }, (_, i) => cell(i, line));
          const stretch = run(0);
          /** The way tile the piece hangs on. */
          const from = fresh ? stretch.flatMap(nextTo).find((k) => g.ways.has(k)) : start;
          if (!from || (fresh && !stretch.every((k) => g.ways.has(k) ? g.along?.(k, from) ?? true : g.open(k, from)))) continue;
          for (const s of [1, -1]) {
            const strip = how === "plaza" ? run(s) : [], side = run(how === "plaza" ? 2 * s : s);
            if (![...strip, ...side].every((k) => g.open(k, from))) continue;
            let link: string[] = [], grass = planted;
            if (planted) {
              const ends = [-1, size].map((i) => [cell(i, 0), cell(i, s), cell(i, 2 * s)].filter((k) => !g.ways.has(k)))
                .filter((l) => l.every((k) => g.open(k, from)));
              link = ends.sort((a, b) => a.length - b.length)[0] ?? [];
              // no way round: a paved one
              if (!ends.length) grass = false;
            }
            const piece: Piece = { stretch, strip, side, link, planted: grass };
            found.push({ piece, worth: (g.worth?.(piece, from) ?? 0) + 0.5 * roll(x, y, ax, s) });
          }
        }
      }
      const best = found.sort((a, b) => b.worth - a.worth).find(({ piece }) => g.keeps?.(piece) ?? true);
      if (best) return best.piece;
    }
  }
  return null;
}

/** The cells on the far side of the stretch, and past the new way. */
export function flanks(p: Piece): [string[], string[]] {
  const [x, y] = spot(p.stretch[0]), [u, v] = spot(p.side[0]), n = Math.abs(u - x) + Math.abs(v - y);
  const dx = (u - x) / n, dy = (v - y) / n;
  const move = (k: string, m: number) => key(spot(k)[0] + m * dx, spot(k)[1] + m * dy);
  return [p.stretch.map((k) => move(k, -1)), p.side.map((k) => move(k, 1))];
}
export const nextTo = (k: string): string[] => SIDES.map(([a, b]) => key(spot(k)[0] + a, spot(k)[1] + b));
export const middleOf = (cells: readonly string[]): Spot => {
  const all = cells.map(spot);
  return { x: all.reduce((n, c) => n + c[0], 0) / all.length, y: all.reduce((n, c) => n + c[1], 0) / all.length };
};
