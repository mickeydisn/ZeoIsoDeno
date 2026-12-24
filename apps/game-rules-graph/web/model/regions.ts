/**
 * The sections by age, for the map and the live graph: one box per age, in age order, left to right
 * then on the next row, never on each other. Inside a box of the map the dots sit on a grid: a column
 * per production step (what is needed first on the left), related dots on neighbouring rows. No random
 * number: the same data gives the same picture. Pure, no DOM.
 */
import { linkWeight } from "./derived.ts";
import { labelWidth } from "./labels.ts";

export interface Box {
  age: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Boxes of these sizes, in the given order, left to right then on the next row. The row width is the
 * one that lets the whole be drawn biggest on a screen of shape `aspect`.
 */
export function shelve(sizes: { age: number; w: number; h: number }[], aspect: number, gap: number, rowGap = gap): Box[] {
  const pack = (width: number) => {
    const out: Box[] = [];
    let x = 0, y = 0, high = 0, wide = 0;
    for (const s of sizes) {
      if (x && x + s.w > width) (x = 0, y += high + rowGap, high = 0);
      out.push({ ...s, x, y });
      wide = Math.max(wide, x + s.w);
      x += s.w + gap;
      high = Math.max(high, s.h);
    }
    return { out, scale: Math.min(aspect / wide, 1 / (y + high)) };
  };
  // every width at which a row can break
  let best = pack(Infinity);
  for (let i = 0; i < sizes.length; i++) {
    for (let j = i, width = -gap; j < sizes.length; j++) {
      const p = pack(width += sizes[j].w + gap);
      if (p.scale > best.scale) best = p;
    }
  }
  return best.out;
}

export interface Dot {
  id: string;
  age: number;
  r: number;
  type: string;
  name: string;
}
export interface Link {
  from: string;
  to: string;
  derived?: boolean;
  users?: number;
}
export type Pos = Map<string, { x: number; y: number }>;
export type Order = "step" | "type" | "name" | "linked";

export interface Region extends Box {
  /** Where the block of the dots without a link is titled. */
  noLink?: { x: number; y: number };
}

/** Room around the grid of a region, the smallest region (for its title), between regions. */
export const PAD = 22, MIN_W = 220, GAP = 28, ROW_GAP = 52;
/** A cell of the grid: room for a dot and its name under it; as wide as the longest name of its age. */
export const CELL = { w: 60, h: 58 };

const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const byType = (a: Dot, b: Dot) => cmp(a.type, b.type) || cmp(a.name, b.name) || cmp(a.id, b.id);
const byName = (a: Dot, b: Dot) => cmp(a.name, b.name) || cmp(a.id, b.id);

/** The production step of each dot: the longest way to it; the dots of a cycle share theirs. */
export function steps(ids: string[], links: Link[]): Map<string, number> {
  const next = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const l of links) if (next.has(l.to)) next.get(l.from)?.push(l.to);
  // Tarjan: the cycles, found last step first
  const index = new Map<string, number>(), low = new Map<string, number>(), stack: string[] = [], group = new Map<string, number>();
  const cycles: string[][] = [];
  const visit = (v: string) => {
    index.set(v, index.size);
    low.set(v, index.get(v)!);
    stack.push(v);
    for (const w of next.get(v)!) {
      if (!index.has(w)) (visit(w), low.set(v, Math.min(low.get(v)!, low.get(w)!)));
      else if (!group.has(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!));
    }
    if (low.get(v) !== index.get(v)) return;
    const own = stack.splice(stack.indexOf(v));
    for (const w of own) group.set(w, cycles.length);
    cycles.push(own);
  };
  for (const id of [...ids].sort()) if (!index.has(id)) visit(id);
  const step = new Array<number>(cycles.length).fill(0);
  for (let c = cycles.length - 1; c >= 0; c--) {
    for (const v of cycles[c]) {
      for (const w of next.get(v)!) if (group.get(w) !== c) step[group.get(w)!] = Math.max(step[group.get(w)!], step[c] + 1);
    }
  }
  return new Map(ids.map((id) => [id, step[group.get(id)!]]));
}

/** How many pairs of links cross, drawn straight. */
export function crossings(pos: Pos, links: Link[]): number {
  const lines = links.flatMap((l) => {
    const a = pos.get(l.from), b = pos.get(l.to);
    return a && b ? [{ l, a, b }] : [];
  });
  type P = { x: number; y: number };
  const side = (a: P, b: P, c: P) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  let n = 0;
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const p = lines[i], q = lines[j];
      if (p.l.from === q.l.from || p.l.to === q.l.to || p.l.from === q.l.to || p.l.to === q.l.from) continue;
      if (side(p.a, p.b, q.a) * side(p.a, p.b, q.b) < 0 && side(q.a, q.b, p.a) * side(q.a, q.b, p.b) < 0) n++;
    }
  }
  return n;
}

/** One age: the grid, in its own coordinates from 0,0. */
function grid(dots: Dot[], links: Link[], untangle: boolean) {
  // "linked": any drawn link, to this age or another
  const used = new Set(links.flatMap((l) => [l.from, l.to]));
  const own = new Set(dots.map((d) => d.id));
  const inner = links.filter((l) => own.has(l.from) && own.has(l.to))
    .sort((a, b) => cmp(a.from, b.from) || cmp(a.to, b.to));
  const linked = dots.filter((d) => used.has(d.id)).sort(byName);
  const alone = dots.filter((d) => !used.has(d.id)).sort(byType);
  const step = steps(linked.map((d) => d.id), inner);
  const cell = Math.max(CELL.w, ...dots.map((d) => labelWidth(d.name))) + 10;
  // a step too tall is split into sub-columns
  const rows = Math.max(5, Math.ceil(Math.sqrt(linked.length * 1.6)));
  const levels = [...new Set(step.values())].sort((a, b) => a - b).map((s) => linked.filter((d) => step.get(d.id) === s).map((d) => d.id));
  const tall = Math.min(rows, Math.max(0, ...levels.map((l) => l.length)));
  const place = (): Pos => {
    const pos: Pos = new Map();
    let col = 0;
    for (const level of levels) {
      for (let i = 0; i < level.length; i += rows, col++) {
        const part = level.slice(i, i + rows);
        part.forEach((id, row) => pos.set(id, { x: (col + 0.5) * cell, y: (Math.floor((tall - part.length) / 2) + row + 0.5) * CELL.h }));
      }
    }
    return pos;
  };
  let pos = place();
  if (untangle) {
    // barycentre sweeps, each level towards what it is linked to; the best picture is kept
    let best = { n: crossings(pos, inner), levels: levels.map((l) => [...l]) };
    for (let sweep = 0; sweep < 24; sweep++) {
      const forward = sweep % 2 === 0;
      for (let k = 0; k < levels.length; k++) {
        const level = levels[forward ? k : levels.length - 1 - k];
        const at = new Map(level.map((id) => {
          let sum = 0, weight = 0;
          for (const l of inner) {
            const other = l.from === id ? l.to : l.to === id ? l.from : null;
            // the first sweeps look back (or ahead) only, the later ones both ways
            if (!other || (sweep < 12 && (forward ? l.to !== id : l.from !== id))) continue;
            const w = linkWeight(l);
            sum += pos.get(other)!.y * w;
            weight += w;
          }
          return [id, weight ? sum / weight : pos.get(id)!.y];
        }));
        level.sort((a, b) => at.get(a)! - at.get(b)!);
        pos = place();
      }
      const n = crossings(pos, inner);
      if (n < best.n) best = { n, levels: levels.map((l) => [...l]) };
    }
    levels.splice(0, levels.length, ...best.levels);
    pos = place();
  }
  const cols = levels.reduce((n, l) => n + Math.ceil(l.length / rows), 0);
  let w = cols * cell, h = tall * CELL.h, noLink: { x: number; y: number } | undefined;
  if (alone.length) {
    const wide = Math.max(cols, Math.ceil(Math.sqrt(alone.length * 2)));
    const top = h ? h + 36 : 24;
    noLink = { x: 0, y: top - 8 };
    alone.forEach((d, i) => pos.set(d.id, { x: (i % wide + 0.5) * cell, y: top + (Math.floor(i / wide) + 0.5) * CELL.h }));
    w = Math.max(w, Math.min(wide, alone.length) * cell);
    h = top + Math.ceil(alone.length / wide) * CELL.h;
  }
  return { pos, w, h, noLink };
}

/**
 * The map: each age on its own grid, then the regions put side by side. Another order than the
 * production step keeps the regions and their places, and fills them row by row in that order.
 */
export function regionLayout(dots: Dot[], links: Link[], aspect: number, order: Order = "step", untangle = true): { pos: Pos; regions: Region[] } {
  const degree = new Map<string, number>();
  for (const l of links) for (const id of [l.from, l.to]) degree.set(id, (degree.get(id) ?? 0) + 1);
  const byLinks = (a: Dot, b: Dot) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) || byName(a, b);
  const ages = [...new Set(dots.map((d) => d.age))].sort((a, b) => a - b);
  const parts = ages.map((age) => {
    const own = dots.filter((d) => d.age === age);
    const part = grid(own, links, untangle);
    if (order !== "step") {
      const places = [...part.pos.values()].sort((a, b) => a.y - b.y || a.x - b.x);
      const sorted = own.sort(order === "type" ? byType : order === "name" ? byName : byLinks);
      part.pos = new Map(sorted.map((d, i) => [d.id, places[i]]));
      part.noLink = undefined;
    }
    const width = Math.max(MIN_W, part.w + PAD * 2);
    return { age, ...part, dx: (width - part.w) / 2, w: width, h: part.h + PAD * 2 };
  });
  const boxes = shelve(parts, aspect, GAP, ROW_GAP);
  const pos: Pos = new Map();
  const regions = parts.map((part, i) => {
    const { age, x, y, w, h } = boxes[i];
    for (const [id, p] of part.pos) pos.set(id, { x: x + part.dx + p.x, y: y + PAD + p.y });
    return { age, x, y, w, h, noLink: part.noLink && { x: x + part.dx + 12, y: y + PAD + part.noLink.y } };
  });
  return { pos, regions };
}

/** A point brought inside a box, `margin` from its sides. */
export const inside = (b: Box, p: { x: number; y: number }, margin: number): { x: number; y: number } => ({
  x: Math.min(b.x + b.w - margin, Math.max(b.x + margin, p.x)),
  y: Math.min(b.y + b.h - margin, Math.max(b.y + margin, p.y)),
});
