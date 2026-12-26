/**
 * All ages at once: one square a node, the groups framed under a header; the ages in one row or two, whatever makes the
 * squares biggest in this view. Pure.
 */
import { ageOf } from "@iso-engine/game/research.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { researchGroups } from "./groups.ts";
import type { Box } from "./treeLayout.ts";

/** A square, its gap, a group's header and padding. */
const SQ = 46, QG = 5, FH = 30, FP = 5, HEAD = 30, GAP = 10;

export interface Overview {
  nodes: Record<string, Box>;
  frames: (Box & { id: string })[];
  bands: { age: number; x: number; y: number; w: number; h: number }[];
  w: number;
  h: number;
  /** The zoom that shows it all. */
  fit: number;
}

interface Tiles {
  age: number;
  nodes: Record<string, Box>;
  frames: (Box & { id: string })[];
  w: number;
  h: number;
}

/** The squares of one age, `k` across. */
function ageTiles(rules: Rules, age: number, k: number): Tiles {
  const out: Tiles = { age, nodes: {}, frames: [], w: k * (SQ + QG) - QG + 2 * FP, h: 0 };
  let x = 0, y = 0, row = 0;
  const shelf = () => {
    if (x) y += row + 6, x = 0, row = 0;
  };
  const groups = researchGroups(rules);
  for (const g of groups.filter((g) => g.age === age)) {
    const n = g.members.length, c = Math.max(2, Math.min(k, 5, Math.ceil(Math.sqrt(n * 1.4))));
    const w = c * (SQ + QG) - QG + 2 * FP, h = FH + Math.ceil(n / c) * (SQ + QG) + 2 * FP - (n ? 0 : QG);
    if (x + w > out.w + 1) shelf();
    out.frames.push({ id: g.id, x, y, w, h });
    out.nodes[g.id] = { x: x + FP, y: y + FP, w: w - 2 * FP, h: FH, head: true };
    g.members.forEach((m, i) => out.nodes[m.id] = { x: x + FP + (i % c) * (SQ + QG), y: y + FP + FH + QG + Math.floor(i / c) * (SQ + QG), w: SQ, h: SQ });
    x += w + 6;
    row = Math.max(row, h);
  }
  shelf();
  const grouped = new Set(groups.flatMap((g) => [g.id, ...g.members.map((m) => m.id)]));
  const loose = rules.unlocks.filter((u) => ageOf(rules, u) === age && !grouped.has(u.id));
  loose.forEach((u, i) => out.nodes[u.id] = { x: FP + (i % k) * (SQ + QG), y: y + Math.floor(i / k) * (SQ + QG), w: SQ, h: SQ });
  out.h = y + Math.ceil(loose.length / k) * (SQ + QG);
  return out;
}

export function overview(rules: Rules, port: { w: number; h: number }): Overview {
  const ages = [...new Set(rules.unlocks.map((u) => ageOf(rules, u)))].sort((a, b) => a - b);
  const cache = new Map<string, Tiles>();
  const tiles = (age: number, k: number) => {
    let t = cache.get(`${age}:${k}`);
    if (!t) cache.set(`${age}:${k}`, t = ageTiles(rules, age, k));
    return t;
  };
  const dim = (row: Tiles[]) => ({ w: row.reduce((n, t) => n + t.w + 14 + GAP, -GAP), h: Math.max(...row.map((t) => t.h)) + HEAD + 8 });
  type Dim = ReturnType<typeof dim>;
  let best = { score: 0, rows: [] as Tiles[][], dims: [] as Dim[], w: 0, h: 0 };
  const keep = (rows: Tiles[][], dims: Dim[]) => {
    const w = Math.max(...dims.map((d) => d.w)), h = dims.reduce((n, d) => n + d.h + GAP, -GAP);
    const score = Math.min(1.5, (port.w - 12) / w, (port.h - 12) / h);
    if (score > best.score + 1e-6) best = { score, rows, dims, w, h };
  };
  const sets: Tiles[][] = [];
  for (let height = 150; height <= 1200; height += 20) {
    sets.push(ages.map((age) => {
      let k = 2;
      while (k < 9 && tiles(age, k).h > height) k++;
      return tiles(age, k);
    }));
  }
  for (const row of sets) keep([row], [dim(row)]);
  // two rows of ages, each with its own height
  for (let cut = 2; cut < ages.length - 1; cut++) {
    const lows = sets.map((row) => row.slice(cut)), dims = lows.map(dim);
    for (const set of sets) {
      const top = set.slice(0, cut), d = dim(top);
      lows.forEach((low, i) => keep([top, low], [d, dims[i]]));
    }
  }
  // a view too small for any of them
  if (!best.rows.length) best = { score: 0.1, rows: [sets.at(-1)!], dims: [dim(sets.at(-1)!)], w: dim(sets.at(-1)!).w, h: dim(sets.at(-1)!).h };
  const out: Overview = { nodes: {}, frames: [], bands: [], w: best.w, h: 0, fit: best.score };
  // the rows share the height that is left
  const spare = Math.max(0, (port.h - 16) / best.score - best.h) / best.rows.length;
  let y = 0;
  best.rows.forEach((row, i) => {
    const extra = (best.w - best.dims[i].w) / row.length, h = best.dims[i].h + spare;
    let x = 0;
    for (const t of row) {
      const w = t.w + 14 + extra, ox = x + (w - t.w) / 2, oy = y + HEAD;
      for (const [id, q] of Object.entries(t.nodes)) out.nodes[id] = { ...q, x: q.x + ox, y: q.y + oy };
      for (const f of t.frames) out.frames.push({ ...f, x: f.x + ox, y: f.y + oy });
      out.bands.push({ age: t.age, x, y, w, h });
      x += w + GAP;
    }
    y += h + GAP;
  });
  out.h = y - GAP;
  return out;
}
