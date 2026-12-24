/// <reference lib="dom" />
/**
 * The SVG drawing, in two views: "map" (dots) and "columns" (boxes in layers). Three layers:
 * the world (panned and zoomed), an overlay for the highlighted links, and marks in screen pixels
 * (problem halos and badges, labels) that stay readable at any zoom.
 */
import type { DrawLink } from "./model/derived.ts";
import type { GraphNode } from "./model/graph.ts";
import { NODE_H, NODE_W } from "./model/layout.ts";

const NS = "http://www.w3.org/2000/svg";
export const TYPE_COLOR: Record<string, string> = {
  age: "#e2a53a", item: "#8fbf6a", recipe: "#789cd6", build: "#d9885a", unlock: "#c08ad6", objective: "#e6d36a",
  harvest: "#5fbfa8", neighbour: "#e07a9a", relic: "#b9a37a", part: "#c9c9c9", biome: "#6fae7a", order: "#e0b07a",
  planet: "#8ad0e0", link: "#a0a8c0",
};

export interface Scene {
  mode: "map" | "columns";
  nodes: GraphNode[];
  links: DrawLink[];
  /** Centre of each node. */
  pos: Map<string, { x: number; y: number }>;
  radius: (id: string) => number;
  icon: (n: GraphNode) => string | undefined;
  /** Soft regions (map) or bands (columns), in world units. */
  regions: { label: string; x: number; y: number; w: number; h: number }[];
}

export interface Marks {
  problems: Map<string, "error" | "warning">;
  follows: Set<string>;
  isolated: Set<string>;
  selected: string | null;
  /** The nodes of the clicked issue. */
  focus: string[];
  depth: number;
}

function el(tag: string, attrs: Record<string, string | number>, parent: Element): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
}

export class GraphView {
  nodeEls = new Map<string, SVGElement>();
  private x = 0;
  private y = 0;
  private k = 1;
  private scene: Scene | null = null;
  private marks: Marks = { problems: new Map(), follows: new Set(), isolated: new Set(), selected: null, focus: [], depth: 1 };
  private hover: string | null = null;
  private out = new Map<string, DrawLink[]>();
  private in = new Map<string, DrawLink[]>();
  private lit = new Set<string>();
  private litLinks: { link: DrawLink; dir: "up" | "down" }[] = [];
  private world: SVGElement;
  private over: SVGElement;
  private screen: SVGElement;
  private queued = false;

  constructor(private svg: SVGSVGElement, onPick: (id: string | null, shift: boolean) => void) {
    this.world = el("g", { id: "world" }, svg);
    this.over = el("g", { id: "over" }, svg);
    this.screen = el("g", { id: "screen" }, svg);
    let drag: { x: number; y: number; moved: boolean; target: Element } | null = null;
    const idOf = (t: EventTarget | null) => (t as Element | null)?.closest?.("[data-id]")?.getAttribute("data-id") ?? null;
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
      if (drag && !drag.moved) onPick(idOf(drag.target), e.shiftKey);
      drag = null;
    });
    svg.addEventListener("pointerover", (e) => {
      const id = drag ? this.hover : idOf(e.target);
      if (id !== this.hover) (this.hover = id, this.light());
    });
    svg.addEventListener("pointerleave", () => {
      if (this.hover) (this.hover = null, this.light());
    });
    svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const k = Math.min(3, Math.max(0.01, this.k * Math.exp(-e.deltaY * 0.0015)));
      this.x = px - (px - this.x) * k / this.k;
      this.y = py - (py - this.y) * k / this.k;
      this.k = k;
      this.apply();
    }, { passive: false });
  }

  private apply(): void {
    const t = `translate(${this.x},${this.y}) scale(${this.k})`;
    this.world.setAttribute("transform", t);
    this.over.setAttribute("transform", t);
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.drawOver();
      this.drawScreen();
    });
  }

  /** The line of a link, stopped at the border of its two nodes, and the direction it arrives with. */
  private path(l: DrawLink): { d: string; end: { x: number; y: number }; angle: number } | null {
    const a = this.scene!.pos.get(l.from), b = this.scene!.pos.get(l.to);
    if (!a || !b) return null;
    if (this.scene!.mode === "columns") {
      const x1 = a.x + NODE_W / 2, x2 = b.x - NODE_W / 2, c = Math.max(40, Math.abs(x2 - x1) / 2);
      return { d: `M${x1},${a.y} C${x1 + c},${a.y} ${x2 - c},${b.y} ${x2},${b.y}`, end: { x: x2, y: b.y }, angle: 0 };
    }
    const vx = b.x - a.x, vy = b.y - a.y, len = Math.hypot(vx, vy) || 1;
    // a slight bend: the two directions between a pair do not hide each other
    const mx = (a.x + b.x) / 2 - vy * 0.08, my = (a.y + b.y) / 2 + vx * 0.08;
    const angle = Math.atan2(b.y - my, b.x - mx);
    const ra = this.scene!.radius(l.from), rb = this.scene!.radius(l.to) + 1;
    const start = { x: a.x + (mx - a.x) / (len / 2) * ra, y: a.y + (my - a.y) / (len / 2) * ra };
    const end = { x: b.x - Math.cos(angle) * rb, y: b.y - Math.sin(angle) * rb };
    return { d: `M${start.x},${start.y} Q${mx},${my} ${end.x},${end.y}`, end, angle };
  }

  draw(scene: Scene): void {
    this.scene = scene;
    this.hover = null;
    this.world.replaceChildren();
    this.nodeEls.clear();
    this.out.clear();
    this.in.clear();
    const map = scene.mode === "map";
    for (const r of scene.regions) {
      el("rect", { class: map ? "region" : "lane", x: r.x, y: r.y, width: r.w, height: r.h, rx: map ? 90 : 0 }, this.world);
    }
    const rest = el("g", { class: "links" }, this.world);
    const shown = scene.links.filter((l) => !l.common);
    this.svg.style.setProperty("--edge-op", String(Math.min(0.55, Math.max(0.07, 20 / (shown.length || 1)))));
    for (const l of scene.links) {
      (this.out.get(l.from) ?? this.out.set(l.from, []).get(l.from)!).push(l);
      (this.in.get(l.to) ?? this.in.set(l.to, []).get(l.to)!).push(l);
    }
    for (const l of shown) {
      const p = this.path(l);
      if (p) el("path", { class: `edge${l.derived ? " derived" : ""}`, d: p.d }, rest);
    }
    for (const n of scene.nodes) {
      const p = scene.pos.get(n.id);
      if (!p) continue;
      const g = el("g", { class: "node", "data-id": n.id, transform: `translate(${p.x},${p.y})`, style: `--c:${TYPE_COLOR[n.type]}` }, this.world);
      if (map) {
        const r = scene.radius(n.id), icon = scene.icon(n);
        el("circle", { class: icon ? "dot pictured" : "dot", r }, g);
        if (icon) el("image", { href: icon, x: -r * 0.75, y: -r * 0.75, width: r * 1.5, height: r * 1.5 }, g);
      } else {
        el("rect", { class: "box", x: -NODE_W / 2, y: -NODE_H / 2, width: NODE_W, height: NODE_H, rx: 6 }, g);
        el("rect", { class: "bar", x: -NODE_W / 2, y: -NODE_H / 2, width: 5, height: NODE_H, rx: 2 }, g);
        el("text", { x: -NODE_W / 2 + 11, y: 4 }, g).textContent = n.label.length > 24 ? n.label.slice(0, 23) + "…" : n.label;
      }
      el("title", {}, g).textContent = `${n.label} (${n.id})`;
      this.nodeEls.set(n.id, g);
    }
    this.light();
    this.apply();
  }

  mark(marks: Marks): void {
    this.marks = marks;
    this.light();
  }

  /** What stands out: the hovered node, else the selected one, with what it is linked to; else the issue's nodes. */
  private light(): void {
    const m = this.marks;
    const centre = this.hover ?? (m.selected && this.nodeEls.has(m.selected) ? m.selected : null);
    const lit = new Set<string>(), litLinks: typeof this.litLinks = [];
    if (centre) {
      lit.add(centre);
      const depth = this.hover ? 1 : m.depth;
      for (const dir of ["up", "down"] as const) {
        const seen: Set<string> = new Set([centre]);
        let front = [centre];
        for (let d = 0; d < depth && front.length; d++) {
          const then: string[] = [];
          for (const id of front) {
            for (const l of (dir === "up" ? this.in : this.out).get(id) ?? []) {
              // common materials only one step away: beyond, everything would light
              if (l.common && d > 0) continue;
              const other = dir === "up" ? l.from : l.to;
              litLinks.push({ link: l, dir });
              lit.add(other);
              if (!seen.has(other)) (seen.add(other), then.push(other));
            }
          }
          front = then;
        }
      }
    } else {
      for (const id of m.focus) lit.add(id);
      // the links between the nodes of an issue
      for (const id of m.focus) for (const l of this.out.get(id) ?? []) if (m.focus.includes(l.to)) litLinks.push({ link: l, dir: "down" });
    }
    this.lit = lit;
    this.litLinks = litLinks;
    for (const [id, g] of this.nodeEls) {
      const c = g.classList;
      c.toggle("lit", lit.has(id));
      c.toggle("selected", id === m.selected);
      c.toggle("focus", m.focus.includes(id));
      c.toggle("isolated", m.isolated.has(id));
      c.toggle("error", m.problems.get(id) === "error");
      c.toggle("warning", m.problems.get(id) === "warning");
      c.toggle("consequence", !m.problems.has(id) && m.follows.has(id));
    }
    this.svg.classList.toggle("has-focus", lit.size > 0);
    this.drawOver();
    this.drawScreen();
  }

  /** The highlighted links, with their arrows, above the faded ones. */
  private drawOver(): void {
    this.over.replaceChildren();
    for (const { link, dir } of this.litLinks) {
      const p = this.path(link);
      if (!p) continue;
      const path = el("path", { class: `hl ${dir}${link.derived ? " derived" : ""}`, d: p.d }, this.over);
      el("title", {}, path).textContent = link.via.join(", ");
      const s = 9 / Math.max(this.k, 0.3), a = p.angle;
      const corner = (t: number) => `${p.end.x - Math.cos(a + t) * s},${p.end.y - Math.sin(a + t) * s}`;
      el("path", { class: `arrow ${dir}`, d: `M${p.end.x},${p.end.y} L${corner(0.45)} L${corner(-0.45)} Z` }, this.over);
    }
  }

  /** Halos, badges and labels, in screen pixels. */
  private drawScreen(): void {
    const scene = this.scene;
    this.screen.replaceChildren();
    if (!scene) return;
    const map = scene.mode === "map", m = this.marks;
    const { width, height } = this.svg.getBoundingClientRect();
    const at = (p: { x: number; y: number }) => ({ x: this.x + p.x * this.k, y: this.y + p.y * this.k });
    const taken: number[][] = [];
    const free = (b: number[]) => !taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    const text = (x: number, y: number, value: string, cls: string, force: boolean) => {
      const w = value.length * 6.6 + 6, cx = force ? x : Math.min(Math.max(x, w / 2), width - w / 2);
      const box = [cx - w / 2, y - 11, cx + w / 2, y + 4];
      if (!force && (!free(box) || Math.abs(cx - x) > w / 3)) return false;
      taken.push(box);
      el("text", { class: cls, x: cx, y }, this.screen).textContent = value;
      return true;
    };
    const size = (id: string) => (map ? scene.radius(id) * this.k : NODE_H * this.k / 2);
    // the badges first: nothing is written over them
    for (const [id, severity] of m.problems) {
      const p = scene.pos.get(id);
      if (!p || !this.nodeEls.has(id)) continue;
      const c = at(p), r = Math.max(size(id) + 5, 11);
      const cx = map ? c.x : c.x - NODE_W / 2 * this.k;
      el("circle", { class: `halo ${severity}`, cx, cy: c.y, r }, this.screen);
      const bx = cx + r * 0.72, by = c.y - r * 0.72;
      el("circle", { class: `badge ${severity}`, cx: bx, cy: by, r: 7 }, this.screen);
      el("text", { class: "badge-text", x: bx, y: by + 4 }, this.screen).textContent = severity === "error" ? "✕" : "!";
      taken.push([bx - 7, by - 7, bx + 7, by + 7]);
    }
    // the age names
    for (const r of scene.regions) {
      const c = at({ x: r.x + r.w / 2, y: r.y });
      // as short as its region allows: "Âge 3 : le bourg", else "Âge 3"
      const fits = r.label.length * 6.6 < r.w * this.k;
      text(c.x, map ? c.y - 4 : c.y + 14, fits ? r.label : r.label.split(" :")[0], "region-label", true);
    }
    if (!map) return;
    // the dots on screen are obstacles too, when they are big enough to matter
    const shown = scene.nodes.map((n) => ({ n, c: at(scene.pos.get(n.id)!) }))
      .filter(({ c }) => c.x > -20 && c.y > -20 && c.x < width + 20 && c.y < height + 20);
    for (const { n, c } of shown) {
      const r = size(n.id) * 0.8;
      if (r > 3) taken.push([c.x - r, c.y - r, c.x + r, c.y + r]);
    }
    const centre = this.hover ?? m.selected;
    const rank = (id: string) => id === centre ? 4 : this.lit.has(id) ? 3 : m.problems.has(id) ? 2 : 1;
    shown.sort((a, b) => rank(b.n.id) - rank(a.n.id) || scene.radius(b.n.id) - scene.radius(a.n.id) || (a.n.id < b.n.id ? -1 : 1));
    let written = 0;
    for (const { n, c } of shown) {
      if (this.lit.size && !this.lit.has(n.id)) continue;
      const force = n.id === centre;
      // zoomed far out, names would only cover the picture
      if (!force && (written > 120 || (this.k < 0.28 && !this.lit.size))) continue;
      const label = n.label.length > 30 ? n.label.slice(0, 29) + "…" : n.label;
      const r = size(n.id);
      const cls = `label${force ? " strong" : ""}`;
      if (force) text(c.x, c.y + r + 14, label, cls, true);
      else if (text(c.x, c.y + r + 13, label, cls, false) || text(c.x, c.y - r - 5, label, cls, false)) written++;
    }
  }

  fit(): void {
    if (!this.scene) return;
    const pts = [...this.scene.pos.values()];
    const r = this.svg.getBoundingClientRect();
    if (!pts.length) return this.apply();
    const map = this.scene.mode === "map";
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) (x0 = Math.min(x0, p.x), x1 = Math.max(x1, p.x), y0 = Math.min(y0, p.y), y1 = Math.max(y1, p.y));
    for (const g of this.scene.regions) (x0 = Math.min(x0, g.x), x1 = Math.max(x1, g.x + g.w), y0 = Math.min(y0, g.y), y1 = Math.max(y1, g.y + g.h));
    // room for the dots, their names (in pixels) and the counts line
    const mx = map ? 30 : NODE_W / 2 + 10, my = map ? 30 : 20;
    x0 -= mx;
    x1 += mx;
    y0 -= my;
    y1 += my;
    // the legend lies on the right of the drawing: leave it free
    const legend = this.svg.parentElement?.querySelector<HTMLDetailsElement>("#legend");
    const side = legend?.open ? legend.offsetWidth + 8 : 0;
    const w = r.width - side - (map ? 80 : 10), h = r.height - 60;
    this.k = Math.min(map ? 2.2 : 1.3, w / (x1 - x0), h / (y1 - y0));
    this.x = (r.width - side) / 2 - (x0 + x1) / 2 * this.k;
    this.y = (r.height - 20) / 2 - (y0 + y1) / 2 * this.k;
    this.apply();
  }

  /** Centres the nodes, zooming so that they all show; the first only when too spread to be read. */
  show(ids: string[]): void {
    const pts = ids.map((id) => this.scene?.pos.get(id)).filter((p): p is { x: number; y: number } => !!p);
    if (!pts.length) return;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const r = this.svg.getBoundingClientRect();
    const k = Math.min(1.1, r.width / (x1 - x0 + 400), r.height / (y1 - y0 + 300));
    if (k < 0.4 && ids.length > 1) return this.show([ids[0]]);
    this.k = Math.max(0.1, k);
    this.x = r.width / 2 - (x0 + x1) / 2 * this.k;
    this.y = r.height / 2 - (y0 + y1) / 2 * this.k;
    this.apply();
  }
}
