/**
 * Room to run and to aim: once a quarter is grown, its narrow gaps are drawn apart. A line that goes from one side to the
 * other between the buildings, never through one, is doubled: all that is past it moves by one tile. The lines are found in the last step and are
 * the same for all of them, so that nothing moves as the quarter grows. Pure.
 */
import type { GrowAnswer, GrowCell } from "@iso-engine/game/growing/types.ts";
import { around, groundShape } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { key } from "@iso-engine/game/roads/tileKeys.ts";

type Made = Extract<GrowAnswer, { ok: true }>;
/** Tiles there must be between two buildings, lines at most in each of the two directions, and tiles of narrow gap a line must widen. */
export interface Room { room: number; most: number }
const USUAL: Room = { room: 4, most: 7 }, WORTH = 3;
/** Tiles a line goes aside from one row to the next, and what each costs. */
const ASIDE = 4, BEND = 0.7;
const WAY = /^Ground\d/, SOFT = /^(Ground\d|Grass|Plants|Grove)/;

interface Tile { cell: GrowCell; up: number; closed: boolean; name: string; from: string }
/** All that a step has on each tile, the last one is seen. */
type Step = Map<string, Tile[]>;
/** The tile doubled in each row, from the row `first`; `turned`: in each column. */
interface Line { first: number; at: number[]; turned: boolean }

export const widen = (steps: Made[], isThing: (name: string) => boolean): Made[] => drawnApart(steps, isThing).map((s) => s.made);

/** The same, with the tile each one was before ("x,y" to "x,y"). */
export function drawnApart(steps: Made[], isThing: (name: string) => boolean, { room, most }: Room = USUAL): { made: Made; from: Map<string, string> }[] {
  let all = steps.map((m): Step => {
    const out: Step = new Map(), n = m.grown.length;
    [...m.grown, ...m.closed].forEach((cell, i) => {
      const k = key(cell[0], cell[1]);
      out.set(k, [...out.get(k) ?? [], { cell, up: m.relief?.[i] ?? 0, closed: i >= n, name: m.names[cell[2]], from: k }]);
    });
    return out;
  });
  const done = [0, 0];
  for (let k = 0; k < most * 2; k++) {
    const turned = k % 2 === 1, line = done[+turned] < 0 ? null : narrowest(all.at(-1)!, turned, room);
    if (!line) { done[+turned] = -1; continue; }
    all = all.map((s) => apart(s, line));
  }
  return steps.map((m, i) => ({ made: paved(m, all[i], isThing), from: new Map([...all[i]].map(([k, tiles]) => [k, tiles.at(-1)!.from])) }));
}

/** The line through the most narrow gaps; null: there is room everywhere. */
function narrowest(step: Step, turned: boolean, room: number): Line | null {
  const firm = (u: number, v: number) => { const t = step.get(turned ? key(v, u) : key(u, v)); return !!t && !SOFT.test(t.at(-1)!.name); };
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const k of step.keys()) {
    const [x, y] = k.split(",").map(Number), [u, v] = turned ? [y, x] : [x, y];
    u0 = Math.min(u0, u), u1 = Math.max(u1, u), v0 = Math.min(v0, v), v1 = Math.max(v1, v);
  }
  const w = u1 - u0 + 1, h = v1 - v0 + 1, solid = Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => firm(u0 + c, v0 + r)));
  // what a gap wants, tile by tile: the narrower the more
  const want = solid.map((row) => {
    const out = new Array<number>(w).fill(0);
    for (let c = 0, from = -1; c < w; c++) if (row[c]) {
      if (from >= 0 && c - from - 1 < room) for (let i = from + 1; i < c; i++) out[i] = room - (c - from - 1);
      from = c;
    }
    return out;
  });
  let cost = solid[0].map((s, c) => s ? Infinity : -want[0][c]);
  const back: number[][] = [];
  for (let r = 1; r < h; r++) {
    const next = new Array<number>(w).fill(Infinity), from = new Array<number>(w).fill(-1);
    for (let c = 0; c < w; c++) if (!solid[r][c]) for (const way of [-1, 1]) for (let d = way < 0 ? 0 : 1; d <= ASIDE; d++) {
      const p = c + way * d;
      if (p < 0 || p >= w) break;
      // what stands on both rows would be torn between the two
      let torn = false;
      for (let q = Math.min(p, c) + 1; q <= Math.max(p, c); q++) torn ||= solid[r - 1][q] && solid[r][q];
      if (torn) break;
      if (cost[p] + d * BEND < next[c]) next[c] = cost[p] + d * BEND, from[c] = p;
    }
    for (let c = 0; c < w; c++) next[c] -= want[r][c];
    cost = next, back.push(from);
  }
  let c = cost.reduce((best, v, i) => v < cost[best] - 1e-9 ? i : best, 0);
  if (!Number.isFinite(cost[c])) return null;
  const at = [c];
  for (let r = h - 2; r >= 0; r--) at.unshift(c = back[r][c]);
  if (at.filter((c, r) => want[r][c] > 0).length < WORTH) return null;
  return { first: v0, at: at.map((c) => c + u0), turned };
}

/** All past the line one tile farther, and the line twice. */
function apart(step: Step, { first, at, turned }: Line): Step {
  const out: Step = new Map(), put = (u: number, v: number, tiles: Tile[]) => {
    const [x, y] = turned ? [v, u] : [u, v];
    out.set(key(x, y), tiles.map((t) => ({ ...t, cell: [x, y, t.cell[2], t.cell[3], t.cell[4]] })));
  };
  for (const [k, tiles] of step) {
    const [x, y] = k.split(",").map(Number), [u, v] = turned ? [y, x] : [x, y], cut = at[Math.max(0, Math.min(at.length - 1, v - first))];
    put(u > cut ? u + 1 : u, v, tiles);
    // (a tree or a plant is not there twice)
    if (u === cut) { const last = tiles.at(-1)!; put(u + 1, v, [{ ...last, closed: true, name: WAY.test(last.name) ? last.name : "Grass" }]); }
  }
  return out;
}

/** Back to what the engine gives, the edges of the ways drawn anew. */
function paved(made: Made, step: Step, isThing: (name: string) => boolean): Made {
  const names = [...made.names], id = new Map(names.map((n, i) => [n, i])), idOf = (n: string) => id.get(n) ?? (id.set(n, names.push(n) - 1), names.length - 1);
  const inside = (k: string) => { const t = step.get(k)?.at(-1); return !!t && (WAY.test(t.name) || !SOFT.test(t.name)) && !isThing(t.name); };
  const grown: GrowCell[] = [], closed: GrowCell[] = [], ups: number[] = [], more: number[] = [];
  for (const [k, tiles] of step) for (const t of tiles) {
    const [x, y, , turn, look] = t.cell, way = t.name.match(/^(Ground\d)[A-Z][a-z]+([A-C])$/);
    let cell: GrowCell = [x, y, idOf(t.name), turn, look];
    if (way) {
      const by = around(k), s = groundShape([0, 1, 2, 3].filter((d) => inside(by[d])));
      cell = [x, y, idOf(`${way[1]}${s.shape}${way[2]}`), s.turn, look];
    }
    if (t.closed) closed.push(cell), more.push(t.up);
    else grown.push(cell), ups.push(t.up);
  }
  return { ...made, names, grown, closed, relief: [...ups, ...more] };
}
