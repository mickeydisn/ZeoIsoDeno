/**
 * The short way shown on the ground, for the player to lay the track along: as the arrow of a diagram, straight, with few
 * corners, and a shift to the side made half way between its two ends. Only shown: nothing is laid. Pure.
 */
import { back, DIRS, dirOf, farOf, freeSections, openCell, stepOf, takenBy } from "./ground.ts";
import { CLEAR, type Dir, type Plant } from "./types.ts";

/** What a tile costs beside its own length: over a tree, over a track, a step of the ground too high; a corner. */
const TREE = 8, CROSS = 4, CLIFF = 3, CORNER = 2;
/** Of a viaduct, a tile costs so much: it is there already. */
const LAID = 0.5;
/** Where it may end: a tile, and the way it must go on from there, if any. */
export interface Goal { cell: number; on?: Dir }
/** `taken`: where a section of the ground is gone through, from which place of `cells` to which. */
export interface Trace { cells: number[]; taken: [number, number][] }
/** As it is drawn: on the ground, or on the section gone through. */
export type Way = { cell: number; h: number }[];
export function wayOf(p: Plant, { cells, taken }: Trace): Way {
  const on = (i: number, cell: number) => taken.some(([a, b]) => i >= a && i <= b) ? freeSections(p).flatMap((s) => s.path).find((q) => q.cell === cell)?.h : undefined;
  return cells.map((cell, i) => ({ cell, h: on(i, cell) ?? p.grid.level[cell] }));
}
interface Node { cell: number; d: Dir | -1; g: number; up?: Node; via?: number[] }

/** What one more tile costs; Infinity: it cannot be. */
function pricesOf(p: Plant): (from: number, to: number) => number {
  // (under what stands high enough, the way is free)
  const taken = takenBy(p), held = (c: number) => !!taken.get(c)?.some((h) => Math.abs(h - p.grid.level[c]) < CLEAR);
  return (from, to) => {
    if (!openCell(p, to)) return Infinity;
    const step = Math.abs(p.grid.level[to] - p.grid.level[from]);
    return 1 + (p.grid.solid[to] || p.portAt.has(to) ? TREE : 0) + (held(to) ? CROSS : 0) + Math.max(0, step - 1) * CLIFF;
  };
}
/** From a tile, going the way `d`, to the nearest of these. `vias`: the sections that may be taken from both ends are. */
export function trace(p: Plant, from: number, d: Dir | undefined, goals: readonly Goal[], vias = true): Trace | undefined {
  const price = pricesOf(p), ends = new Map(goals.map((o) => [o.cell, o])), queue: Node[][] = [], best = new Map<number, number>();
  if (!goals.length || ends.has(from)) return undefined;
  const far = (c: number) => Math.min(...goals.map((o) => farOf(p.grid, c, o.cell))) * (vias ? LAID : 1);
  const bridges = new Map<number, { d: Dir; cells: number[]; out: Dir }[]>();
  if (vias) for (const s of freeSections(p)) {
    if (!s.both) continue;
    const go = s.path.map((q) => q.cell);
    for (const cells of [go, [...go].reverse()]) {
      const n = cells.length, one = { d: dirOf(p.grid, cells[0], cells[1]), cells, out: dirOf(p.grid, cells[n - 2], cells[n - 1]) }, before = stepOf(p.grid, cells[0], back(one.d));
      bridges.set(before, [...bridges.get(before) ?? [], one]);
    }
  }
  const push = (n: Node) => {
    const key = n.cell * 5 + n.d + 1;
    if (!Number.isFinite(n.g) || (best.get(key) ?? Infinity) <= n.g) return;
    best.set(key, n.g), (queue[Math.round((n.g + far(n.cell)) * 2)] ??= []).push(n);
  };
  push({ cell: from, d: d ?? -1, g: 0 });
  for (let f = 0; f < queue.length; f++) {
    for (let n = queue[f]?.pop(); n; n = queue[f].pop()) {
      const key = n.cell * 5 + n.d + 1, goal = ends.get(n.cell);
      if (best.get(key)! < n.g) continue;
      if (goal && (goal.on === undefined || n.d !== back(goal.on))) return tidy(p, price, n, d, goal.on);
      for (const e of DIRS) {
        if (n.d >= 0 && e === back(n.d as Dir)) continue;
        const c = stepOf(p.grid, n.cell, e);
        if (c >= 0) push({ cell: c, d: e, g: n.g + (ends.has(c) && openCell(p, c) ? 1 : price(n.cell, c)) + (n.d >= 0 && n.d !== e ? CORNER : 0), up: n });
      }
      for (const b of bridges.get(n.cell) ?? []) if (n.d < 0 || b.d !== back(n.d as Dir)) push({ cell: b.cells.at(-1)!, d: b.out, g: n.g + b.cells.length * LAID, up: n, via: b.cells });
    }
  }
}
type XY = [x: number, y: number];
/** The corners put where a hand would draw them, between the sections gone through. */
function tidy(p: Plant, price: (a: number, b: number) => number, end: Node, d: Dir | undefined, on: Dir | undefined): Trace {
  const nodes: Node[] = [], { w } = p.grid;
  for (let n: Node | undefined = end; n; n = n.up) nodes.unshift(n);
  const out: Trace = { cells: [], taken: [] };
  let leg: number[] = [], into = d;
  const close = (leaves: Dir | undefined) => { out.cells.push(...centred(w, leg, price, into, leaves)), leg = []; };
  for (const n of nodes) {
    if (!n.via) { leg.push(n.cell); continue; }
    close(dirOf(p.grid, leg.at(-1)!, n.via[0]));
    out.taken.push([out.cells.length, out.cells.length + n.via.length - 1]);
    // (what follows begins on its last tile)
    out.cells.push(...n.via.slice(0, -1)), leg = [n.via.at(-1)!], into = n.d as Dir;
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
function centred(w: number, cells: number[], price: (a: number, b: number) => number, into: Dir | undefined, leaves: Dir | undefined): number[] {
  const cost = (c: readonly number[]) => c.reduce((n, cell, i) => i ? n + price(c[i - 1], cell) : n, 0), at = (c: number): XY => [c % w, Math.floor(c / w)];
  const way = (a: XY, b: XY) => b[0] > a[0] ? 0 : b[1] > a[1] ? 1 : b[0] < a[0] ? 2 : 3;
  let line = cells.filter((c, i) => !i || i === cells.length - 1 || c - cells[i - 1] !== cells[i + 1] - c).map(at);
  const fits = (to: XY[]) => {
    const clean = to.filter((c, i) => !i || c[0] !== to[i - 1][0] || c[1] !== to[i - 1][1]), n = clean.length;
    if (n < 2 || (into !== undefined && way(clean[0], clean[1]) === back(into)) || (leaves !== undefined && way(clean[n - 2], clean[n - 1]) === back(leaves))) return false;
    if (cost(along(w, clean)) > cost(along(w, line))) return false;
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
