/// <reference lib="dom" />
/**
 * The live view: the graph on a canvas, moved by model/sim.ts. Drag a dot and its neighbours follow,
 * drag the ground to pan, wheel to zoom, double-click to pin. It only draws while something moves.
 */
import type { DrawLink } from "./model/derived.ts";
import { DEFAULT_FORCES, type SimNode, Simulation } from "./model/sim.ts";
import { type Marks, type Scene, TYPE_COLOR } from "./view.ts";

export interface Settings {
  textFade: number;
  nodeSize: number;
  linkWidth: number;
  centre: number;
  repel: number;
  dataLinks: number;
  hiddenLinks: number;
  distance: number;
  animate: boolean;
  groupByAge: boolean;
  icons: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  textFade: 0.9, nodeSize: 1, linkWidth: 1, centre: DEFAULT_FORCES.centre, repel: DEFAULT_FORCES.repel,
  dataLinks: DEFAULT_FORCES.data, hiddenLinks: DEFAULT_FORCES.hidden, distance: DEFAULT_FORCES.distance, animate: true, groupByAge: true, icons: false,
};

/** Up to this many dots, every name shows. */
const FEW = 60;
const UP = "#789cd6", DOWN = "#e2a53a";

export class LiveView {
  readonly sim = new Simulation();
  settings: Settings = { ...DEFAULT_SETTINGS };
  private ctx: CanvasRenderingContext2D;
  private scene: Scene | null = null;
  private marks: Marks = { problems: new Map(), follows: new Set(), isolated: new Set(), selected: null, focus: [], depth: 1, local: false };
  private x = 0;
  private y = 0;
  private k = 1;
  private w = 1;
  private h = 1;
  private hover: string | null = null;
  private lit = new Set<string>();
  private litLinks: { link: DrawLink; dir: "up" | "down" }[] = [];
  private fade = new Map<string, number>();
  private dim = 0;
  private hubs = new Set<string>();
  private images = new Map<string, HTMLImageElement>();
  private frame = 0;
  /** The camera follows the whole graph until the user takes it. */
  private follow = true;
  private flight: { x: number; y: number; k: number } | null = null;
  /** Times of the last frames, to measure. */
  readonly perf: { gap: number; work: number }[] = [];
  private last = 0;
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(private canvas: HTMLCanvasElement, onPick: (id: string | null) => void) {
    this.ctx = canvas.getContext("2d")!;
    // for the browser checks: a canvas has no element per dot
    Reflect.set(canvas, "liveView", this);
    new ResizeObserver(() => this.resize()).observe(canvas);
    let drag: { px: number; py: number; moved: boolean; node: SimNode | undefined; dx: number; dy: number } | null = null;
    const local = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      return { px: e.clientX - r.left, py: e.clientY - r.top };
    };
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const { px, py } = local(e), node = this.at(px, py);
      drag = { px, py, moved: false, node, dx: node ? node.x - (px - this.x) / this.k : 0, dy: node ? node.y - (py - this.y) / this.k : 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      const { px, py } = local(e);
      if (!drag) return this.setHover(this.at(px, py)?.id ?? null);
      if (!drag.moved && Math.hypot(px - drag.px, py - drag.py) < 4) return;
      drag.moved = true;
      this.follow = false;
      this.flight = null;
      if (drag.node) {
        const n = drag.node;
        n.held = true;
        n.fx = (px - this.x) / this.k + drag.dx;
        n.fy = (py - this.y) / this.k + drag.dy;
        if (this.moving) {
          this.sim.alphaTarget = 0.3;
          this.sim.heat(0.3);
        } else (n.x = n.fx, n.y = n.fy);
        this.setHover(n.id);
      } else {
        this.x += px - drag.px;
        this.y += py - drag.py;
        drag.px = px;
        drag.py = py;
      }
      this.wake();
    });
    const release = () => {
      const n = drag?.node;
      if (n) n.held = false;
      if (n && drag!.moved && !n.pinned) n.fx = n.fy = undefined;
      this.sim.alphaTarget = 0;
      drag = null;
      this.wake();
    };
    canvas.addEventListener("pointerup", (e) => {
      const click = drag && !drag.moved ? drag : null;
      release();
      if (click) onPick(click.node?.id ?? null);
    });
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("pointerleave", () => !drag && this.setHover(null));
    canvas.addEventListener("dblclick", (e) => {
      const { px, py } = local(e), n = this.at(px, py);
      if (!n) return;
      n.pinned = !n.pinned;
      n.fx = n.pinned ? n.x : undefined;
      n.fy = n.pinned ? n.y : undefined;
      if (!n.pinned) this.sim.heat(0.2);
      this.wake();
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const { px, py } = local(e);
      const k = Math.min(6, Math.max(0.05, this.k * Math.exp(-e.deltaY * 0.0015)));
      this.x = px - (px - this.x) * k / this.k;
      this.y = py - (py - this.y) * k / this.k;
      this.k = k;
      this.follow = false;
      this.flight = null;
      this.wake();
    }, { passive: false });
  }

  private get moving(): boolean {
    return this.settings.animate && !this.reduced.matches;
  }

  /** Where a dot is on the screen (for the browser checks). */
  screenOf(id: string): [number, number] | null {
    const n = this.sim.node(id), r = this.canvas.getBoundingClientRect();
    return n ? [r.left + this.x + n.x * this.k, r.top + this.y + n.y * this.k] : null;
  }

  private radius(n: SimNode): number {
    return n.r * this.settings.nodeSize;
  }

  private at(px: number, py: number): SimNode | undefined {
    const x = (px - this.x) / this.k, y = (py - this.y) / this.k;
    let best: SimNode | undefined, bd = Infinity;
    for (const n of this.sim.nodes) {
      const d = Math.hypot(n.x - x, n.y - y) - this.radius(n);
      if (d < bd) (bd = d, best = n);
    }
    return bd * this.k < 6 ? best : undefined;
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width) return;
    const dpr = devicePixelRatio || 1;
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.wake();
  }

  draw(scene: Scene): void {
    // the canvas may just have been shown: its size is needed now
    this.resize();
    const first = !this.scene;
    this.scene = scene;
    this.hover = null;
    const few = scene.nodes.length <= FEW;
    const pull = scene.links.filter((l) => !l.common);
    const degree = new Map<string, number>();
    for (const l of pull) for (const id of [l.from, l.to]) degree.set(id, (degree.get(id) ?? 0) + 1);
    this.hubs = new Set([...degree].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([id]) => id));
    if (this.settings.icons) for (const n of scene.nodes) this.load(scene.icon(n));
    // the forces first: new dots start in the box of their age
    this.applyForces(few);
    this.sim.set(scene.nodes.map((n) => ({ id: n.id, age: n.age, r: scene.radius(n.id) })), scene.links);
    this.sim.alpha = first ? 1 : Math.max(this.sim.alpha, 0.6);
    this.follow = true;
    this.flight = null;
    if (!this.moving) this.sim.settle();
    else if (first) for (let i = 0; i < 40; i++) this.sim.tick();
    this.light();
  }

  private applyForces(few = (this.scene?.nodes.length ?? 0) <= FEW): void {
    const s = this.settings;
    // few dots: more room, their names must not cover each other
    this.sim.forces = {
      centre: s.centre, repel: s.repel * (few ? 3 : 1), link: DEFAULT_FORCES.link, data: s.dataLinks, hidden: s.hiddenLinks, distance: s.distance * (few ? 1.6 : 1),
      groupByAge: s.groupByAge, pad: few ? 34 : 4, aspect: this.w / Math.max(1, this.h),
    };
    this.sim.group();
  }

  /** The sliders moved. */
  set(settings: Settings): void {
    this.settings = settings;
    this.applyForces();
    if (settings.icons) for (const n of this.scene?.nodes ?? []) this.load(this.scene!.icon(n));
    this.sim.heat(0.4);
    if (!this.moving) this.sim.settle();
    this.wake();
  }

  private load(url: string | undefined): void {
    if (!url || this.images.has(url)) return;
    const img = new Image();
    img.onload = () => this.wake();
    img.src = url;
    this.images.set(url, img);
  }

  mark(marks: Marks): void {
    this.marks = marks;
    this.light();
  }

  private setHover(id: string | null): void {
    this.canvas.style.cursor = id ? "pointer" : "grab";
    if (id === this.hover) return;
    this.hover = id;
    this.light();
  }

  /** Lights a node as under the pointer (a chip of the panel); null, or a node not drawn: no more. */
  peek(id: string | null): void {
    this.setHover(id && this.sim.node(id) ? id : null);
  }

  /** What stands out: the hovered node, else the selected one, with its links; else the issue's nodes. */
  private light(): void {
    const m = this.marks, links = this.scene?.links ?? [];
    const centre = this.hover ?? (!m.local && m.selected && this.sim.node(m.selected) ? m.selected : null);
    const lit = new Set<string>(), litLinks: typeof this.litLinks = [];
    if (centre) {
      lit.add(centre);
      const depth = this.hover ? 1 : m.depth;
      for (const dir of ["up", "down"] as const) {
        const seen: Set<string> = new Set([centre]);
        let front = new Set([centre]);
        for (let d = 0; d < depth && front.size; d++) {
          const then = new Set<string>();
          for (const l of links) {
            const [near, far] = dir === "up" ? [l.to, l.from] : [l.from, l.to];
            // hover-only links one step away: beyond, everything would light
            if (!front.has(near) || (l.common && d > 0)) continue;
            litLinks.push({ link: l, dir });
            lit.add(far);
            if (!seen.has(far)) (seen.add(far), then.add(far));
          }
          front = then;
        }
      }
    } else if (!m.local) {
      for (const id of m.focus) lit.add(id);
      for (const l of links) if (lit.has(l.from) && lit.has(l.to)) litLinks.push({ link: l, dir: "down" });
    }
    this.lit = lit;
    this.litLinks = litLinks;
    this.wake();
  }

  private bounds(): { x: number; y: number; k: number } | null {
    const nodes = this.sim.nodes;
    if (!nodes.length) return null;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const n of nodes) (x0 = Math.min(x0, n.x - n.r), x1 = Math.max(x1, n.x + n.r), y0 = Math.min(y0, n.y - n.r), y1 = Math.max(y1, n.y + n.r));
    // the age regions and their titles count too
    for (const r of this.regions()) (x0 = Math.min(x0, r.x), x1 = Math.max(x1, r.x + r.w), y0 = Math.min(y0, r.y - 20), y1 = Math.max(y1, r.y + r.h));
    // room for the names under the dots, and the panels in the corners
    const k = Math.min(1.6, (this.w - 140) / (x1 - x0), (this.h - 100) / (y1 - y0));
    return { x: this.w / 2 - (x0 + x1) / 2 * k, y: this.h / 2 - (y0 + y1) / 2 * k, k };
  }

  /** The titled box around the dots of each age, where they are now. */
  regions(): { age: number; x: number; y: number; w: number; h: number }[] {
    return [...this.sim.cells.keys()].flatMap((age) => {
      const own = this.sim.nodes.filter((n) => n.age === age);
      if (!own.length) return [];
      const x0 = Math.min(...own.map((n) => n.x)) - 40, x1 = Math.max(...own.map((n) => n.x)) + 40;
      const y0 = Math.min(...own.map((n) => n.y)) - 40, y1 = Math.max(...own.map((n) => n.y)) + 40;
      return [{ age, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }];
    });
  }

  fit(): void {
    this.follow = true;
    this.flight = null;
    const b = this.bounds();
    if (b && (!this.moving || !this.sim.awake)) this.flight = b;
    this.wake();
  }

  /** Flies to the first of these nodes. */
  show(ids: string[]): void {
    const n = ids.map((id) => this.sim.node(id)).find((n) => n);
    if (!n) return;
    this.follow = false;
    const k = Math.max(1, Math.min(this.k, 2));
    this.flight = { x: this.w / 2 - n.x * k, y: this.h / 2 - n.y * k, k };
    this.wake();
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  wake(): void {
    if (!this.frame) this.frame = requestAnimationFrame((t) => this.step(t));
  }

  private step(t: number): void {
    this.frame = 0;
    const start = performance.now();
    let again = false;
    if (this.moving && this.sim.awake) {
      this.sim.tick();
      again = this.sim.awake;
    }
    const goal = this.flight ?? (this.follow ? this.bounds() : null);
    if (goal) {
      const e = this.moving ? 0.14 : 1;
      this.x += (goal.x - this.x) * e;
      this.y += (goal.y - this.y) * e;
      this.k += (goal.k - this.k) * e;
      if (Math.abs(goal.x - this.x) + Math.abs(goal.y - this.y) > 0.5 || Math.abs(goal.k - this.k) > 0.002) again = true;
      else if (this.flight) this.flight = null;
    }
    // highlight and entry fade in and out
    const ease = this.moving ? 0.2 : 1;
    const towards = (v: number, to: number) => {
      const next = v + (to - v) * ease;
      if (Math.abs(to - next) < 0.02) return to;
      again = true;
      return next;
    };
    this.dim = towards(this.dim, this.lit.size ? 1 : 0);
    for (const n of this.sim.nodes) this.fade.set(n.id, towards(this.fade.get(n.id) ?? 0, 1));
    this.render();
    this.perf.push({ gap: again && this.last ? t - this.last : 0, work: performance.now() - start });
    if (this.perf.length > 600) this.perf.shift();
    this.last = again ? t : 0;
    if (again) this.wake();
  }

  private render(): void {
    const c = this.ctx, scene = this.scene;
    const dpr = this.canvas.width / this.w;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    if (!scene) return;
    const { sim, settings: s, marks: m } = this;
    const sx = (n: SimNode) => this.x + n.x * this.k, sy = (n: SimNode) => this.y + n.y * this.k;
    const size = (n: SimNode) => Math.max(1.5, this.radius(n) * this.k);
    const dim = this.dim, lit = this.lit;

    // the age regions behind
    const regions = this.regions();
    for (const r of regions) {
      c.globalAlpha = 1;
      c.fillStyle = "rgba(226,165,58,.05)";
      c.strokeStyle = "rgba(226,165,58,.25)";
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(this.x + r.x * this.k, this.y + r.y * this.k, r.w * this.k, r.h * this.k, 90 * this.k);
      c.fill();
      c.stroke();
    }

    // links at rest: thin and faint, fainter still between two ages
    const alpha = Math.max(0.12, Math.min(0.45, 60 / (scene.links.length || 1))) * (1 - 0.9 * dim);
    for (const across of [false, true]) {
      c.beginPath();
      for (const l of scene.links) {
        if (l.common) continue;
        const a = sim.node(l.from), b = sim.node(l.to);
        if (a && b && (sim.cells.size > 0 && a.age !== b.age) === across) (c.moveTo(sx(a), sy(a)), c.lineTo(sx(b), sy(b)));
      }
      c.strokeStyle = "#a8b097";
      c.lineWidth = s.linkWidth;
      c.globalAlpha = across ? alpha * 0.3 : alpha;
      c.stroke();
    }

    // the highlighted links, with arrows and, through hidden nodes, what they carry
    const names: [string, number, number][] = [];
    for (const { link, dir } of this.litLinks) {
      const a = sim.node(link.from), b = sim.node(link.to);
      if (!a || !b) continue;
      const ang = Math.atan2(sy(b) - sy(a), sx(b) - sx(a));
      const ex = sx(b) - Math.cos(ang) * (size(b) + 1), ey = sy(b) - Math.sin(ang) * (size(b) + 1);
      c.globalAlpha = dim;
      c.strokeStyle = c.fillStyle = dir === "up" ? UP : DOWN;
      c.lineWidth = s.linkWidth * 1.6;
      c.beginPath();
      c.moveTo(sx(a), sy(a));
      c.lineTo(ex, ey);
      c.stroke();
      c.beginPath();
      c.moveTo(ex, ey);
      for (const t of [0.45, -0.45]) c.lineTo(ex - Math.cos(ang + t) * 8, ey - Math.sin(ang + t) * 8);
      c.fill();
      if (link.derived && this.hover) names.push([link.via.join(", "), (sx(a) + sx(b)) / 2, (sy(a) + sy(b)) / 2]);
    }

    const shade = (id: string) => (this.fade.get(id) ?? 1) * (lit.has(id) ? 1 : 1 - 0.85 * dim);
    const info = new Map(scene.nodes.map((n) => [n.id, n]));
    for (const n of sim.nodes) {
      const node = info.get(n.id)!;
      const x = sx(n), y = sy(n), r = size(n);
      if (x < -40 || y < -40 || x > this.w + 40 || y > this.h + 40) continue;
      c.globalAlpha = shade(n.id);
      c.fillStyle = TYPE_COLOR[node.type];
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      const url = s.icons && r > 7 ? scene.icon(node) : undefined;
      const img = url ? this.images.get(url) : undefined;
      if (img?.complete && img.naturalWidth) {
        c.fillStyle = "#24281e";
        c.beginPath();
        c.arc(x, y, r - 2, 0, 7);
        c.fill();
        c.drawImage(img, x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5);
      }
      const ring = (color: string, width: number, radius: number, dash: number[] = []) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.setLineDash(dash);
        c.beginPath();
        c.arc(x, y, radius, 0, 7);
        c.stroke();
        c.setLineDash([]);
      };
      if (m.follows.has(n.id) && !m.problems.has(n.id)) ring("#c27a6e", 1.5, r + 2, [3, 3]);
      if (n.id === m.selected || m.focus.includes(n.id)) ring("#ffffff", 2, r + 2);
      if (n.pinned) {
        c.fillStyle = "#fff";
        c.beginPath();
        c.arc(x, y, 2.5, 0, 7);
        c.fill();
      }
    }

    // problems: halo and badge of a constant size, never faded away
    for (const [id, severity] of m.problems) {
      const n = sim.node(id);
      if (!n) continue;
      const x = sx(n), y = sy(n), r = Math.max(size(n) + 5, 11), color = severity === "error" ? "#ff4d3d" : "#ff9d1f";
      c.globalAlpha = 1;
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.stroke();
      c.fillStyle = color;
      c.beginPath();
      c.arc(x + r * 0.72, y - r * 0.72, 7, 0, 7);
      c.fill();
      c.fillStyle = "#1c0d06";
      c.font = "800 11px sans-serif";
      c.textAlign = "center";
      c.fillText(severity === "error" ? "✕" : "!", x + r * 0.72, y - r * 0.72 + 4);
    }

    // names: all when few, else the hubs, then more as one zooms in; written over each other only in a small graph
    const small = scene.nodes.length <= FEW / 2;
    const few = scene.nodes.length <= FEW;
    const zoom = Math.max(0, Math.min(1, (this.k - s.textFade) / 0.4));
    const centre = this.hover ?? m.selected;
    const taken: number[][] = [];
    const text = (value: string, x: number, y: number, alpha: number, force: boolean, bold = false, color = "#f3efe4") => {
      c.font = `${bold ? 700 : 400} 12px "Avenir Next", "Segoe UI", sans-serif`;
      const w = c.measureText(value).width / 2 + 2, box = [x - w, y - 10, x + w, y + 3];
      if (!force && taken.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) return;
      taken.push(box);
      c.globalAlpha = alpha;
      c.textAlign = "center";
      c.lineWidth = 3;
      c.strokeStyle = "#10120d";
      c.strokeText(value, x, y);
      c.fillStyle = color;
      c.fillText(value, x, y);
    };
    const rank = (n: SimNode) => (n.id === centre ? 3 : lit.has(n.id) ? 2 : this.hubs.has(n.id) ? 1 : 0);
    for (const n of [...sim.nodes].sort((a, b) => rank(b) - rank(a) || b.r - a.r)) {
      const on = lit.has(n.id);
      const x = sx(n), y = sy(n) + size(n) + 12;
      if (x < 0 || y < 0 || x > this.w || y > this.h + 10) continue;
      const rest = few ? 1 : Math.max(zoom, this.hubs.has(n.id) && !dim ? 0.9 : 0);
      const alpha = on ? Math.max(rest, dim) : rest * (1 - 0.9 * dim);
      if (alpha < 0.05 || (dim && !on && !few)) continue;
      const label = info.get(n.id)!.label;
      text(label.length > 30 ? label.slice(0, 29) + "…" : label, x, y, alpha, n.id === centre || m.focus.includes(n.id) || (small && !dim), n.id === centre);
    }
    for (const [value, x, y] of names) text(value, x, y, dim, false, false, "#cfc7ae");
    for (const r of regions) {
      const label = scene.regions.find((g) => g.age === r.age)?.label ?? `Age ${r.age}`;
      const short = label.length * 7 < r.w * this.k ? label : label.split(" :")[0];
      text(short, this.x + (r.x + r.w / 2) * this.k, this.y + r.y * this.k - 5, 1, true, true, "#e2a53a");
    }
    c.globalAlpha = 1;
  }
}
