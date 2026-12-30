/**
 * The border of a wide road, a quarter of a tile at a time, so that any shape of road is made of a few pieces
 * (which one goes where: apps/game-iso2/web/js/play/network/borders.ts). Pure.
 *
 * The quarter `k` is the corner of the tile between the sides `k` and `k + 1` (NE NW SW SE), the column of the
 * image. A part is a shape of the road there, told by how far a point is inside it from the edge; the edge of its
 * kind is drawn along it: a rim, or the pavement of a paved street.
 *
 * On a tile of the road: `plain`, the rim along the side `k` (`rim0`) or `k + 1` (`rim1`), the corner cut across
 * (`cut`, a diagonal) or rounded (`round`). On the tile beside it, in the notch between two road tiles: `notch_cut`
 * and `notch_round`. Where a straight edge meets a diagonal, the angle is softened: `_0`, `_1`, `_01` on the
 * diagonals (the ends on the side `k`, `k + 1`), `_soft` and `_fill` on the straight piece that goes on, `wedge`
 * in the empty quarter between. The others are only a bit of edge laid over a piece: what a diagonal or an arc of
 * the quarter beside spills (`nick`, `bend`, `tail`), a narrow path coming in (`mouth`), an inner corner.
 */
import type { Raster } from "../../../raster/raster.ts";
import { cell, rgb, type Rgb } from "../land/ground.ts";
import { type Image, LOOKS, RIM, type Road, ROADS, stones } from "./track.ts";

/** A shape: how far inside the road a point is, `a` and `b` its distances to the sides `k` and `k + 1`. */
type Depth = (a: number, b: number) => number;

const straight: Depth = () => 1;
const rim0: Depth = (a) => a;
const rim1: Depth = (_a, b) => b;
const cut: Depth = (a, b) => (a + b - 0.5) / Math.SQRT2;
const round: Depth = (a, b) => 0.5 - Math.hypot(0.5 - a, 0.5 - b);
const notchCut: Depth = (a, b) => -cut(a, b);
const notchRound: Depth = (a, b) => -round(a, b);

/** The radius of the softened angles, in tiles. */
const SOFT = 0.8;
/** Two edges at 45° of each other, the angle rounded: the road is inside both (`within`), or inside either (`either`). */
function within(p: number, q: number): number {
  const e = p - SOFT, f = q - SOFT, c = Math.SQRT1_2;
  if (e >= 0 && f >= 0) return Math.min(p, q);
  if (e < 0 && f - e * c >= 0) return p;
  if (f < 0 && e - f * c >= 0) return q;
  return SOFT - Math.sqrt((e * e + f * f - 2 * c * e * f) / (1 - c * c));
}
const either = (p: number, q: number): number => -within(-p, -q);
const soft = (join: typeof within, one: Depth, two: Depth): Depth => (a, b) => join(one(a, b), two(a, b));

/** The diagonal that a straight edge meets half a tile along: along the side `k`, along the side `k + 1`. */
const goesOn0: Depth = (a, b) => (a - b + 0.5) / Math.SQRT2;
const goesOn1: Depth = (a, b) => goesOn0(b, a);
const side0: Depth = (a) => -a, side1: Depth = (_a, b) => -b;

const SHAPES = {
  plain: straight,
  rim0,
  rim1,
  cut,
  round,
  notch_cut: notchCut,
  notch_round: notchRound,
  cut_0: soft(within, cut, rim0),
  cut_1: soft(within, cut, rim1),
  cut_01: soft(within, soft(within, cut, rim0), rim1),
  notch_cut_0: soft(either, notchCut, side0),
  notch_cut_1: soft(either, notchCut, side1),
  notch_cut_01: soft(either, soft(either, notchCut, side0), side1),
  rim0_soft: soft(within, rim0, goesOn0),
  rim1_soft: soft(within, rim1, goesOn1),
  round_soft0: soft(within, round, goesOn0),
  round_soft1: soft(within, round, goesOn1),
  rim0_fill: soft(either, rim0, cut),
  rim1_fill: soft(either, rim1, cut),
  wedge0: soft(either, side0, (a, b) => (b - a - 0.5) / Math.SQRT2),
  wedge1: soft(either, side1, (a, b) => (a - b - 0.5) / Math.SQRT2),
} satisfies Record<string, Depth>;

/** A diagonal that only touches the corner of the quarter at `p`, `q`. */
const nick = (p: number, q: number): Depth => (a, b) => (Math.abs(a - p) + Math.abs(b - q)) / Math.SQRT2;
/** Half the side of a narrow path that comes in: the edge stops at its own. */
const MOUTH = 2 * RIM;
/** Bits of edge only, laid over another piece. */
const OVER = {
  nick00: nick(0, 0),
  nick05: nick(0, 0.5),
  nick50: nick(0.5, 0),
  nick55: nick(0.5, 0.5),
  bend0: soft(either, rim0, goesOn0),
  bend1: soft(either, rim1, goesOn1),
  tail0: (a, b) => notchRound(b, -a),
  tail1: (a, b) => notchRound(a, -b),
  mouth0: (a, b) => b < MOUTH ? a : 1,
  mouth1: (a, b) => a < MOUTH ? b : 1,
  inner: (a, b) => Math.hypot(a, b),
} satisfies Record<string, Depth>;

export type BorderPart = keyof typeof SHAPES | keyof typeof OVER;
export const BORDER_PARTS = [...Object.keys(SHAPES), ...Object.keys(OVER)] as BorderPart[];

/** The kinds whose edge is a pavement: pale slabs between two kerbs, their width in tiles. */
const PAVED: Partial<Record<Road, Rgb>> = { stone: LOOKS.stone.rim, flagstone: LOOKS.flagstone.rim, asphalt: rgb(0x8d8f98) };
const LINE = 0.03, SLABS = 0.17, PAVEMENT = 0.22;

/** How wide the edge of a wide road is. */
export const edgeWidth = (kind: Road): number => PAVED[kind] ? PAVEMENT : RIM;

/** The colour of the edge at `d` tiles inside the road, at (u, v) of the tile. */
export function edgeColour(kind: Road, d: number, u: number, v: number): Rgb {
  const kerb = PAVED[kind];
  if (!kerb) return LOOKS[kind].rim;
  return d < LINE || d >= SLABS ? kerb : stones(u, v, 6, [rgb(0xd9d6cc), rgb(0xcfccc0)], rgb(0xaeaba0), 0.08);
}

const SEAM = 0.004;

export function borderCell(kind: Road, part: BorderPart, k: number): Raster {
  const look = LOOKS[kind], over = part in OVER, depth: Depth = over ? OVER[part as keyof typeof OVER] : SHAPES[part as keyof typeof SHAPES];
  return cell((_x, _y, u, v) => {
    const far = [1 - u, 1 - v, u, v], a = far[k], b = far[(k + 1) % 4];
    if (a > 0.5 + SEAM || b > 0.5 + SEAM) return undefined;
    const d = depth(a, b);
    // a hair of tolerance: a corner that only touches the edge
    if (d < -1e-9) return undefined;
    if (d < edgeWidth(kind)) return edgeColour(kind, d, u, v);
    // the ground of the whole tile (track.ts, roadFill), so the quarters meet it without a mark
    return over ? undefined : look.paint(u, v, { d: 0.3, s: u, off: 0, past: false, length: 1 });
  });
}

export const borderImages = (): Image[] =>
  ROADS.flatMap((kind) => BORDER_PARTS.map((part) => ({ label: `path_${kind}_border_${part}`, cells: [0, 1, 2, 3].map((k) => borderCell(kind, part, k)) })));
