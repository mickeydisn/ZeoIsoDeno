/**
 * Bits of track that belong to the ground: laid when the arena is made, never moved, changed nor paid for. Free, one stands in the
 * way of the tracks, as another track would. A track that comes to its way in takes it whole; taken down, it gives it back. Pure.
 * « Les Foyers » has figures one must ride, « Le Rempart » viaducts one may take.
 */
import { back, dirOf, groundOf, openCell, stepOf, turned } from "./ground.ts";
import { route } from "./route.ts";
import { begin } from "./track.ts";
import { CLEAR, type Dir, fallFor, HIGH, type Make, type Piece, type Plant, type Section, spanOf, type Track } from "./types.ts";

/** A section as a track of its own, to be drawn or ridden. */
export const asTrack = (s: Section): Track => ({ id: -1000 - s.id, from: { port: -1 }, first: s.first, path: s.path, riders: [], stuck: "", stuckAt: 0 });
/** The tile before its way in. */
export const frontOf = (p: Plant, s: Section): number => stepOf(p.grid, s.path[0].cell, back(s.first));

/** A piece, or a tile of belt where the way turns. */
export type Step = Make | "L" | "R";
/** A section to lay. `shapes`: its forms, one of them drawn by lot; each from the one liked best to the one that takes the least room. */
export interface Ride { name: string; sign: string; color: number; shapes: readonly (readonly (readonly Step[])[])[] }
/** One form as it lies from a tile, going +x: its pieces, the tiles it stands on with the lowest level it has there, and how it is left. */
interface Form { pieces: { x: number; y: number; h: number; make: Make }[]; stands: { x: number; y: number; h: number }[]; end: { x: number; y: number; h: number; d: number } }
function formOf(steps: readonly Step[], hand: 1 | -1): Form {
  const form: Form = { pieces: [], stands: [], end: { x: 0, y: 0, h: 0, d: 0 } }, { end } = form;
  for (const step of steps) {
    const turn = step === "R" ? hand : step === "L" ? -hand : 0, make: Make = step === "R" || step === "L" ? "belt" : step, q: Piece = { cell: 0, h: 0, make }, n = spanOf(make), fall = fallFor(q);
    form.pieces.push({ x: end.x, y: end.y, h: end.h, make });
    if (turn) end.d = (end.d + turn + 4) % 4;
    for (let i = 0; i < n; i++) {
      form.stands.push({ x: end.x, y: end.y, h: end.h - Math.max(fall * i / n, fall * (i + 1) / n) });
      end.x += [1, 0, -1, 0][end.d], end.y += [0, 1, 0, -1][end.d];
    }
    end.h -= fall;
  }
  return form;
}
/**
 * Lays these on free ground, each as far as may be from the others and from `shun`; one with no room is left out.
 * `keep`: tiles nothing may stand on. They go one way: a figure needs the run before it.
 */
export function layRides(p: Plant, main: ReadonlySet<number>, rides: readonly Ride[], keep: ReadonlySet<number>, shun: readonly number[], R: () => number): void {
  const { w, h: tall } = p.grid, list = p.sections ??= [], held = new Set(keep), gap = (a: number, b: number) => Math.max(Math.abs(a % w - b % w), Math.abs(Math.floor(a / w) - Math.floor(b / w)));
  const bare = (c: number) => c >= 0 && main.has(c) && openCell(p, c) && !p.grid.solid[c] && !p.portAt.has(c) && !held.has(c);
  /** The tile a place of a form is on, turned `d` and begun at `c`. */
  const put = (c: number, d: Dir, x: number, y: number) => {
    const u = c % w + [x, -y, -x, y][d], v = Math.floor(c / w) + [y, x, -y, -x][d];
    return u < 0 || v < 0 || u >= w || v >= tall ? -1 : v * w + u;
  };
  /** The best place for a form. */
  const placed = (form: Form): { c: number; d: Dir; h: number; s: number } | undefined => {
    let best: { c: number; d: Dir; h: number; s: number } | undefined;
    const { stands, end } = form, mid = stands[stands.length >> 1];
    for (const c of main) {
      if (!bare(c)) continue;
      for (const d of [0, 1, 2, 3] as const) {
        const before = stepOf(p.grid, c, back(d)), out = turned(d, end.d), after = put(c, d, end.x, end.y);
        if (!bare(before) || !bare(stepOf(p.grid, before, back(d))) || !bare(after) || !bare(stepOf(p.grid, after, out))) continue;
        const cells = stands.map((o) => put(c, d, o.x, o.y));
        if (!cells.every(bare)) continue;
        // (nowhere in the ground; come into and left from it, a level up or down at most)
        const h = Math.max(...cells.map((o, i) => groundOf(p, o) - stands[i].h));
        if (Math.abs(groundOf(p, before) - h) > 1 || Math.abs(groundOf(p, after) - h - end.h) > 1 || cells.some((o, i) => h + stands[i].h > groundOf(p, o) + HIGH)) continue;
        const at = put(c, d, mid.x, mid.y), s = Math.min(14, ...[...shun, ...list.map((o) => o.path[o.path.length >> 1].cell)].map((o) => gap(o, at))) + 3 * R();
        if (!best || s > best.s) best = { c, d, h, s };
      }
    }
    return best;
  };
  for (const ride of rides) {
    const first = Math.floor(R() * ride.shapes.length), hand = R() < 0.5 ? 1 : -1;
    let form: Form | undefined, best: ReturnType<typeof placed>;
    for (const shape of ride.shapes.map((_, i) => ride.shapes[(first + i) % ride.shapes.length]).flat()) {
      for (const way of [hand, -hand] as (1 | -1)[]) if (!best) best = placed(form = formOf(shape, way));
      if (best) break;
    }
    if (!best || !form) continue;
    const { c, d, h } = best, id = list.length + 1;
    list.push({ id, name: ride.name, sign: ride.sign, color: ride.color, first: d, both: false, path: form.pieces.map((q) => ({ cell: put(c, d, q.x, q.y), h: h + q.h, make: q.make, fixed: id })) });
    // (one may go round it)
    for (const o of [...form.stands.map((o) => put(c, d, o.x, o.y)), stepOf(p.grid, c, back(d)), put(c, d, form.end.x, form.end.y)]) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) held.add(o + x + y * w);
  }
}

/** Levels a viaduct stands over the ground: a plain belt goes under. */
const OVER = CLEAR;
/** Lays a viaduct along the middle of the shortest way between two tiles, round the buildings; both ways may be taken. False: no room, or too short to help. */
export function layViaduct(p: Plant, from: number, to: number, keep: ReadonlySet<number>, name: string, color: number, long: readonly [least: number, most: number] = [9, 20]): boolean {
  const list = p.sections ??= [], copy: Plant = { ...p, tracks: [] }, way = begin(copy, { port: from });
  if (typeof way === "string") return false;
  const got = route(copy, way, to);
  if (typeof got === "string") return false;
  const g = got.map((q) => groundOf(p, q.cell)), good = got.map((q, i) => q.h === g[i] && !keep.has(q.cell) && !p.portAt.has(q.cell));
  // (the longest part of it that is free, away from both ends)
  for (let n = Math.min(long[1], got.length - 8); n >= long[0]; n--) {
    const first = Math.round((got.length - n) / 2);
    for (const off of [0, 1, -1, 2, -2, 3, -3]) {
      const a = first + off;
      if (a < 2 || a + n > got.length - 2 || !good.slice(a - 1, a + n + 1).every(Boolean)) continue;
      // (up a level a tile, down again; over each bump of the ground)
      const at = Array.from({ length: n }, (_, i) => i), over = (i: number) => g[a + i] + Math.min(i, n - 1 - i, OVER), h = at.map((i) => Math.max(...at.map((j) => over(j) - Math.abs(i - j))));
      if (h[0] !== g[a] || h[n - 1] !== g[a + n - 1]) continue;
      const id = list.length + 1;
      list.push({ id, name, sign: "", color, both: true, first: dirOf(p.grid, got[a - 1].cell, got[a].cell), path: at.map((i) => ({ cell: got[a + i].cell, h: h[i], make: "belt", fixed: id })) });
      return true;
    }
  }
  return false;
}
