/**
 * Layout of the layer graph: X on top, one row per link depth, layers
 * ordered in each row to limit crossings, one port per edge label.
 * Disabled links count for the layout too, so toggling one does not move
 * the nodes around.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import {
  edgeTypeOf,
  labelsOfLayer,
  layerOf,
  orderedLayers,
} from "@iso-engine/generator/building/config/model.ts";
import { LayerGraph } from "@iso-engine/generator/building/config/layerGraph.ts";
import {
  allLinks,
  type Link,
  type LinkRef,
} from "@iso-engine/generator/building/config/mutations.ts";

export const PORT_W = 46;
const NODE_PAD = 10;
const NODE_MIN_W = 118;
const COL_GAP = 28;
const ROW_GAP = 74;
const MARGIN = 16;
/** Height of a band of port chips (chip 20 + gaps). */
const BAND_H = 26;
const NAME_H = 20;
/** Room above the inside chips for the inner-link arcs. */
const ARC_H = 16;
const EDGE_PAD = 4;

/**
 * Bands of a node, top to bottom: edges linked to a layer above, the name,
 * edges linked inside the layer, edges linked below (or in the same row,
 * or not linked at all). An edge linked several ways has a chip in each band.
 */
export type PortSide = "up" | "in" | "down";

export interface GraphPort {
  label: string;
  type: string;
  side: PortSide;
  /** Center, absolute. */
  x: number;
  y: number;
  /** No link at all (shown in the down band). */
  idle: boolean;
}

export interface GraphNode {
  layer: string;
  /** Link steps from X; null when not linked to X. */
  depth: number | null;
  row: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Baseline of the name line. */
  nameY: number;
  ports: GraphPort[];
  tiles: number;
}

export interface GraphEdge {
  ref: LinkRef;
  link: Link;
}

export interface GraphLayout {
  nodes: Map<string, GraphNode>;
  /** Cross-layer links. */
  edges: GraphEdge[];
  /** Links inside a layer, drawn in its box. */
  innerEdges: GraphEdge[];
  width: number;
  height: number;
}

/** Text of the line after the layer name. */
export const nodeMeta = (n: Pick<GraphNode, "depth" | "tiles">) =>
  `${n.depth === null ? "not linked" : `d${n.depth}`} · ${n.tiles} tiles`;

export function layoutLayerGraph(
  cfg: BuildingConfig,
  tileCount: (layer: string) => number,
): GraphLayout {
  const links = allLinks(cfg);
  const cross = links.filter(({ link: [a, b] }) => layerOf(a) !== layerOf(b));
  const depth = new LayerGraph({ ...cfg, faceLinks: links.map((l) => l.link) })
    .distances();
  const layers = orderedLayers(cfg);

  // Rows: depth 0..max, then one row for layers not linked to X.
  const maxDepth = Math.max(0, ...layers.map((l) => depth[l] ?? 0));
  const rowOf = (l: string) => depth[l] ?? maxDepth + 1;
  const rows: string[][] = [];
  layers.forEach((l) => (rows[rowOf(l)] ??= []).push(l));
  for (let i = 0; i < rows.length; i++) rows[i] ??= [];

  const neighbors = new Map<string, string[]>(layers.map((l) => [l, []]));
  cross.forEach(({ link: [a, b] }) => {
    neighbors.get(layerOf(a))?.push(layerOf(b));
    neighbors.get(layerOf(b))?.push(layerOf(a));
  });

  // Barycenter ordering: down then up, twice.
  const pos = new Map<string, number>();
  const index = () =>
    rows.forEach((r) =>
      r.forEach((l, i) => pos.set(l, r.length > 1 ? i / (r.length - 1) : 0.5))
    );
  const sortRow = (r: number, ref: number) => {
    const key = (l: string) => {
      const ns = neighbors.get(l)!.filter((n) => rowOf(n) === ref);
      return ns.length
        ? ns.reduce((s, n) => s + pos.get(n)!, 0) / ns.length
        : pos.get(l)!;
    };
    const keys = new Map(rows[r].map((l) => [l, key(l)]));
    rows[r].sort((a, b) => keys.get(a)! - keys.get(b)!);
  };
  index();
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 1; r < rows.length; r++) sortRow(r, r - 1), index();
    for (let r = rows.length - 2; r >= 0; r--) sortRow(r, r + 1), index();
  }

  // Which band(s) each edge label shows in.
  const inner = links.filter(({ link: [a, b] }) => layerOf(a) === layerOf(b));
  const sideOf = (label: string, other: string): PortSide =>
    rowOf(layerOf(other)) < rowOf(layerOf(label)) ? "up" : "down";
  const bands = new Map<string, Record<PortSide, string[]>>();
  for (const l of layers) {
    const labels = labelsOfLayer(cfg, l);
    const has = (side: PortSide, label: string) =>
      side === "in"
        ? inner.some(({ link }) => link.includes(label))
        : cross.some(({ link: [a, b] }) =>
          (a === label && sideOf(a, b) === side) ||
          (b === label && sideOf(b, a) === side)
        );
    const linked = (label: string) =>
      links.some(({ link }) => link.includes(label));
    bands.set(l, {
      up: labels.filter((x) => has("up", x)),
      in: innerOrder(
        labels.filter((x) => has("in", x)),
        inner.map((e) => e.link),
      ),
      down: labels.filter((x) => has("down", x) || !linked(x)),
    });
  }

  // Node sizes, then rows top to bottom (row height: its tallest node).
  const meta = (l: string) =>
    nodeMeta({ depth: depth[l] ?? null, tiles: tileCount(l) });
  const width0 = (l: string) => {
    const b = bands.get(l)!;
    const chips = Math.max(b.up.length, b.in.length, b.down.length) * PORT_W;
    const text = l.length * 8 + 6 + meta(l).length * 5.6;
    return Math.max(NODE_MIN_W, chips + 2 * NODE_PAD, text + 2 * NODE_PAD);
  };
  const height0 = (l: string) => {
    const b = bands.get(l)!;
    return 2 * EDGE_PAD + NAME_H + (b.up.length ? BAND_H : 0) +
      (b.in.length ? ARC_H + BAND_H : 0) +
      (b.down.length ? BAND_H : 0);
  };
  const rowWidth = (r: string[]) =>
    r.reduce((s, l) => s + width0(l), 0) + Math.max(0, r.length - 1) * COL_GAP;
  const width = Math.max(...rows.map(rowWidth), NODE_MIN_W) + 2 * MARGIN;
  const rowY: number[] = [];
  let y = MARGIN;
  rows.forEach((r, ri) => {
    rowY[ri] = y;
    y += Math.max(0, ...r.map(height0)) + ROW_GAP;
  });

  const nodes = new Map<string, GraphNode>();
  rows.forEach((r, ri) => {
    let x = (width - rowWidth(r)) / 2;
    for (const l of r) {
      const w = width0(l);
      nodes.set(l, {
        layer: l,
        depth: depth[l] ?? null,
        row: ri,
        x,
        y: rowY[ri],
        w,
        h: height0(l),
        nameY: 0,
        ports: [],
        tiles: tileCount(l),
      });
      x += w + COL_GAP;
    }
  });

  // Ports: up/down chips ordered by the mean x of the layers they link to,
  // inside chips grouped by inner link.
  for (const node of nodes.values()) {
    const center = node.x + node.w / 2;
    const target = (label: string, side: PortSide) => {
      const xs = cross
        .filter(({ link: [a, b] }) =>
          (a === label && sideOf(a, b) === side) ||
          (b === label && sideOf(b, a) === side)
        )
        .map(({ link: [a, b] }) => nodes.get(layerOf(a === label ? b : a)))
        .filter((n): n is GraphNode => !!n)
        .map((n) => n.x + n.w / 2);
      return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : center;
    };
    const b = bands.get(node.layer)!;
    const place = (labels: string[], side: PortSide, cy: number) => {
      const left = center - (labels.length * PORT_W) / 2;
      labels.forEach((label, i) =>
        node.ports.push({
          label,
          type: edgeTypeOf(label) || "any",
          side,
          x: left + (i + 0.5) * PORT_W,
          y: cy,
          idle: side === "down" &&
            !links.some(({ link }) => link.includes(label)),
        })
      );
    };
    const byTarget = (labels: string[], side: PortSide) => {
      const keys = new Map(labels.map((l) => [l, target(l, side)]));
      return [...labels].sort((p, q) => keys.get(p)! - keys.get(q)!);
    };

    let top = node.y + EDGE_PAD;
    if (b.up.length) {
      place(byTarget(b.up, "up"), "up", top + BAND_H / 2), top += BAND_H;
    }
    node.nameY = top + 14;
    top += NAME_H;
    if (b.in.length) {
      place(b.in, "in", top + ARC_H + BAND_H / 2), top += ARC_H + BAND_H;
    }
    if (b.down.length) {
      place(byTarget(b.down, "down"), "down", top + BAND_H / 2);
    }
  }

  const lastRow = rows.length - 1;
  return {
    nodes,
    edges: cross.map(({ ref, link }) => ({ ref, link })),
    innerEdges: inner.map(({ ref, link }) => ({ ref, link })),
    width,
    // Same-row links dip below their row: room for the last one.
    height: y - ROW_GAP + MARGIN +
      (cross.some(({ link: [a, b] }) =>
          rowOf(layerOf(a)) === lastRow && rowOf(layerOf(b)) === lastRow
        )
        ? 30
        : 0),
  };
}

/** Inside chips: labels linked together sit next to each other. */
function innerOrder(labels: string[], links: Link[]): string[] {
  const out: string[] = [];
  const visit = (l: string) => {
    if (out.includes(l) || !labels.includes(l)) return;
    out.push(l);
    links.forEach(([a, b]) => a === l ? visit(b) : b === l && visit(a));
  };
  labels.forEach(visit);
  return out;
}

const port = (layout: GraphLayout, label: string, side: PortSide) =>
  layout.nodes.get(layerOf(label))?.ports.find((p) =>
    p.label === label && p.side === side
  );

/** Where a link leaves a port: top of the node when the other end is above, else bottom. */
export function portAnchor(
  layout: GraphLayout,
  label: string,
  other: string,
): { x: number; y: number; up: boolean } | null {
  const node = layout.nodes.get(layerOf(label));
  const otherNode = layout.nodes.get(layerOf(other));
  if (!node || !otherNode) return null;
  const up = otherNode.row < node.row;
  const p = port(layout, label, up ? "up" : "down");
  if (!p) return null;
  return { x: p.x, y: up ? node.y : node.y + node.h, up };
}

/** Curve between two ports; same-row links dip below the row. */
export function linkPath(layout: GraphLayout, [a, b]: Link): string | null {
  const p = portAnchor(layout, a, b), q = portAnchor(layout, b, a);
  if (!p || !q) return null;
  const sameRow = p.up === q.up;
  const bend = sameRow ? 34 : Math.max(30, Math.abs(q.y - p.y) / 2);
  const c1 = p.y + (p.up ? -bend : bend);
  const c2 = q.y + (q.up ? -bend : bend);
  return `M${p.x},${p.y} C${p.x},${c1} ${q.x},${c2} ${q.x},${q.y}`;
}

/** Arc over the inside chips of a link inside a layer; a loop for a self link. */
export function innerPath(layout: GraphLayout, [a, b]: Link): string | null {
  const p = port(layout, a, "in"), q = port(layout, b, "in");
  if (!p || !q) return null;
  const top = p.y - 10;
  if (a === b) {
    return `M${p.x - 8},${top} C${p.x - 18},${top - 18} ${p.x + 18},${
      top - 18
    } ${p.x + 8},${top}`;
  }
  const lift = Math.min(18, 10 + Math.abs(q.x - p.x) / 20);
  return `M${p.x},${top} C${p.x},${top - lift} ${q.x},${
    top - lift
  } ${q.x},${top}`;
}
