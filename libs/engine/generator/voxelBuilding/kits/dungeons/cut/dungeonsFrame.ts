/**
 * What the cut ruins of the dungeons share: their paving, debris, rings and the tiles of a house of three by three
 * (bend, tee, back of a wing). Each file gives its own wall, pier and end. Pure.
 */
import { H, pick, range } from "../dungeonsRich.ts";
import { box, type Primitive, rock, rod, type Rng } from "../../homes/homesTools.ts";

type P = Primitive[];
export type Parts = Readonly<Record<string, (rng: Rng, at: number) => P>>;
type Span = (x0: number, x1: number, y0: number, y1: number, rng: Rng) => P;

/** Stones fallen about (x, y): `step` their tiers in height, `size` the least and the spread of width, depth, height. */
export const debrisOf = (own: readonly string[], count: number, step: number, [w, dw, d, dd, h, dh]: readonly number[]) =>
(x: number, y: number, rx: number, ry: number, rng: Rng, n = count, roles = own): P =>
  range(n).map((i) => rock(pick(rng, roles), x + (rng() - 0.5) * 2 * rx, y + (rng() - 0.5) * 2 * ry, 0.1 + (i % 3) * step, w + rng() * dw, d + rng() * dd, h + rng() * dh, rng, 0.45, 0));

/** The floor of a box in the colour of its shell, loose slabs on it. */
const paving = (w: number, d: number, t: number, margin: number, z: number) =>
(st: { floor: string; slab: readonly string[] }, x0: number, x1: number, y0: number, y1: number, rng: Rng, density = 1.1): P => [
  box(st.floor, x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
  ...range(Math.ceil((x1 - x0) * (y1 - y0) * density)).map(() => box(pick(rng, st.slab), w, d, t + rng() * 0.012, x0 + margin + rng() * Math.max(0, x1 - x0 - 2 * margin), y0 + margin + rng() * Math.max(0, y1 - y0 - 2 * margin), z, rng() * 0.3)),
];
export const flagstones = paving(0.28, 0.23, 0.01, 0.16, 0.052);
export const plates = paving(0.26, 0.22, 0.012, 0.15, 0.06);

/** A ring of rods: flat at `z` about (x, y). */
export const hoop = (x: number, y: number, z: number, r: number, t: number, role: string, n = 12): P =>
  range(n).map((i) => { const a = i * 6.283 / n, b = (i + 1) * 6.283 / n; return rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], t, t, role, 4); });

/** The floor of a whole 3x3 open to the east and south, and to the north when `north`. */
export const crossingOf = (floor: Span) => (north: boolean, rng: Rng): P =>
  [...floor(-H, H, -H, H, rng), ...floor(H, 1.5, -H, H, rng), ...floor(-H, H, H, 1.5, rng), ...(north ? floor(-H, H, -1.5, -H, rng) : [])];

/** The inner angle of the corner `c` (0 NE, 1 SE): a short return on each of the two ways that go on, and their pier. */
export const angleOf = (wall: (s: number, a: number, b: number, look: "stub", rng: Rng) => P, pier: (x: number, y: number, rng: Rng) => P) => (c: number, rng: Rng): P => [
  ...wall(c, H + 0.12, 1.5, "stub", rng), ...wall((c + 1) % 4, -1.5, -H - 0.12, "stub", rng),
  ...pier(c === 0 || c === 1 ? H : -H, c === 1 || c === 2 ? H : -H, rng),
];

/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, W = 3;
type Look = "stub" | "window" | "plain";

/**
 * The tiles of a ruin told by its shell `st`, from its wall, pier and floor. `tees`: the long wall of its T, three
 * tiles; `east`: the last tile of the north wall of its bend.
 */
export function frameOf<S, L extends string>(
  wall: (st: S, s: number, a: number, b: number, look: L | Look, rng: Rng) => P,
  pier: (st: S, x: number, y: number, rng: Rng) => P,
  floor: (st: S, x0: number, x1: number, y0: number, y1: number, rng: Rng) => P,
  tees: (st: S) => readonly L[],
  east: (st: S) => L | Look = () => "plain",
) {
  const crossing = (st: S, north: boolean, rng: Rng): P => crossingOf((x0, x1, y0, y1, r) => floor(st, x0, x1, y0, y1, r))(north, rng);
  const angle = (st: S, c: number, rng: Rng): P => angleOf((s, a, b, look, r) => wall(st, s, a, b, look, r), (x, y, r) => pier(st, x, y, r))(c, rng);
  /** A bend (open east and south): the outer walls on the north and west, their corner, the inner angle. */
  const bend = (st: S, rng: Rng, corner = true): P => [
    ...crossing(st, false, rng),
    ...wall(st, N, -H + 0.1, -0.5, "stub", rng), ...wall(st, N, -0.5, 0.5, "window", rng), ...wall(st, N, 0.5, 1.5, east(st), rng),
    ...wall(st, W, -1.5, -0.5, "plain", rng), ...wall(st, W, -0.5, 0.5, "window", rng), ...wall(st, W, 0.5, H - 0.1, "stub", rng),
    ...(corner ? pier(st, -H, -H, rng) : []), ...angle(st, 1, rng),
  ];
  /** A T (open north, east and south): the west wall runs through, the two inner angles. */
  const tee = (st: S, rng: Rng): P => [
    ...crossing(st, true, rng),
    ...tees(st).flatMap((l, i) => wall(st, W, -1.5 + i, -0.5 + i, l, rng)),
    ...angle(st, 0, rng), ...angle(st, 1, rng),
  ];
  /** The back and the sides of the end of a wing (front to -y), its front left to what stands there. */
  const bay = (st: S, rng: Rng, back: () => P): P => {
    const out: P = [...floor(st, -H, H, -H, 1.5, rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng), ...back()];
    // (west is seen from south to north, east from north to south)
    for (const [a, b, look] of [[0.5, H - 0.1, "stub"], [-0.5, 0.5, "window"], [-1.5, -0.5, "plain"]] as const) out.push(...wall(st, W, a, b, look, rng));
    for (const [a, b, look] of [[0.1 - H, -0.5, "stub"], [-0.5, 0.5, "plain"], [0.5, 1.5, "window"]] as const) out.push(...wall(st, E, a, b, look, rng));
    return out;
  };
  /** The parts of one building: its end, its rows, and what it adds to the bend and to the T. */
  const partsOf = (st: S, end: (st: S, rng: Rng) => P, row: (look: number, rng: Rng) => P, turnIn: (rng: Rng) => P, forkIn: (rng: Rng) => P): Parts => ({
    End: (rng) => end(st, rng),
    Line: (rng, at) => row(at, rng),
    Turn: (rng) => [...bend(st, rng), ...turnIn(rng)],
    Fork: (rng) => [...tee(st, rng), ...forkIn(rng)],
  });
  return { bend, tee, bay, partsOf };
}
