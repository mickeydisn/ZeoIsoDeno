/// <reference lib="dom" />
/**
 * The SVG drawing, in two views: "map" (dots) and "columns" (boxes in layers); the live graph is live.ts. Three layers:
 * the world (panned and zoomed), an overlay for the highlighted links, and marks in screen pixels
 * (problem halos and badges, labels) that stay readable at any zoom.
 */
import type { DrawLink } from "./model/derived.ts";
import { inside } from "./model/regions.ts";
import { ALL_NAMES, labelLines, labelWidth, LINE_H } from "./model/labels.ts";
import type { GraphNode } from "./model/graph.ts";
import { COL_W, NODE_H, NODE_W, ROW_H } from "./model/layout.ts";

const NS = "http://www.w3.org/2000/svg";
export const TYPE_COLOR: Record<string, string> = {
  age: "#e2a53a", item: "#8fbf6a", recipe: "#789cd6", build: "#d9885a", unlock: "#c08ad6", objective: "#e6d36a",
  harvest: "#5fbfa8", neighbour: "#e07a9a", relic: "#b9a37a", part: "#c9c9c9", biome: "#6fae7a", order: "#e0b07a",
  planet: "#8ad0e0", link: "#a0a8c0",
};

export interface Scene {
  mode: "map" | "columns" | "live";
  nodes: GraphNode[];
  links: DrawLink[];
  /** Centre of each node. */
  pos: Map<string, { x: number; y: number }>;
  radius: (id: string) => number;
  icon: (n: GraphNode) => string | undefined;
  /** Soft regions (map) or bands (columns), in world units. */
  regions: { age: number; label: string; x: number; y: number; w: number; h: number; noLink?: { x: number; y: number } }[];
  /** Map: the order inside the regions. */
  order?: string;
}

export interface Marks {
  problems: Map<string, "error" | "warning">;
  follows: Set<string>;
  isolated: Set<string>;
  selected: string | null;
  /** The nodes of the clicked issue. */
  focus: string[];
  depth: number;
  /** In the local graph the selection fades nothing: all that shows is around it already. */
  local: boolean;
}

function el(tag: string, attrs: Record<string, string | number>, parent: Element): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
}

/**
 * A link of the columns, in the gaps: to the next column a curve in the space between, further (or back) out into
 * that space, along the space between two rows, and in from the left of its end. Links of one source share their way.
 */
function route(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const x1 = a.x + NODE_W / 2, x2 = b.x - NODE_W / 2, gap = COL_W - NODE_W;
  if (x2 > x1 && x2 - x1 <= gap + 1) return `M${x1},${a.y} C${(x1 + x2) / 2},${a.y} ${(x1 + x2) / 2},${b.y} ${x2},${b.y}`;
  // the space between two rows, on the side it comes from: the rows of the ages side by side are the same
  const across = b.y + (a.y < b.y ? -ROW_H / 2 : ROW_H / 2);
  const pts = [[x1, a.y], [x1 + gap / 3, a.y], [x1 + gap / 3, across], [x2 - gap / 3, across], [x2 - gap / 3, b.y], [x2, b.y]];
  let d = `M${x1},${a.y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const c = pts[i];
    const cut = (o: number[]) => {
      const len = Math.hypot(o[0] - c[0], o[1] - c[1]), k = len ? Math.min(8, len / 2) / len : 0;
      return `${c[0] + (o[0] - c[0]) * k},${c[1] + (o[1] - c[1]) * k}`;
    };
    d += ` L${cut(pts[i - 1])} Q${c[0]},${c[1]} ${cut(pts[i + 1])}`;
  }
  return `${d} L${x2},${b.y}`;
}

/** The smallest zoom the columns take by themselves: names still read. */
const READABLE = 0.75;

export class GraphView {
  nodeEls = new Map<string, SVGElement>();
  private x = 0;
  private y = 0;
  private k = 1;
  private scene: Scene | null = null;
  private marks: Marks = { problems: new Map(), follows: new Set(), isolated: new Set(), selected: null, focus: [], depth: 1, local: false };
  private hover: string | null = null;
  private out = new Map<string, DrawLink[]>();
  private in = new Map<string, DrawLink[]>();
  private lit = new Set<string>();
  private litLinks: { link: DrawLink; dir: "up" | "down" }[] = [];
  private world: SVGElement;
  private over: SVGElement;
  /** Columns: the highlighted links are under the boxes, so that no name is struck through. */
  private under: SVGElement | null = null;
  private screen: SVGElement;
  private queued = false;
  /** Dots put somewhere by hand (map): they stay there until "Reset layout". */
  readonly placed = new Map<string, { x: number; y: number }>();
  private linkEls: { link: DrawLink; el: SVGElement }[] = [];

  constructor(private svg: SVGSVGElement, onPick: (id: string | null) => void) {
    this.world = el("g", { id: "world" }, svg);
    this.over = el("g", { id: "over" }, svg);
    this.screen = el("g", { id: "screen" }, svg);
    let drag: { x: number; y: number; moved: boolean; target: Element; id: string | null } | null = null;
    const idOf = (t: EventTarget | null) => (t as Element | null)?.closest?.("[data-id]")?.getAttribute("data-id") ?? null;
    svg.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, y: e.clientY, moved: false, target: e.target as Element, id: idOf(e.target) };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (drag.id && this.scene?.mode === "map") return this.moveNode(drag.id, dx / this.k, dy / this.k);
      this.x += dx;
      this.y += dy;
      this.apply();
    });
    svg.addEventListener("pointerup", (e) => {
      if (drag && !drag.moved) onPick(idOf(drag.target));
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

  private moveNode(id: string, dx: number, dy: number): void {
    const was = this.scene!.pos.get(id);
    if (!was) return;
    // inside the region of its age
    const region = this.scene!.regions.find((r) => r.age === this.scene!.nodes.find((n) => n.id === id)?.age);
    const to = { x: was.x + dx, y: was.y + dy };
    const p = region ? inside(region, to, this.scene!.radius(id) + 4) : to;
    this.scene!.pos.set(id, p);
    this.placed.set(id, p);
    this.nodeEls.get(id)?.setAttribute("transform", `translate(${p.x},${p.y})`);
    for (const { link, el: line } of this.linkEls) {
      if (link.from !== id && link.to !== id) continue;
      const path = this.path(link);
      if (path) line.setAttribute("d", path.d);
    }
    this.apply();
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
      return { d: route(a, b), end: { x: b.x - NODE_W / 2, y: b.y }, angle: 0 };
    }
    // the map reads left to right: out of the right side, into the left side
    const ra = this.scene!.radius(l.from), rb = this.scene!.radius(l.to) + 1;
    const x1 = a.x + ra;
    // the same column (a cycle): a bow on the right
    if (Math.abs(a.x - b.x) < 1) {
      const x2 = b.x + rb, c = Math.max(x1, x2) + 50;
      return { d: `M${x1},${a.y} C${c},${a.y} ${c},${b.y} ${x2},${b.y}`, end: { x: x2, y: b.y }, angle: Math.PI };
    }
    const x2 = b.x - rb, c = Math.max(50, Math.abs(x2 - x1) / 2);
    return { d: `M${x1},${a.y} C${x1 + c},${a.y} ${x2 - c},${b.y} ${x2},${b.y}`, end: { x: x2, y: b.y }, angle: 0 };
  }

  /** The dots move from where they were to their new place. */
  private glide(from: Map<string, { x: number; y: number }>): void {
    const scene = this.scene!, to = new Map(scene.pos), start = performance.now();
    const frame = (now: number) => {
      if (scene !== this.scene) return;
      const t = Math.min(1, Math.max(0, (now - start) / 350)), e = t * (2 - t);
      for (const [id, p] of to) {
        const f = from.get(id) ?? p, at = { x: f.x + (p.x - f.x) * e, y: f.y + (p.y - f.y) * e };
        scene.pos.set(id, at);
        this.nodeEls.get(id)?.setAttribute("transform", `translate(${at.x},${at.y})`);
      }
      for (const { link, el: line } of this.linkEls) {
        const path = this.path(link);
        if (path) line.setAttribute("d", path.d);
      }
      this.apply();
      if (t < 1) requestAnimationFrame(frame);
    };
    frame(start);
  }

  draw(scene: Scene): void {
    // a copy: the hand moves dots without touching the computed layout
    if (scene.mode === "map") {
      // a dot put by hand keeps its place, as far as its region (which may have moved) allows
      const kept = new Map(scene.pos);
      for (const n of scene.nodes) {
        const p = this.placed.get(n.id), region = scene.regions.find((r) => r.age === n.age);
        if (p && region) kept.set(n.id, inside(region, p, scene.radius(n.id) + 4));
      }
      scene = { ...scene, pos: kept };
    }
    const before = this.scene;
    const reordered = before?.mode === "map" && scene.mode === "map" && before.order !== scene.order;
    this.linkEls = [];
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
    this.svg.style.setProperty("--edge-op", String(Math.min(0.55, Math.max(scene.mode === "map" ? 0.13 : 0.07, 20 / (shown.length || 1)))));
    for (const l of scene.links) {
      (this.out.get(l.from) ?? this.out.set(l.from, []).get(l.from)!).push(l);
      (this.in.get(l.to) ?? this.in.set(l.to, []).get(l.to)!).push(l);
    }
    this.under = map ? null : el("g", {}, this.world);
    this.svg.classList.toggle("columns", !map);
    const age = new Map(scene.nodes.map((n) => [n.id, n.age]));
    for (const l of shown) {
      const p = this.path(l);
      const far = age.get(l.from) !== age.get(l.to) ? " far" : "";
      if (p) this.linkEls.push({ link: l, el: el("path", { class: `edge${l.derived ? " derived" : ""}${far}`, d: p.d }, rest) });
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
        // whole names: a long one on two lines
        const lines = n.label.length > 24 ? labelLines(n.label) : [n.label];
        lines.forEach((line, i) => el("text", { x: -NODE_W / 2 + 11, y: 4 + (i - (lines.length - 1) / 2) * LINE_H }, g).textContent = line);
      }
      el("title", {}, g).textContent = `${n.label} (${n.id})`;
      this.nodeEls.set(n.id, g);
    }
    this.light();
    this.apply();
    if (reordered) this.glide(before!.pos);
  }

  mark(marks: Marks): void {
    this.marks = marks;
    this.light();
  }

  /** Lights a node as under the pointer (a chip of the panel); null, or a node not drawn: no more. */
  peek(id: string | null): void {
    this.hover = id && this.nodeEls.has(id) ? id : null;
    this.light();
  }

  /** What stands out: the hovered node, else the selected one, with what it is linked to; else the issue's nodes. */
  private light(): void {
    const m = this.marks;
    const centre = this.hover ?? (!m.local && m.selected && this.nodeEls.has(m.selected) ? m.selected : null);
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
    } else if (!m.local) {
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
    this.under?.replaceChildren();
    const layer = this.under ?? this.over;
    for (const { link, dir } of this.litLinks) {
      const p = this.path(link);
      if (!p) continue;
      const path = el("path", { class: `hl ${dir}${link.derived ? " derived" : ""}`, d: p.d }, layer);
      el("title", {}, path).textContent = link.via.join(", ");
      const s = 9 / Math.max(this.k, 0.3), a = p.angle;
      const corner = (t: number) => `${p.end.x - Math.cos(a + t) * s},${p.end.y - Math.sin(a + t) * s}`;
      el("path", { class: `arrow ${dir}`, d: `M${p.end.x},${p.end.y} L${corner(0.45)} L${corner(-0.45)} Z` }, layer);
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
      // around the dot on the map, around the whole box in the columns
      const hw = NODE_W / 2 * this.k + 3, hh = NODE_H / 2 * this.k + 3;
      if (map) el("circle", { class: `halo ${severity}`, cx, cy: c.y, r }, this.screen);
      else el("rect", { class: `halo boxed ${severity}`, x: c.x - hw, y: c.y - hh, width: hw * 2, height: hh * 2, rx: 6 }, this.screen);
      const bx = map ? cx + r * 0.72 : c.x + hw, by = map ? c.y - r * 0.72 : c.y - hh;
      el("circle", { class: `badge ${severity}`, cx: bx, cy: by, r: 7 }, this.screen);
      el("text", { class: "badge-text", x: bx, y: by + 4 }, this.screen).textContent = severity === "error" ? "✕" : "!";
      taken.push([bx - 7, by - 7, bx + 7, by + 7]);
    }
    // the age names
    for (const r of scene.regions) {
      const c = at({ x: r.x + r.w / 2, y: r.y });
      // as short as its region allows: "Âge 3 : le bourg", else "Âge 3"
      const fits = r.label.length * 6.6 < r.w * this.k;
      // above the region: inside, it would sit on the first boxes when zoomed out
      text(c.x, c.y - 4, fits ? r.label : r.label.split(" :")[0], "region-label", true);
      if (r.noLink) {
        const p = at(r.noLink);
        text(p.x + 24, p.y, "No link", "block-label", true);
      }
    }
    if (!map) return;
    this.names(scene, at, taken, width, height);
  }

  /**
   * Map: the names, whole. Close enough, all of them, sized with the zoom (the grid has their room);
   * further out, at a readable size, those that find room, the most linked first. Hovered: on top.
   */
  private names(scene: Scene, at: (p: { x: number; y: number }) => { x: number; y: number }, taken: number[][], width: number, height: number): void {
    const all = this.k >= ALL_NAMES, scale = all ? Math.min(1, this.k) : 0.85;
    const centre = this.hover ?? this.marks.selected;
    const degree = (id: string) => (this.in.get(id)?.length ?? 0) + (this.out.get(id)?.length ?? 0);
    const sorted = [...scene.nodes].sort((a, b) => degree(b.id) - degree(a.id) || (a.id < b.id ? -1 : 1));
    // the biggest hubs of each region: named whatever the zoom
    const count = new Map<number, number>(), hubs = new Set<string>();
    for (const n of sorted) {
      const k = count.get(n.age) ?? 0;
      count.set(n.age, k + 1);
      if (k < 3 && degree(n.id)) hubs.add(n.id);
    }
    // hubs first; the hovered one last, so that it is drawn over the others
    const rank = (id: string) => id === centre ? 2 : hubs.has(id) ? 0 : 1;
    const shown = sorted.sort((a, b) => rank(a.id) - rank(b.id))
      .map((n) => ({ n, c: at(scene.pos.get(n.id)!) }))
      .filter(({ c }) => c.x > -60 && c.y > -60 && c.x < width + 60 && c.y < height + 60);
    const dots: number[][] = all ? [] : shown.map(({ n, c }) => {
      const r = scene.radius(n.id) * this.k;
      return [c.x - r, c.y - r, c.x + r, c.y + r];
    });
    const hits = (box: number[], list: number[][]) => list.some((o) => box[0] - 1 < o[2] && box[2] + 1 > o[0] && box[1] < o[3] && box[3] > o[1]);
    for (const { n, c } of shown) {
      const strong = n.id === centre, hub = hubs.has(n.id);
      if (!strong && this.lit.size && !this.lit.has(n.id)) continue;
      const lines = labelLines(n.label), r = scene.radius(n.id) * this.k;
      const w = labelWidth(n.label) * scale, h = lines.length * LINE_H * scale;
      const under = (top: number) => [c.x - w / 2, top, c.x + w / 2, top + h];
      let box = under(c.y + r + 2);
      if (!all && !strong) {
        // a hub may cover dots, never another name
        const free = (b: number[]) => !hits(b, taken) && (hub || !hits(b, dots));
        if (!free(box)) box = under(c.y - r - 2 - h);
        if (!free(box)) continue;
      }
      taken.push(box);
      const text = el("text", { class: `label${strong ? " strong" : ""}`, x: c.x, y: box[1], "data-name": n.id }, this.screen);
      text.style.fontSize = `${(strong ? 13 : 12 * scale).toFixed(1)}px`;
      lines.forEach((line, i) => el("tspan", { x: c.x, y: box[1] + (i + 0.8) * LINE_H * (strong ? 1 : scale) }, text).textContent = line);
    }
  }

  /**
   * The whole drawing in view. The columns are never scaled below a readable size on their own: what does not
   * fit is then reached by dragging (`everything`, the Fit button: all of it, however small).
   */
  fit(everything = false): void {
    if (!this.scene) return;
    const pts = [...this.scene.pos.values()];
    const r = this.svg.getBoundingClientRect();
    if (!pts.length) return this.apply();
    const map = this.scene.mode === "map";
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) (x0 = Math.min(x0, p.x), x1 = Math.max(x1, p.x), y0 = Math.min(y0, p.y), y1 = Math.max(y1, p.y));
    for (const g of this.scene.regions) (x0 = Math.min(x0, g.x), x1 = Math.max(x1, g.x + g.w), y0 = Math.min(y0, g.y), y1 = Math.max(y1, g.y + g.h));
    // room for the dots, their names (in pixels) and the counts line
    const mx = map ? 6 : NODE_W / 2 + 10, my = map ? 16 : 20;
    x0 -= mx;
    x1 += mx;
    y0 -= my;
    y1 += my;
    // the legend lies on the right of the drawing: leave it free
    const legend = this.svg.parentElement?.querySelector<HTMLDetailsElement>("#legend");
    const side = legend?.open ? legend.offsetWidth + 8 : 0;
    const w = r.width - side - (map ? 30 : 10), h = r.height - (map ? 50 : 60);
    this.k = Math.min(map ? 2.2 : 1.3, w / (x1 - x0), h / (y1 - y0));
    const fits = this.k;
    if (!map && !everything) this.k = Math.max(READABLE, this.k);
    this.x = (r.width - side) / 2 - (x0 + x1) / 2 * this.k;
    this.y = (r.height - 20) / 2 - (y0 + y1) / 2 * this.k;
    // too large for the screen: from its start, not from its middle
    if (this.k > fits) {
      if ((x1 - x0) * this.k > w) this.x = 10 - x0 * this.k;
      if ((y1 - y0) * this.k > h) this.y = 24 - y0 * this.k;
    }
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
