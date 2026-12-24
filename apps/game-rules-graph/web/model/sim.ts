/**
 * The live force simulation of the graph, in the manner of d3-force and Obsidian's graph: links are
 * springs, all dots push each other away (Barnes-Hut), a gentle pull to the centre, no two dots on
 * each other. It cools down and sleeps; heating it wakes it. No random number: the same start gives
 * the same run. Pure, no DOM.
 */
import { linkWeight } from "./derived.ts";
import { type Box, inside, shelve } from "./regions.ts";

export interface SimNode {
  id: string;
  r: number;
  age: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Held here (dragged or pinned). */
  fx?: number;
  fy?: number;
  pinned?: boolean;
  /** Under the hand right now: it goes wherever the pointer goes. */
  held?: boolean;
}

export interface Forces {
  centre: number;
  repel: number;
  link: number;
  /** Weights of the two kinds of links (see linkWeight); 0: no attraction. */
  data: number;
  hidden: number;
  distance: number;
  /** Each age in its own box, in age order; the boxes never touch. */
  groupByAge: boolean;
  /** Width / height of the screen, for the boxes. */
  aspect: number;
  /** Free room around a dot (more when names must be readable). */
  pad: number;
}

export const DEFAULT_FORCES: Forces = { centre: 0.06, repel: 260, link: 0.7, data: 1, hidden: 0.25, distance: 60, groupByAge: false, aspect: 1.4, pad: 4 };

const MIN_ALPHA = 0.001, DECAY = 0.0228, FRICTION = 0.6, THETA2 = 0.81, FAR = 700;

interface Cell {
  x: number;
  y: number;
  size: number;
  mass: number;
  cx: number;
  cy: number;
  kids?: (Cell | undefined)[];
  body?: SimNode[];
}

export class Simulation {
  nodes: SimNode[] = [];
  private byId = new Map<string, SimNode>();
  private links: { a: SimNode; b: SimNode; strength: number; bias: number }[] = [];
  private raw: { a: SimNode; b: SimNode; derived?: boolean; users?: number }[] = [];
  alpha = 0;
  /** Kept above 0 while a node is dragged. */
  alphaTarget = 0;
  forces: Forces = { ...DEFAULT_FORCES };
  /** The box of each age while grouped by age (else empty). */
  cells = new Map<number, Box>();

  /** The springs, from the weights: shared out by the weight each end carries, hubs do not swallow. */
  private weigh(): void {
    const f = this.forces;
    const pulls = this.raw.map((l) => ({ ...l, w: linkWeight(l, f.data, f.hidden) })).filter((l) => l.w > 0);
    const load = new Map<SimNode, number>();
    for (const l of pulls) for (const n of [l.a, l.b]) load.set(n, (load.get(n) ?? 0) + l.w);
    this.links = pulls.map(({ a, b, w }) => ({
      a,
      b,
      strength: w / Math.max(1, Math.min(load.get(a)!, load.get(b)!)),
      bias: load.get(a)! / (load.get(a)! + load.get(b)!),
    }));
  }

  /** The boxes, from how many dots each age has. */
  group(): void {
    this.weigh();
    const count = new Map<number, number>();
    for (const n of this.nodes) count.set(n.age, (count.get(n.age) ?? 0) + 1);
    this.cells.clear();
    if (!this.forces.groupByAge || !count.size) return;
    const ages = [...count.keys()].sort((a, b) => a - b);
    const shape = ages.length > 1 ? 1.2 : this.forces.aspect;
    const sizes = ages.map((age) => {
      const area = count.get(age)! * (22 + this.forces.pad) ** 2 * 2.2;
      return { age, w: Math.max(260, Math.sqrt(area * shape)), h: Math.max(200, Math.sqrt(area / shape)) };
    });
    const boxes = shelve(sizes, this.forces.aspect, 110);
    // around the middle
    const dx = Math.max(...boxes.map((b) => b.x + b.w)) / 2, dy = Math.max(...boxes.map((b) => b.y + b.h)) / 2;
    for (const b of boxes) this.cells.set(b.age, { ...b, x: b.x - dx, y: b.y - dy });
  }

  get awake(): boolean {
    return this.alpha >= MIN_ALPHA || this.alphaTarget >= MIN_ALPHA;
  }

  node(id: string): SimNode | undefined {
    return this.byId.get(id);
  }

  heat(alpha = 0.5): void {
    this.alpha = Math.max(this.alpha, alpha);
  }

  /** New content: the nodes already there stay where they are; a new one starts beside a neighbour. */
  set(nodes: { id: string; r: number; age: number }[], links: { from: string; to: string; derived?: boolean; users?: number }[]): void {
    const old = this.byId;
    this.byId = new Map();
    const fresh: SimNode[] = [];
    this.nodes = nodes.map((n) => {
      const was = old.get(n.id);
      const node: SimNode = was ? Object.assign(was, { r: n.r, age: n.age }) : { ...n, x: 0, y: 0, vx: 0, vy: 0 };
      if (!was) fresh.push(node);
      this.byId.set(n.id, node);
      return node;
    });
    this.raw = [];
    for (const l of links) {
      const a = this.byId.get(l.from), b = this.byId.get(l.to);
      if (a && b && a !== b) this.raw.push({ a, b, derived: l.derived, users: l.users });
    }
    this.weigh();
    const pairs = this.links.map((l) => [l.a, l.b] as const);
    const waiting = new Set(fresh);
    let k = 0;
    for (const n of fresh) {
      const beside = pairs.find(([a, b]) => (a === n && !waiting.has(b)) || (b === n && !waiting.has(a)));
      const angle = ++k * 2.399963;
      if (beside) {
        const m = beside[0] === n ? beside[1] : beside[0];
        n.x = m.x + 30 * Math.cos(angle);
        n.y = m.y + 30 * Math.sin(angle);
        waiting.delete(n);
      } else {
        n.x = 22 * Math.sqrt(k) * Math.cos(angle);
        n.y = 22 * Math.sqrt(k) * Math.sin(angle);
      }
    }
    this.group();
    k = 0;
    for (const n of fresh) {
      const c = this.cells.get(n.age);
      if (!c) continue;
      const angle = ++k * 2.399963, far = 14 * Math.sqrt(k);
      const p = inside(c, { x: c.x + c.w / 2 + far * Math.cos(angle), y: c.y + c.h / 2 + far * Math.sin(angle) }, n.r);
      (n.x = p.x, n.y = p.y);
    }
  }

  /** Runs until asleep, at once (frozen view, reduced motion). */
  settle(limit = 400): void {
    for (let i = 0; i < limit && this.awake; i++) this.tick();
  }

  tick(): void {
    this.alpha += (this.alphaTarget - this.alpha) * DECAY;
    const a = this.alpha, f = this.forces, nodes = this.nodes;
    for (const l of this.links) {
      let x = l.b.x + l.b.vx - l.a.x - l.a.vx, y = l.b.y + l.b.vy - l.a.y - l.a.vy;
      const d = Math.hypot(x, y) || 1;
      // between two ages the spring barely pulls: the sections stay apart
      const across = this.cells.size && l.a.age !== l.b.age ? 0.05 : 1;
      const k = (d - f.distance - l.a.r - l.b.r) / d * a * f.link * l.strength * across;
      x *= k;
      y *= k;
      l.b.vx -= x * l.bias;
      l.b.vy -= y * l.bias;
      l.a.vx += x * (1 - l.bias);
      l.a.vy += y * (1 - l.bias);
    }
    // grouped, the dots of an age only push each other
    const groups = this.cells.size ? [...this.cells.keys()].map((age) => nodes.filter((n) => n.age === age)) : [nodes];
    for (const group of groups) {
      if (!group.length) continue;
      const tree = build(group);
      // in a box, pushing as hard as in the open would pile the dots on its sides
      const push = this.cells.size ? f.repel * 0.3 : f.repel;
      for (let i = 0; i < group.length; i++) repel(tree, group[i], push * a, i);
    }
    for (const n of nodes) {
      const c = this.cells.get(n.age);
      const tx = c ? c.x + c.w / 2 : 0, ty = c ? c.y + c.h / 2 : 0;
      // flatter or taller boxes: the pull follows their shape
      const pull = c ? f.centre * 2 : f.centre, shape = c ? c.w / c.h : 1;
      n.vx += (tx - n.x) * pull / shape * a;
      n.vy += (ty - n.y) * pull * shape * a;
    }
    this.collide();
    for (const n of nodes) {
      const cell = this.cells.get(n.age);
      if (n.fx !== undefined) {
        // pinned: never out of its age (while dragged it follows the pointer, the region growing)
        if (cell && !n.held) ({ x: n.fx, y: n.fy } = inside(cell, { x: n.fx, y: n.fy! }, n.r));
        n.x = n.fx;
        n.y = n.fy!;
        n.vx = n.vy = 0;
        continue;
      }
      n.vx *= FRICTION;
      n.vy *= FRICTION;
      // never faster than this: nothing is flung away
      const v = Math.hypot(n.vx, n.vy);
      if (v > 40) (n.vx *= 40 / v, n.vy *= 40 / v);
      n.x += n.vx;
      n.y += n.vy;
      // brought back into its box, smoothly (the boxes change with the filters)
      if (cell) {
        const p = inside(cell, n, n.r);
        n.x += (p.x - n.x) * 0.3;
        n.y += (p.y - n.y) * 0.3;
        // nearly there when about to sleep: put it in
        if (this.alpha < 0.05) (n.x = p.x, n.y = p.y);
      }
    }
    if (this.alpha < MIN_ALPHA && this.alphaTarget === 0) this.alpha = 0;
  }

  private collide(): void {
    const pad = this.forces.pad;
    let size = 1;
    for (const n of this.nodes) size = Math.max(size, n.r * 2 + pad);
    const grid = new Map<number, SimNode[]>();
    const key = (i: number, j: number) => i * 100003 + j;
    for (const n of this.nodes) {
      const i = Math.floor(n.x / size), j = Math.floor(n.y / size);
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          for (const m of grid.get(key(i + di, j + dj)) ?? []) {
            const min = n.r + m.r + pad;
            let x = n.x - m.x, y = n.y - m.y, d = Math.hypot(x, y);
            if (d >= min) continue;
            if (d < 0.01) (x = 0.1, y = 0.1, d = 0.14);
            const k = (min - d) / d * 0.35;
            n.vx += x * k;
            n.vy += y * k;
            m.vx -= x * k;
            m.vy -= y * k;
          }
        }
      }
      const k = key(i, j);
      (grid.get(k) ?? grid.set(k, []).get(k)!).push(n);
    }
  }
}

function build(nodes: SimNode[]): Cell {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) (x0 = Math.min(x0, n.x), y0 = Math.min(y0, n.y), x1 = Math.max(x1, n.x), y1 = Math.max(y1, n.y));
  const root: Cell = { x: x0, y: y0, size: Math.max(x1 - x0, y1 - y0, 1), mass: 0, cx: 0, cy: 0 };
  for (const n of nodes) insert(root, n, 0);
  return root;
}

function insert(c: Cell, n: SimNode, depth: number): void {
  c.cx = (c.cx * c.mass + n.x) / (c.mass + 1);
  c.cy = (c.cy * c.mass + n.y) / (c.mass + 1);
  c.mass++;
  if (!c.kids) {
    // deep down, dots at the same spot share a leaf
    if (!c.body || depth > 20) return void (c.body ??= []).push(n);
    const body = c.body;
    c.body = undefined;
    c.kids = [];
    for (const m of body) put(c, m, depth);
  }
  put(c, n, depth);
}

function put(c: Cell, n: SimNode, depth: number): void {
  const half = c.size / 2, i = n.x >= c.x + half ? 1 : 0, j = n.y >= c.y + half ? 1 : 0;
  insert(c.kids![j * 2 + i] ??= { x: c.x + i * half, y: c.y + j * half, size: half, mass: 0, cx: 0, cy: 0 }, n, depth + 1);
}

function repel(c: Cell, n: SimNode, strength: number, index: number): void {
  let x = n.x - c.cx, y = n.y - c.cy, d2 = x * x + y * y;
  if (c.kids && c.size * c.size >= THETA2 * d2) {
    for (const k of c.kids) if (k) repel(k, n, strength, index);
    return;
  }
  if (d2 > FAR * FAR) return;
  let mass = c.mass;
  if (c.body?.includes(n)) mass--;
  if (mass <= 0) return;
  if (d2 < 1) (x = Math.cos(index), y = Math.sin(index), d2 = 1);
  const k = strength * mass / Math.max(d2, 100);
  n.vx += x * k;
  n.vy += y * k;
}
