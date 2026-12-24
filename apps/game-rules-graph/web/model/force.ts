/**
 * The "map" layout: a force simulation with no random number, so the same data gives the same
 * picture. Linked dots pull together, all push apart, each age is pulled to its own region, and a
 * last pass separates the dots that still touch. Pure, no DOM.
 */
export interface Dot {
  id: string;
  age: number;
  r: number;
}
export type Pos = Map<string, { x: number; y: number }>;

export const GAP = 14;

/** `aspect`: width / height of the place it will be drawn in. */
export function forceLayout(dots: Dot[], links: { from: string; to: string }[], aspect = 1.4): Pos {
  const list = [...dots].sort((a, b) => a.age - b.age || (a.id < b.id ? -1 : 1));
  const n = list.length;
  const index = new Map(list.map((d, i) => [d.id, i]));
  const ages = [...new Set(list.map((d) => d.age))];
  // the regions of the ages: in reading order, on a grid of the shape of the screen
  const cols = Math.min(ages.length, Math.max(1, Math.round(Math.sqrt(ages.length * aspect))));
  const count = new Map<number, number>();
  for (const d of list) count.set(d.age, (count.get(d.age) ?? 0) + 1);
  const cell = 95 * Math.sqrt(Math.max(1, ...count.values())) + 220;
  const home = new Map(ages.map((a, i) => [a, { x: (i % cols) * cell, y: Math.floor(i / cols) * cell }]));
  const x = new Float64Array(n), y = new Float64Array(n);
  const rank = new Map<number, number>();
  list.forEach((d, i) => {
    const k = rank.get(d.age) ?? 0;
    rank.set(d.age, k + 1);
    const a = k * 2.399963, radius = 34 * Math.sqrt(k + 0.5);
    x[i] = home.get(d.age)!.x + radius * Math.cos(a);
    y[i] = home.get(d.age)!.y + radius * Math.sin(a);
  });
  const pairs = links.map((l) => [index.get(l.from), index.get(l.to)]).filter((p): p is number[] => p[0] !== undefined && p[1] !== undefined);
  const degree = new Float64Array(n);
  for (const [a, b] of pairs) (degree[a]++, degree[b]++);
  const steps = n > 400 ? 160 : 300;
  const dx = new Float64Array(n), dy = new Float64Array(n);
  // one age: the picture is stretched to the shape of the screen
  const flat = ages.length > 1 ? 1 : Math.max(1, aspect);
  for (let s = 0; s < steps; s++) {
    const heat = 30 * (1 - s / steps) + 1;
    dx.fill(0);
    dy.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const vx = x[i] - x[j], vy = y[i] - y[j], d2 = vx * vx + vy * vy + 0.01;
        if (d2 > 90000) continue;
        const f = 2200 / d2;
        dx[i] += vx * f;
        dy[i] += vy * f;
        dx[j] -= vx * f;
        dy[j] -= vy * f;
      }
    }
    for (const [a, b] of pairs) {
      const vx = x[b] - x[a], vy = y[b] - y[a], d = Math.hypot(vx, vy) || 1;
      // a link between two ages pulls little: the regions stay apart
      const k = (list[a].age === list[b].age ? 0.06 : 0.002) * (d - 90) / d;
      dx[a] += vx * k / Math.sqrt(degree[a]);
      dy[a] += vy * k / Math.sqrt(degree[a]);
      dx[b] -= vx * k / Math.sqrt(degree[b]);
      dy[b] -= vy * k / Math.sqrt(degree[b]);
    }
    for (let i = 0; i < n; i++) {
      const h = home.get(list[i].age)!;
      dx[i] += (h.x - x[i]) * 0.04 / flat;
      dy[i] += (h.y - y[i]) * 0.04 * flat;
      const d = Math.hypot(dx[i], dy[i]);
      const k = d > heat ? heat / d : 1;
      x[i] += dx[i] * k;
      y[i] += dy[i] * k;
    }
  }
  for (let pass = 0; pass < 200; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const min = list[i].r + list[j].r + GAP;
        let vx = x[i] - x[j], vy = y[i] - y[j];
        if (Math.abs(vx) >= min || Math.abs(vy) >= min) continue;
        let d = Math.hypot(vx, vy);
        if (d >= min) continue;
        if (d < 0.01) (vx = Math.cos(i), vy = Math.sin(i), d = 1);
        const push = (min - d) / 2 + 0.1;
        x[i] += vx / d * push;
        y[i] += vy / d * push;
        x[j] -= vx / d * push;
        y[j] -= vy / d * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return new Map(list.map((d, i) => [d.id, { x: x[i], y: y[i] }]));
}
