/// <reference lib="dom" />
/** The SVG drawing: pan, zoom, fit. What is highlighted is classes only, so a click does not redraw. */
import type { GraphEdge, GraphNode } from "./model/graph.ts";
import { type Layout, NODE_H, NODE_W } from "./model/layout.ts";

const NS = "http://www.w3.org/2000/svg";
export const TYPE_COLOR: Record<string, string> = {
  age: "#e2a53a", item: "#8fbf6a", recipe: "#789cd6", build: "#d9885a", unlock: "#c08ad6", objective: "#e6d36a",
  harvest: "#5fbfa8", neighbour: "#e07a9a", relic: "#b9a37a", part: "#c9c9c9", biome: "#6fae7a", order: "#e0b07a",
  planet: "#8ad0e0", link: "#a0a8c0",
};

function el(tag: string, attrs: Record<string, string | number>, parent: Element): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
}

export class GraphView {
  nodeEls = new Map<string, SVGElement>();
  edgeEls = new Map<string, SVGElement>();
  private x = 0;
  private y = 0;
  private k = 1;
  private layout: Layout | null = null;

  constructor(private svg: SVGSVGElement, private world: SVGGElement, onPick: (id: string | null, shift: boolean) => void) {
    let drag: { x: number; y: number; moved: boolean; target: Element } | null = null;
    svg.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, y: e.clientY, moved: false, target: e.target as Element };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      this.x += dx;
      this.y += dy;
      this.apply();
    });
    svg.addEventListener("pointerup", (e) => {
      if (drag && !drag.moved) onPick(drag.target.closest("[data-id]")?.getAttribute("data-id") ?? null, e.shiftKey);
      drag = null;
    });
    svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const k = Math.min(3, Math.max(0.03, this.k * Math.exp(-e.deltaY * 0.0015)));
      this.x = px - (px - this.x) * k / this.k;
      this.y = py - (py - this.y) * k / this.k;
      this.k = k;
      this.apply();
    }, { passive: false });
  }

  private apply(): void {
    this.world.setAttribute("transform", `translate(${this.x},${this.y}) scale(${this.k})`);
  }

  draw(nodes: GraphNode[], edges: GraphEdge[], layout: Layout, ageName: (age: number) => string): void {
    this.layout = layout;
    this.world.replaceChildren();
    this.nodeEls.clear();
    this.edgeEls.clear();
    for (const l of layout.lanes) {
      el("rect", { class: "lane", x: l.x, y: 0, width: l.w, height: layout.height }, this.world);
      el("text", { class: "lane-label", x: l.x + 8, y: 56 }, this.world).textContent = ageName(l.age);
    }
    for (const e of edges) {
      const a = layout.pos.get(e.from), b = layout.pos.get(e.to);
      if (!a || !b) continue;
      const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2;
      const c = Math.max(40, Math.abs(x2 - x1) / 2);
      const p = el("path", { class: "edge", d: `M${x1},${y1} C${x1 + c},${y1} ${x2 - c},${y2} ${x2},${y2}` }, this.world);
      el("title", {}, p).textContent = `${e.kind}${e.n !== undefined ? ` ×${e.n}` : ""}: ${e.from} → ${e.to}`;
      this.edgeEls.set(e.id, p);
    }
    for (const n of nodes) {
      const p = layout.pos.get(n.id);
      if (!p) continue;
      const g = el("g", { class: "node", "data-id": n.id, transform: `translate(${p.x},${p.y})`, style: `--c:${TYPE_COLOR[n.type]}` }, this.world);
      el("rect", { width: NODE_W, height: NODE_H, rx: 6 }, g);
      el("rect", { class: "bar", width: 5, height: NODE_H, rx: 2 }, g);
      el("text", { x: 11, y: 17 }, g).textContent = n.label.length > 24 ? n.label.slice(0, 23) + "…" : n.label;
      el("title", {}, g).textContent = `${n.label} (${n.id})`;
      this.nodeEls.set(n.id, g);
    }
  }

  fit(): void {
    if (!this.layout) return;
    const r = this.svg.getBoundingClientRect();
    this.k = Math.max(0.03, Math.min(1.2, r.width / this.layout.width, r.height / this.layout.height));
    this.x = this.y = 8;
    this.apply();
  }

  /** Centres the nodes, zooming so that they all show (never closer than 1:1); the first only when too spread. */
  show(ids: string[]): void {
    const pts = ids.map((id) => this.layout?.pos.get(id)).filter((p): p is { x: number; y: number } => !!p);
    if (!pts.length) return;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs) + NODE_W, y0 = Math.min(...ys), y1 = Math.max(...ys) + NODE_H;
    const r = this.svg.getBoundingClientRect();
    const k = Math.min(1, r.width / (x1 - x0 + 200), r.height / (y1 - y0 + 200));
    // too far apart to be read together: show the first one (the others are highlighted)
    if (k < 0.4 && ids.length > 1) return this.show([ids[0]]);
    this.k = Math.max(0.1, k);
    this.x = r.width / 2 - (x0 + x1) / 2 * this.k;
    this.y = r.height / 2 - (y0 + y1) / 2 * this.k;
    this.apply();
  }
}
