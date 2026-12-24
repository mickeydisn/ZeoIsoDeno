/**
 * Layered, left-to-right layout of the tech tree. Pure, no DOM.
 *
 *   layout(nodes, edges, "lanes") -> { pos, lanes, width, height }
 *
 * "lanes": one vertical band per age, in order; inside a band, a node's column is its depth
 *          among the links of that age (an item made from two others is to their right).
 * "depth": no bands, the column is the depth in the whole tree.
 * Cycles are broken (a link back to a node on the current path is ignored for the depth).
 * The steps come from the links given: give all of them, drawn or not, so that a link never goes back
 * (a cycle excepted). Inside a column the nodes are ordered by type, then a few barycentre sweeps pull each node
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
 * `aspect` (width / height of the screen): the screen layout ("lanes" only): `pos` is then the centre of each node,
 * and the bands of the ages are set to fit that shape. `late`: nodes shown for a moment, put in without moving
 * the others (their links must be among `edges`).
 */
export function layout(all: GraphNode[], edges: GraphEdge[], mode: LayoutMode = "lanes", aspect?: number, late: ReadonlySet<string> = new Set()): Layout {
  const nodes = all.filter((n) => !late.has(n.id));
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

  if (aspect && mode === "lanes") {
    const out = banded(columns, ages, all.filter((n) => late.has(n.id)), edges, aspect);
    for (const n of all) {
      const band = n.type === "age" ? out.lanes.find((l) => l.age === n.age) : undefined;
      if (band) out.pos.set(n.id, { x: band.x + LANE_PAD / 2 + NODE_W / 2, y: band.y! + 8 });
    }
    return out;
  }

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

/** A step of an age: its nodes, top to bottom. */
type Step = GraphNode[];

/** Forward links of each node, both ways. */
const linksOf = (edges: GraphEdge[]) => {
  const preds = new Map<string, string[]>(), succs = new Map<string, string[]>();
  for (const e of edges) {
    (succs.get(e.from) ?? succs.set(e.from, []).get(e.from)!).push(e.to);
    (preds.get(e.to) ?? preds.set(e.to, []).get(e.to)!).push(e.from);
  }
  return { preds, succs };
};

/**
 * A node shown for a moment goes into the steps of its age without moving the others: after what it comes
 * from and before what it feeds, at the bottom of that step, or in a step of its own when none is between.
 */
function insert(steps: Step[], n: GraphNode, { preds, succs }: ReturnType<typeof linksOf>): void {
  const at = new Map(steps.flatMap((s, i) => s.map((m) => [m.id, i] as const)));
  const of = (ids: string[] | undefined) => (ids ?? []).flatMap((id) => at.has(id) ? [at.get(id)!] : []);
  // a neighbour on a cycle with it may stay on either side
  const reaches = (from: string, to: string) => {
    const seen = new Set([from]);
    for (const id of seen) for (const next of succs.get(id) ?? []) seen.add(next);
    return seen.has(to);
  };
  const after = Math.max(-1, ...of(preds.get(n.id)?.filter((p) => !reaches(n.id, p))));
  const before = Math.min(Infinity, ...of(succs.get(n.id)?.filter((s) => !reaches(s, n.id))));
  const i = after + 1;
  if (i === before || before === 0) steps.splice(before, 0, [n]);
  else if (i >= steps.length) steps.push([n]);
  // fed by nothing here: just before what it feeds, not at the far left
  else steps[after < 0 && before < Infinity ? before - 1 : i].push(n);
}

/**
 * One band per age, each step a column: a band is never cut, so it reads left to right. The bands are set
 * side by side and under each other so that the whole draws the largest on a screen of shape `aspect`.
 */
function banded(columns: { k: string; list: GraphNode[] }[], ages: number[], late: GraphNode[], edges: GraphEdge[], aspect: number): Layout {
  const bands = new Map<number, Step[]>(ages.map((age, lane) => [
    age,
    columns.filter((c) => Number(c.k.split(":")[0]) === lane).sort((a, b) => Number(a.k.split(":")[1]) - Number(b.k.split(":")[1])).map((c) => [...c.list]),
  ]));
  const size = (steps: Step[]) => ({ w: Math.max(1, steps.length) * COL_W - (COL_W - NODE_W) + LANE_PAD, h: Math.max(1, ...steps.map((s) => s.length)) * ROW_H + HEAD_H });

  // which ages share a row: chosen from the nodes of the filters alone, so a node shown for a moment changes nothing
  const sizes = ages.map((a) => size(bands.get(a)!));
  let rows: number[][] = [ages], best = 0;
  for (let i = 0; i < sizes.length; i++) {
    let limit = 0;
    for (let j = i; j < sizes.length; j++) {
      limit += sizes[j].w + LANE_PAD;
      const tried: number[][] = [];
      let x = 0, width = 0, height = 0, high = 0;
      sizes.forEach((b, at) => {
        if (!tried.length || x + b.w > limit) (tried.push([]), height += high, x = 0, high = 0);
        tried.at(-1)!.push(ages[at]);
        x += b.w + LANE_PAD;
        high = Math.max(high, b.h + LANE_PAD);
        width = Math.max(width, x);
      });
      const scale = Math.min(aspect / width, 1 / (height + high));
      if (scale > best) (best = scale, rows = tried);
    }
  }

  const links = linksOf(edges);
  for (const n of [...late].sort((a, b) => a.id.localeCompare(b.id))) {
    let steps = bands.get(n.age);
    if (!steps) {
      // an age the filters hide: a row of its own, where its number puts it
      bands.set(n.age, steps = []);
      const next = rows.findIndex((r) => r[0] > n.age);
      rows.splice(next < 0 ? rows.length : next, 0, [n.age]);
    }
    if (n.type !== "age") insert(steps, n, links);
  }

  const pos: Layout["pos"] = new Map();
  const lanes: Layout["lanes"] = [];
  let y = 0, width = 0;
  for (const row of rows) {
    let x = 0, high = 0;
    for (const age of row) {
      const steps = bands.get(age)!, { w, h } = size(steps);
      lanes.push({ age, x, y, w, h });
      steps.forEach((step, i) => step.forEach((n, r) => pos.set(n.id, { x: x + LANE_PAD / 2 + i * COL_W + NODE_W / 2, y: y + HEAD_H - 10 + r * ROW_H })));
      x += w + LANE_PAD;
      high = Math.max(high, h);
    }
    width = Math.max(width, x);
    y += high + LANE_PAD;
  }
  return { pos, lanes, width, height: y };
}
