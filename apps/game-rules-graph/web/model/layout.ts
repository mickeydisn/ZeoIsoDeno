/**
 * Layered, left-to-right layout of the tech tree. Pure, no DOM.
 *
 *   layout(nodes, edges, "lanes") -> { pos, lanes, width, height }
 *
 * "lanes": one vertical band per age, in order; inside a band, a node's column is its depth
 *          among the links of that age (an item made from two others is to their right).
 * "depth": no bands, the column is the depth in the whole tree.
 * Cycles are broken (a link back to a node on the current path is ignored for the depth).
 * Inside a column the nodes are ordered by type, then a few barycentre sweeps pull each node
 * next to its neighbours, to cut crossings.
 */
import type { GraphEdge, GraphNode } from "./graph.ts";
import { NODE_TYPES } from "./links.ts";

export const NODE_W = 170, NODE_H = 34, COL_W = 230, ROW_H = 42, LANE_PAD = 40, HEAD_H = 56;

export type LayoutMode = "lanes" | "depth";

export interface Layout {
  pos: Map<string, { x: number; y: number }>;
  /** The age bands ("lanes" mode). */
  lanes: { age: number; x: number; w: number; y?: number; h?: number }[];
  width: number;
  height: number;
}

/** Longest-path depth of each node over `edges`, cycles ignored. */
export function depths(ids: string[], edges: { from: string; to: string }[]): Map<string, number> {
  const preds = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const e of edges) if (preds.has(e.to) && preds.has(e.from) && e.from !== e.to) preds.get(e.to)!.push(e.from);
  const depth = new Map<string, number>();
  const onPath = new Set<string>();
  const visit = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    onPath.add(id);
    let d = 0;
    for (const p of preds.get(id)!) if (!onPath.has(p)) d = Math.max(d, visit(p) + 1);
    onPath.delete(id);
    depth.set(id, d);
    return d;
  };
  // iterative guard against deep recursion is not needed: the tree is a few hundred nodes deep at most
  for (const id of ids) visit(id);
  return depth;
}

const typeRank = new Map<string, number>(NODE_TYPES.map((t, i) => [t, i]));

/**
 * `aspect` (width / height of the screen): the bands are wrapped to fit it, a long chain of one age
 * going on under itself, the ages on several rows.
 */
export function layout(nodes: GraphNode[], edges: GraphEdge[], mode: LayoutMode = "lanes", aspect?: number): Layout {
  const ids = nodes.map((n) => n.id);
  const node = new Map(nodes.map((n) => [n.id, n]));
  const flow = edges.filter((e) => e.kind !== "age" && node.has(e.from) && node.has(e.to));
  const ranked = mode === "lanes" ? flow.filter((e) => node.get(e.from)!.age === node.get(e.to)!.age) : flow;
  const depth = depths(ids.filter((id) => node.get(id)!.type !== "age"), ranked);

  // columns: key = lane index + depth
  const ages = [...new Set(nodes.map((n) => n.age))].sort((a, b) => a - b);
  const laneOf = (n: GraphNode) => (mode === "lanes" ? ages.indexOf(n.age) : 0);
  const cols = new Map<string, GraphNode[]>();
  const colKey = (lane: number, d: number) => `${lane}:${d}`;
  const maxDepth = new Map<number, number>();
  for (const n of nodes) {
    if (n.type === "age") continue;
    const lane = laneOf(n), d = depth.get(n.id) ?? 0;
    maxDepth.set(lane, Math.max(maxDepth.get(lane) ?? 0, d));
    const k = colKey(lane, d);
    (cols.get(k) ?? cols.set(k, []).get(k)!).push(n);
  }

  // x of each column
  const lanes: Layout["lanes"] = [];
  const colX = new Map<string, number>();
  let x = LANE_PAD;
  const laneCount = mode === "lanes" ? ages.length : 1;
  for (let lane = 0; lane < laneCount; lane++) {
    const n = (maxDepth.get(lane) ?? 0) + 1;
    for (let d = 0; d < n; d++) colX.set(colKey(lane, d), x + d * COL_W);
    const w = n * COL_W - (COL_W - NODE_W);
    if (mode === "lanes") lanes.push({ age: ages[lane], x: x - LANE_PAD / 2, w: w + LANE_PAD });
    x += w + LANE_PAD * 2;
  }

  // order inside the columns: type, label, then barycentre sweeps
  const columns = [...cols.entries()].sort((a, b) => colX.get(a[0])! - colX.get(b[0])!).map(([k, list]) => ({ k, list }));
  for (const c of columns) c.list.sort((a, b) => (typeRank.get(a.type)! - typeRank.get(b.type)!) || a.label.localeCompare(b.label));
  const index = new Map<string, number>();
  const reindex = () => columns.forEach((c) => c.list.forEach((n, i) => index.set(n.id, i)));
  reindex();
  const nbrs = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const e of flow) (nbrs.get(e.from)!.push(e.to), nbrs.get(e.to)!.push(e.from));
  for (let sweep = 0; sweep < 6; sweep++) {
    const list = sweep % 2 ? [...columns].reverse() : columns;
    for (const c of list) {
      const bary = new Map<string, number>();
      for (const n of c.list) {
        const ys = nbrs.get(n.id)!.map((m) => index.get(m)).filter((v): v is number => v !== undefined);
        bary.set(n.id, ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : index.get(n.id)!);
      }
      c.list.sort((a, b) => bary.get(a.id)! - bary.get(b.id)!);
      c.list.forEach((n, i) => index.set(n.id, i));
    }
  }

  if (aspect && mode === "lanes") return wrapped(nodes, columns, lanes, ages, aspect);

  const pos = new Map<string, { x: number; y: number }>();
  let height = 0;
  for (const c of columns) {
    c.list.forEach((n, i) => pos.set(n.id, { x: colX.get(c.k)!, y: HEAD_H + 20 + i * ROW_H }));
    height = Math.max(height, HEAD_H + 20 + c.list.length * ROW_H);
  }
  // age nodes: at the head of their band (or of the first column)
  for (const n of nodes) {
    if (n.type !== "age") continue;
    const lane = lanes.find((l) => l.age === n.age);
    pos.set(n.id, { x: lane ? lane.x + LANE_PAD / 2 : LANE_PAD + (n.age - 1) * (NODE_W + 20), y: 12 });
  }
  return { pos, lanes, width: x, height: height + 40 };
}

/** Most columns side by side in one wrapped band. */
const WRAP = 5;

function wrapped(nodes: GraphNode[], columns: { k: string; list: GraphNode[] }[], lanes: Layout["lanes"], ages: number[], aspect: number): Layout {
  const own = ages.map((_, lane) => columns.filter((c) => Number(c.k.split(":")[0]) === lane).sort((a, b) => Number(a.k.split(":")[1]) - Number(b.k.split(":")[1])));
  // each band alone: at most WRAP columns, a column deeper than `tall` going on beside, a line too long going on under
  const bandsAt = (tall: number) =>
    ages.map((age, lane) => {
      const cut = own[lane].flatMap((c) => Array.from({ length: Math.ceil(c.list.length / tall) }, (_, i) => c.list.slice(i * tall, (i + 1) * tall)));
      const at: { id: string; x: number; y: number }[] = [];
      let top = 0, used = 1;
      for (let i = 0; i < cut.length; i += WRAP) {
        const line = cut.slice(i, i + WRAP);
        used = Math.max(used, line.length);
        line.forEach((list, j) => list.forEach((n, r) => at.push({ id: n.id, x: j * COL_W, y: top + r * ROW_H })));
        top += Math.max(...line.map((l) => l.length)) * ROW_H + ROW_H / 2;
      }
      return { age, at, w: used * COL_W - (COL_W - NODE_W), h: Math.max(top, ROW_H) };
    });
  // the column height and the row width that draw the whole the largest on a screen of this shape
  let bands = bandsAt(8), rowWidth = 0, best = 0;
  for (let tall = 6; tall <= 30; tall++) {
    const tried = bandsAt(tall);
    for (let i = 0; i < tried.length; i++) {
      let limit = 0;
      for (let j = i; j < tried.length; j++) {
        limit += tried[j].w + LANE_PAD * 2;
        let x = 0, y = 0, high = 0, width = 0;
        for (const b of tried) {
          if (x && x + b.w + LANE_PAD > limit) (x = 0, y += high + LANE_PAD, high = 0);
          high = Math.max(high, b.h + HEAD_H);
          x += b.w + LANE_PAD * 2;
          width = Math.max(width, x);
        }
        const scale = Math.min(aspect / width, 1 / (y + high));
        if (scale > best) (best = scale, bands = tried, rowWidth = limit);
      }
    }
  }
  const pos: Layout["pos"] = new Map();
  const out: Layout["lanes"] = [];
  let x = 0, y = 0, high = 0, width = 0;
  for (const b of bands) {
    if (x && x + b.w + LANE_PAD > rowWidth) (x = 0, y += high + LANE_PAD, high = 0);
    out.push({ age: b.age, x, y, w: b.w + LANE_PAD, h: b.h + HEAD_H });
    for (const p of b.at) pos.set(p.id, { x: x + LANE_PAD / 2 + p.x, y: y + HEAD_H - 10 + p.y });
    high = Math.max(high, b.h + HEAD_H);
    x += b.w + LANE_PAD * 2;
    width = Math.max(width, x);
  }
  for (const n of nodes) {
    const b = out.find((l) => l.age === n.age)!;
    if (n.type === "age") pos.set(n.id, { x: b.x + LANE_PAD / 2, y: b.y! + 8 });
  }
  return { pos, lanes: out, width, height: y + high };
}
