/**
 * The grids of the buildings, found by walking the paths: which steam generators reach which users, and which poles
 * touch. The walk reads the path tiles it looks at; an answer is kept while none of them has changed (and the same
 * buildings are there), so a path laid far away costs nothing here. Pure.
 */
import { isBelt } from "../roads/roads.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import type { BuildDef, GameState, PathTile, Placed, Point } from "../types.ts";
import { dist } from "../common.ts";

/** Path steps a steam grid reaches from its generator when the rules give no `radius`. */
export const STEAM_RADIUS = 12;

export type Grid = "steam" | "electric";
export interface Member {
  /** What the steam reaches it by: itself, or the growing building it is a piece of. */
  at: Placed;
  p: Placed;
  def: BuildDef;
}
export interface Group {
  grid: Grid;
  members: Member[];
  /** The poles of an electric network: a point and its radius. */
  poles: { at: Point; radius: number }[];
}

type Reads = Map<string, PathTile | undefined>;
interface Kept {
  sig: string;
  /** The cells of each member and of what it is a piece of: kept while they are the same objects. */
  refs: Point[][];
  reads: Reads;
  groups: Group[];
}
const KEPT: Kept[] = [];
const AROUND: readonly Point[] = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: dx, y: dy }))).filter((d) => d.x || d.y);
const AROUNDS = new WeakMap<Point[], Point[]>();

/** The tiles next to a building (sides and corners). */
function around(p: Placed): Point[] {
  let out = AROUNDS.get(p.cells);
  if (!out) {
    out = [];
    for (const c of p.cells) for (const d of AROUND) out.push({ x: c.x + d.x, y: c.y + d.y });
    AROUNDS.set(p.cells, out);
  }
  return out;
}

/** A tile as one number: a text key is slow to make for each step of the walk. */
const place = (x: number, y: number) => (x + 0x8000) * 0x10000 + y + 0x8000;

function union(parent: number[], a: number, b: number) {
  parent[find(parent, a)] = find(parent, b);
}
function find(parent: number[], a: number): number {
  while (parent[a] !== a) a = parent[a] = parent[parent[a]];
  return a;
}

/** Is a path tile laid here that the steam and the people walk (a belt is not)? Notes what was read. */
function walkable(s: GameState, reads: Reads, x: number, y: number): boolean {
  const k = tileKey(x, y), v = s.paths[k];
  reads.set(k, v);
  return !!v && !isBelt(v);
}

function buildGroups(s: GameState, members: Member[], reads: Reads): Group[] {
  const parent = members.map((_, i) => i);
  // steam: from each generator, along the paths
  const touching = new Map<number, number[]>();
  members.forEach((m, i) => {
    if (m.def.power?.grid !== "steam") return;
    for (const d of around(m.at)) {
      if (!walkable(s, reads, d.x, d.y)) continue;
      const at = place(d.x, d.y);
      if (touching.has(at)) touching.get(at)!.push(i);
      else touching.set(at, [i]);
    }
  });
  // the steam goes about inside one growing building
  const inside = new Map<number, number>();
  members.forEach((m, i) => {
    if (m.def.power?.grid !== "steam" || !m.p.part) return;
    const first = inside.get(m.at.id);
    if (first === undefined) inside.set(m.at.id, i);
    else union(parent, i, first);
  });
  members.forEach((m, i) => {
    const pw = m.def.power;
    if (pw?.grid !== "steam" || !pw.gives) return;
    let front = around(m.at).filter((d) => walkable(s, reads, d.x, d.y));
    const seen = new Set(front.map((d) => place(d.x, d.y)));
    for (let step = 1; front.length && step <= (pw.radius ?? STEAM_RADIUS); step++) {
      const next: Point[] = [];
      for (const k of front) {
        for (const j of touching.get(place(k.x, k.y)) ?? []) union(parent, i, j);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const x = k.x + dx, y = k.y + dy, at = place(x, y);
            if (!seen.has(at) && walkable(s, reads, x, y)) {
              seen.add(at);
              next.push({ x, y });
            }
          }
        }
      }
      front = next;
    }
  });
  // electric: the poles that touch, then the buildings in reach of a pole
  const poles = members.map((m, i) => ({ i, at: centerOf(m.p), radius: m.def.pole?.radius ?? 0 })).filter((x) => x.radius > 0);
  poles.forEach((a, n) => {
    for (const b of poles.slice(n + 1)) if (dist(a.at, b.at) <= a.radius + b.radius) union(parent, a.i, b.i);
  });
  members.forEach((m, i) => {
    if (m.def.power?.grid !== "electric") return;
    // a piece of a quarter is reached by any of the tiles of its quarter, a building by its centre
    const spots = m.p.part ? m.at.cells : [centerOf(m.p)];
    for (const pole of poles) if (spots.some((at) => dist(at, pole.at) <= pole.radius)) union(parent, i, pole.i);
  });
  const groups = new Map<number, Group>();
  members.forEach((m, i) => {
    const root = find(parent, i);
    let g = groups.get(root);
    if (!g) groups.set(root, g = { grid: m.def.power?.grid ?? "electric", members: [], poles: [] });
    g.members.push(m);
    if (m.def.pole) g.poles.push({ at: centerOf(m.p), radius: m.def.pole.radius });
  });
  return [...groups.values()];
}

const sameRefs = (k: Kept, members: Member[]) => k.refs.length === members.length * 2 &&
  members.every((m, i) => k.refs[2 * i] === m.p.cells && k.refs[2 * i + 1] === m.at.cells);
const readsSame = (s: GameState, reads: Reads) => {
  for (const [k, v] of reads) if (s.paths[k] !== v) return false;
  return true;
};

/** The grids of these members (their signature `sig` says who they are), from the kept answer when it still holds. */
export function gridsOf(s: GameState, members: Member[], sig: string): Group[] {
  const at = KEPT.findIndex((k) => k.sig === sig && sameRefs(k, members) && readsSame(s, k.reads));
  if (at >= 0) return KEPT[at].groups;
  const reads: Reads = new Map(), groups = buildGroups(s, members, reads);
  const refs = members.flatMap((m) => [m.p.cells, m.at.cells]);
  KEPT.splice(0, KEPT.length, { sig, refs, reads, groups }, ...KEPT.filter((k) => k.sig !== sig).slice(0, 3));
  return groups;
}
