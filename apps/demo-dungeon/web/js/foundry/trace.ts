/**
 * The short way shown on the ground, for the player to lay the track along: as the line of a diagram, straight, with few
 * corners, and a shift to the side made half way between its two ends. Only shown: nothing is laid,
 * but all of it could be. Pure.
 */
import { back, DIRS, dirOf, farOf, freeSections, openCell, stepOf, type Taken, takenBy, why } from "./ground.ts";
import { heading, itemOf, nextPiece } from "./track.ts";
import { CLEAR, type Dir, type Piece, type Plant, type Track, type Turn } from "./types.ts";

/** What a tile costs beside its own length: over a tree, over a track, a step of the ground too high; a corner; off the ground; before the way into an attraction, which must stay free. */
const TREE = 8, CROSS = 4, CLIFF = 3, CORNER = 2, ALOFT = 0.5, GATE = 12;
/** Of a viaduct, a tile costs so much: it is there already. */
const LAID = 0.5;
/** Levels above the ground the way may rise to; what is higher already comes down. */
const MOST = 9;
/** Places looked at before it gives up. */
const LOOKS = 100000;
/** Where it may end: a tile, the way it must go on from there, and the height it must be at (`off`: give or take), if any. */
export interface Goal { cell: number; on?: Dir; h?: number; off?: number }
/** `hs`: the height on each tile. `taken`: where a section of the ground is gone through, from which place of `cells` to which. */
export interface Trace { cells: number[]; hs: number[]; taken: [number, number][] }
/** As it is drawn: the tiles of the ground, one after the other. */
export type Way = number[];
/** Where it begins. `first`: the only pieces that may come next, if what is there asks for it. `item`, `self`: what the track carries, and its id. */
export interface Start { cell: number; h: number; d?: Dir; item: string; self?: number; first?: Piece[] }
/** From piece `k` of a track: its end, or where a detour would leave it. */
export function startAt(p: Plant, t: Track, k = t.path.length - 1): Start {
  const cut: Track = { ...t, path: t.path.slice(0, k + 1), to: undefined }, q = cut.path[k], first: Piece[] = [];
  for (const turn of [0, 1, -1] as Turn[]) for (const rise of [0, 1, -1] as const) { const one = nextPiece(p, cut, turn, rise, "belt"); if (typeof one !== "string" && one.fixed === undefined) first.push(one); }
  return { cell: q.cell, h: q.h, d: heading(p, cut), item: itemOf(p, t), self: t.id, first };
}
interface Node { cell: number; h: number; d: Dir | -1; g: number; up?: Node; via?: number[] }

/** What one more tile costs; Infinity: it cannot be. */
function pricesOf(p: Plant, taken: Taken): (from: number, to: number) => number {
  // (under what stands high enough, the way is free)
  const held = (c: number) => !!taken.get(c)?.some((h) => Math.abs(h - p.grid.level[c]) < CLEAR);
  const gates = new Set<number>();
  for (const s of freeSections(p)) if (!s.both) for (let n = 0, c = s.path[0].cell; n < 3 && c >= 0; n++) c = stepOf(p.grid, c, back(s.first)), gates.add(c);
  return (from, to) => {
    if (!openCell(p, to)) return Infinity;
    const step = Math.abs(p.grid.level[to] - p.grid.level[from]);
    return 1 + (p.grid.solid[to] || p.portAt.has(to) ? TREE : 0) + (held(to) ? CROSS : 0) + (gates.has(to) ? GATE : 0) + Math.max(0, step - 1) * CLIFF;
  };
}
/** The heights plain track may have on a tile, come from the one before at `h`: what the player can lay, nothing else. */
function rungsOf(p: Plant, { item, self }: Start, taken: Taken): (from: number, h: number, to: number) => number[] {
  const free = new Map<number, boolean>();
  return (from, h, to) => {
    const ground = p.grid.level[to], flat = h === p.grid.level[from] && Math.abs(ground - h) <= 1 ? ground : h;
    return [...new Set([flat, h - 1, h + 1])].filter((n) => {
      if (n < ground || (n > ground + MOST && n > h)) return false;
      const key = to * 512 + n, had = free.get(key);
      if (had !== undefined) return had;
      const ok = !why(p, item, to, n, self, taken);
      return free.set(key, ok), ok;
    });
  };
}
/**
 * To the nearest of these, by a way that can be laid piece by piece, heights and all; none: there is no such way.
 * `vias`: the sections that may be taken from both ends are.
 */
export function trace(p: Plant, start: Start, goals: readonly Goal[], vias = true): Trace | undefined {
  const taken = takenBy(p), price = pricesOf(p, taken), rungs = rungsOf(p, start, taken), ends = new Map(goals.map((o) => [o.cell, o])), queue: Node[][] = [], best = new Map<number, number>();
  const { cell: from, d, first } = start, level = p.grid.level;
  const fits = (n: { cell: number; h: number; d: Dir | -1 }) => {
    const o = ends.get(n.cell);
    return !!o && (o.on === undefined || n.d !== back(o.on)) && (o.h === undefined || Math.abs(n.h - o.h) <= (o.off ?? 0));
  };
  if (!goals.length) return undefined;
  const root: Node = { cell: from, h: start.h, d: d ?? -1, g: 0 };
  // (before an attraction already, and the right way: there is only to go in)
  if (ends.has(from)) { if (ends.get(from)!.on === undefined) return undefined; if (fits(root)) return { cells: [from], hs: [start.h], taken: [] }; }
  const far = (c: number) => Math.min(...goals.map((o) => farOf(p.grid, c, o.cell))) * (vias && freeSections(p).some((s) => s.both) ? LAID : 1);
  const bridges = new Map<number, { d: Dir; cells: number[]; out: Dir; h: number; to: number }[]>();
  if (vias) for (const s of freeSections(p)) {
    if (!s.both) continue;
    for (const path of [s.path, [...s.path].reverse()]) {
      const cells = path.map((q) => q.cell), n = cells.length, one = { d: dirOf(p.grid, cells[0], cells[1]), cells, out: dirOf(p.grid, cells[n - 2], cells[n - 1]), h: path[0].h, to: path[n - 1].h }, before = stepOf(p.grid, cells[0], back(one.d));
      bridges.set(before, [...bridges.get(before) ?? [], one]);
    }
  }
  const keyOf = (n: Node) => (n.cell * 5 + n.d + 1) * 512 + n.h;
  const push = (n: Node) => {
    const key = keyOf(n);
    if (!Number.isFinite(n.g) || (best.get(key) ?? Infinity) <= n.g) return;
    best.set(key, n.g), (queue[Math.round((n.g + far(n.cell)) * 2)] ??= []).push(n);
  };
  push(root);
  for (let f = 0, seen = 0; f < queue.length; f++) {
    for (let n = queue[f]?.pop(); n; n = queue[f].pop()) {
      if (best.get(keyOf(n))! < n.g) continue;
      if (++seen > LOOKS) return undefined;
      if (n !== root && fits(n)) return tidy(p, price, rungs, n, start, ends.get(n.cell)!.on);
      for (const e of DIRS) {
        if (n.d >= 0 && e === back(n.d as Dir)) continue;
        const c = stepOf(p.grid, n.cell, e);
        if (c < 0) continue;
        const cost = n.g + (ends.has(c) && openCell(p, c) ? 1 : price(n.cell, c)) + (n.d >= 0 && n.d !== e ? CORNER : 0);
        if (!Number.isFinite(cost)) continue;
        for (const h of n === root && first ? first.filter((q) => q.cell === c).map((q) => q.h) : rungs(n.cell, n.h, c)) {
          // (not over or into itself)
          let own = false;
          for (let o: Node | undefined = n; o && !own; o = o.up) own = (o.cell === c || !!o.via?.includes(c)) && Math.abs(o.h - h) < CLEAR;
          if (!own) push({ cell: c, h, d: e, g: cost + (h > level[c] ? ALOFT : 0), up: n });
        }
      }
      for (const b of bridges.get(n.cell) ?? []) if ((n.d < 0 || b.d !== back(n.d as Dir)) && Math.abs(b.h - n.h) <= 1) push({ cell: b.cells.at(-1)!, h: b.to, d: b.out, g: n.g + b.cells.length * LAID, up: n, via: b.cells });
    }
  }
}
type XY = [x: number, y: number];
/** The corners put where a hand would draw them, between the sections gone through. */
function tidy(p: Plant, price: (a: number, b: number) => number, rungs: (from: number, h: number, to: number) => number[], end: Node, start: Start, on: Dir | undefined): Trace {
  const nodes: Node[] = [], { w } = p.grid;
  for (let n: Node | undefined = end; n; n = n.up) nodes.unshift(n);
  const out: Trace = { cells: [], hs: [], taken: [] };
  let leg: Node[] = [], into = start.d;
  const close = (leaves: Dir | undefined) => {
    const a = leg[0], z = leg.at(-1)!;
    /** The heights it can be laid at along these tiles, from the same one to the same; none: it cannot. */
    const laid = (cells: readonly number[]): number[] | undefined => {
      // (by place, each height one can be at, and the one it comes from)
      const ups: Map<number, number>[] = [new Map([[a.h, a.h]])];
      if (new Set(cells).size < cells.length) return undefined;
      for (let i = 1; i < cells.length; i++) {
        const next = new Map<number, number>();
        for (const h of ups[i - 1].keys()) for (const to of a === nodes[0] && i === 1 && start.first ? start.first.filter((q) => q.cell === cells[1]).map((q) => q.h) : rungs(cells[i - 1], h, cells[i])) if (!next.has(to)) next.set(to, h);
        ups.push(next);
      }
      if (!ups.at(-1)!.has(z.h)) return undefined;
      const hs = [z.h];
      for (let i = cells.length - 1; i > 0; i--) hs.unshift(ups[i].get(hs[0])!);
      return hs;
    };
    const cells = centred(w, leg.map((n) => n.cell), price, (c) => !!laid(c), into, leaves);
    out.cells.push(...cells), out.hs.push(...laid(cells) ?? leg.map((n) => n.h)), leg = [];
  };
  for (const n of nodes) {
    if (!n.via) { leg.push(n); continue; }
    close(dirOf(p.grid, leg.at(-1)!.cell, n.via[0]));
    out.taken.push([out.cells.length, out.cells.length + n.via.length - 1]);
    // (what follows begins on its last tile)
    out.cells.push(...n.via.slice(0, -1)), out.hs.push(...n.via.slice(0, -1).map((c) => freeSections(p).flatMap((s) => s.path).find((q) => q.cell === c)!.h)), leg = [n], into = n.d as Dir;
  }
  close(on);
  return out;
}
/** All the tiles of a line with these corners. */
function along(w: number, corners: readonly XY[]): number[] {
  const out = [corners[0][1] * w + corners[0][0]];
  for (let i = 1; i < corners.length; i++) {
    let [x, y] = corners[i - 1];
    const [u, v] = corners[i];
    while (x !== u || y !== v) x += Math.sign(u - x), y += Math.sign(v - y), out.push(y * w + x);
  }
  return out;
}
/** The same way, or one as short, with each shift to the side half way between the two straights it joins; a single corner becomes such a shift. */
function centred(w: number, cells: number[], price: (a: number, b: number) => number, laid: (cells: readonly number[]) => boolean, into: Dir | undefined, leaves: Dir | undefined): number[] {
  const cost = (c: readonly number[]) => c.reduce((n, cell, i) => i ? n + price(c[i - 1], cell) : n, 0), at = (c: number): XY => [c % w, Math.floor(c / w)];
  const way = (a: XY, b: XY) => b[0] > a[0] ? 0 : b[1] > a[1] ? 1 : b[0] < a[0] ? 2 : 3;
  let line = cells.filter((c, i) => !i || i === cells.length - 1 || c - cells[i - 1] !== cells[i + 1] - c).map(at);
  const fits = (to: XY[]) => {
    const clean = to.filter((c, i) => !i || c[0] !== to[i - 1][0] || c[1] !== to[i - 1][1]), n = clean.length;
    if (n < 2 || (into !== undefined && way(clean[0], clean[1]) === back(into)) || (leaves !== undefined && way(clean[n - 2], clean[n - 1]) === back(leaves))) return false;
    const as = along(w, clean);
    if (cost(as) > cost(along(w, line)) || !laid(as)) return false;
    line = clean;
    return true;
  };
  /** The places between two, the middle first. */
  const between = (a: number, b: number) => { const lo = Math.min(a, b) + 1, hi = Math.max(a, b) - 1, mid = Math.round((a + b) / 2); return Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i).sort((i, j) => Math.abs(i - mid) - Math.abs(j - mid)); };
  if (line.length === 3) {
    const [a, , b] = line, wide = Math.abs(a[0] - b[0]), tall = Math.abs(a[1] - b[1]);
    const ways: XY[][][] = [between(a[0], b[0]).map((x) => [a, [x, a[1]], [x, b[1]], b] as XY[]), between(a[1], b[1]).map((y) => [a, [a[0], y], [b[0], y], b] as XY[])];
    // (along its long side first, unless it already goes the other way)
    if (into === undefined ? tall > wide : into % 2 === 1) ways.reverse();
    ways.flat().some(fits);
  }
  for (let turn = 0; turn < 3; turn++) {
    for (let i = 1; i < line.length - 2; i++) {
      const [a, b, c, e] = line.slice(i - 1, i + 3), k = b[0] === c[0] ? 0 : 1;
      // (both straights go the same way: not a detour round something)
      if (Math.sign(b[k] - a[k]) !== Math.sign(e[k] - c[k])) continue;
      between(a[k], e[k]).some((v) => v === b[k] || fits([...line.slice(0, i), k ? [b[0], v] : [v, b[1]], k ? [c[0], v] : [v, c[1]], ...line.slice(i + 2)]));
    }
  }
  return along(w, line);
}
