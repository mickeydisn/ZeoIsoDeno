/**
 * The live force simulation of the graph, in the manner of d3-force and Obsidian's graph: links are
 * springs, all dots push each other away (Barnes-Hut), a gentle pull to the centre, no two dots on
 * each other. It cools down and sleeps; heating it wakes it. No random number: the same start gives
 * the same run. Pure, no DOM.
 */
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
}

export interface Forces {
  centre: number;
  repel: number;
  link: number;
  distance: number;
  /** Soft pull of each age to its own side. */
  groupByAge: boolean;
  /** Free room around a dot (more when names must be readable). */
  pad: number;
}

export const DEFAULT_FORCES: Forces = { centre: 0.06, repel: 260, link: 0.7, distance: 60, groupByAge: false, pad: 4 };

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
  alpha = 0;
  /** Kept above 0 while a node is dragged. */
  alphaTarget = 0;
  forces: Forces = { ...DEFAULT_FORCES };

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
  set(nodes: { id: string; r: number; age: number }[], links: { from: string; to: string }[]): void {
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
    const degree = new Map<SimNode, number>(), pairs: [SimNode, SimNode][] = [];
    for (const l of links) {
      const a = this.byId.get(l.from), b = this.byId.get(l.to);
      if (!a || !b || a === b) continue;
      pairs.push([a, b]);
      degree.set(a, (degree.get(a) ?? 0) + 1);
      degree.set(b, (degree.get(b) ?? 0) + 1);
    }
    this.links = pairs.map(([a, b]) => ({
      a,
      b,
      strength: 1 / Math.min(degree.get(a)!, degree.get(b)!),
      bias: degree.get(a)! / (degree.get(a)! + degree.get(b)!),
    }));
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
      const k = (d - f.distance - l.a.r - l.b.r) / d * a * f.link * l.strength;
      x *= k;
      y *= k;
      l.b.vx -= x * l.bias;
      l.b.vy -= y * l.bias;
      l.a.vx += x * (1 - l.bias);
      l.a.vy += y * (1 - l.bias);
    }
    if (nodes.length) {
      const tree = build(nodes);
      for (let i = 0; i < nodes.length; i++) repel(tree, nodes[i], f.repel * a, i);
    }
    const ages = f.groupByAge ? [...new Set(nodes.map((n) => n.age))].sort((x, y) => x - y) : [];
    const ring = 45 * Math.sqrt(nodes.length) + 100;
    for (const n of nodes) {
      let tx = 0, ty = 0, pull = f.centre;
      if (ages.length > 1) {
        const t = ages.indexOf(n.age) / ages.length * Math.PI * 2 - Math.PI / 2;
        tx = ring * Math.cos(t);
        ty = ring * Math.sin(t);
        pull = f.centre + 0.08;
      }
      n.vx += (tx - n.x) * pull * a;
      n.vy += (ty - n.y) * pull * a;
    }
    this.collide();
    for (const n of nodes) {
      if (n.fx !== undefined) {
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
