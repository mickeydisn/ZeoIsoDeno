/** The shortest way of plain belt from the end of a track to a tile (A*), for « La Fonderie ». Pure. */
import { DIRS, dirOf, farOf, groundOf, openCell, stepOf, takenBy, turned, why } from "./ground.ts";
import { dirAt, isStation, itemOf, nextPiece, settle, stationBeside, uses } from "./track.ts";
import { CLEAR, type Dir, isLoose, type Piece, type Plant, spanOf, type Track, type Turn } from "./types.ts";

/** Pieces of one route, at most. */
const MOST = 100;
interface Node { cell: number; h: number; d: Dir; g: number; up?: Node }

/** The way to lay from the end to `cell` (a way in, a side of a station, a station itself, or free ground), or why there is none. */
export function route(p: Plant, t: Track, cell: number): Piece[] | string {
  if (t.to) return "Cette voie est finie";
  const item = itemOf(p, t), end = t.path.at(-1)!;
  // (the tiles aimed at, and the height asked on each)
  const goals = new Map<number, number | undefined>();
  for (const s of p.tracks) {
    s.path.forEach((q, k) => {
      if (s === t || q.cell !== cell || !uses(q.make, item)) return;
      const d = dirAt(p, s, k);
      for (const side of [turned(d, 1), turned(d, -1)]) goals.set(stepOf(p.grid, cell, side), q.h);
    });
  }
  if (!goals.size) {
    if (!openCell(p, cell)) return "Un bâtiment ou le vide : impossible par là";
    let h: number | undefined;
    if (p.portAt.has(cell)) h = groundOf(p, cell);
    else {
      for (const s of p.tracks) {
        s.path.forEach((q, k) => {
          if (s === t || !uses(q.make, item)) return;
          const d = dirAt(p, s, k);
          if (DIRS.some((x) => (x === turned(d, 1) || x === turned(d, -1)) && stepOf(p.grid, q.cell, x) === cell)) h ??= q.h;
        });
      }
      if (h === undefined && !p.grid.solid[cell] && !why(p, item, cell, groundOf(p, cell), t.id)) h = groundOf(p, cell);
    }
    goals.set(cell, h);
  }
  if (goals.has(end.cell)) return "Tu y es déjà";
  const taken = takenBy(p);
  // (an aim one cannot stand on: no use looking)
  let barred = "";
  for (const [c, h] of goals) {
    if (h === undefined) continue;
    const no = why(p, item, c, h, t.id, taken);
    if (!no) { barred = ""; break; }
    barred = no;
  }
  if (barred) return barred;
  // (where an end would fasten: a way must not stop there by chance)
  const sides = new Set<string>();
  if (item.startsWith("@")) {
    for (const s of p.tracks) {
      s.path.forEach((q, k) => {
        if (s === t || !k || !uses(q.make, item)) return;
        const d = dirAt(p, s, k);
        for (const side of [turned(d, 1), turned(d, -1)]) {
          const c = stepOf(p.grid, q.cell, side);
          if (stationBeside(p, t, c, q.h)) sides.add(`${c} ${q.h}`);
        }
      });
    }
  }
  const fastens = (c: number, h: number) => (p.portAt.has(c) && h < groundOf(p, c) + CLEAR) || (sides.size > 0 && sides.has(`${c} ${h}`));
  const far = (c: number) => { let best = Infinity; for (const g of goals.keys()) best = Math.min(best, farOf(p.grid, c, g)); return best; };
  const seen = new Map<number, number>(), queue: Node[][] = [];
  let reason = "";
  const push = (n: Node) => {
    const f = n.g + far(n.cell), key = (n.cell * 4 + n.d) * 512 + n.h;
    if (f > MOST || (seen.get(key) ?? Infinity) <= n.g) return;
    seen.set(key, n.g), (queue[f] ??= []).push(n);
  };
  const arrives = (n: Node) => goals.has(n.cell) && (goals.get(n.cell) === undefined || goals.get(n.cell) === n.h);
  // (the first step obeys what the last piece asks: straight after a station, two down after a slide)
  for (const turn of [1, -1, 0] as Turn[]) {
    for (const rise of [1, -1, 0] as const) {
      const q = nextPiece(p, t, turn, rise, "belt");
      if (typeof q === "string") { reason ||= q; continue; }
      // (not into a section of the ground: it is taken whole, or not)
      if (q.fixed !== undefined) continue;
      const n: Node = { cell: q.cell, h: q.h, d: dirOf(p.grid, end.cell, q.cell), g: 1 };
      if (arrives(n) || !fastens(n.cell, n.h)) push(n);
    }
  }
  for (let f = 0; f <= MOST; f++) {
    const bucket = queue[f];
    while (bucket?.length) {
      const n = bucket.pop()!;
      if (arrives(n)) {
        const pieces: Piece[] = [];
        for (let o: Node | undefined = n; o; o = o.up) pieces.push({ cell: o.cell, h: o.h, make: "belt" });
        return pieces.reverse();
      }
      const ground = groundOf(p, n.cell), lies = n.h === ground;
      for (const turn of [1, -1, 0] as Turn[]) {
        const d = turned(n.d, turn), c = stepOf(p.grid, n.cell, d);
        if (!openCell(p, c)) continue;
        const g = p.grid.level[c];
        // (pushed worst first: the last is tried first, and it comes down as soon as it can)
        for (const rise of n.h > ground ? [1, 0, -1] : [-1, 1, 0]) {
          const h = !rise && lies && Math.abs(g - n.h) <= 1 ? g : n.h + rise;
          if (why(p, item, c, h, t.id, taken)) continue;
          const next: Node = { cell: c, h, d, g: n.g + 1, up: n };
          if (!arrives(next) && fastens(c, h)) continue;
          // (not over or into itself)
          let own = false;
          for (let o: Node | undefined = n; o && !own; o = o.up) own = o.cell === c && Math.abs(o.h - h) < CLEAR;
          if (!own) push(next);
        }
      }
    }
  }
  const last = t.path.length > 1 || isLoose(t) ? end.make : "belt";
  return isStation(last) && reason ? reason : "Pas de chemin jusque-là (100 cases au plus)";
}
/** Lays such a route; "" = laid. */
export function lay(p: Plant, t: Track, pieces: Piece[]): string {
  for (const q of pieces) {
    if (t.to) break;
    const no = why(p, itemOf(p, t), q.cell, q.h, t.id);
    if (no) return no;
    if (farOf(p.grid, t.path.at(-1)!.cell, q.cell) !== spanOf(t.path.at(-1)!.make)) return "Ce chemin ne part plus du bout de la voie";
    t.path.push({ cell: q.cell, h: q.h, make: q.make }), t.riders = [];
    settle(p, t);
  }
  return "";
}
