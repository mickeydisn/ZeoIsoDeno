/** The pieces of the tree (frames and lone researches) and where they stand in an age band. Pure. */
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { type BoxPart, directParents } from "./treeBoxes.ts";
import type { TreeNode } from "./researchTree.ts";

export interface Unit {
  id: string;
  age: number;
  w: number;
  h: number;
  tiles: (Omit<TreeNode, "age" | "row" | "col"> & { x: number; y: number })[];
  up: Unit[];
  down: Unit[];
  row: number;
  col: number;
}

/** A big building's frame: researches by dependency at the top, plain tiles packed, the big one at the bottom. */
export function frameUnit(rules: Rules, u: UnlockDef, age: number, parts: BoxPart[], inner: UnlockDef[]): Unit {
  const plain = parts.filter((p) => !p.gate);
  const ids = new Set(inner.map((x) => x.id));
  const up = new Map(inner.map((x) => [x.id, directParents(rules, x).filter((p) => ids.has(p))]));
  const depth = new Map<string, number>();
  const depthOf = (id: string, path = new Set<string>()): number => {
    if (depth.has(id)) return depth.get(id)!;
    path.add(id);
    const d = Math.max(0, ...up.get(id)!.filter((p) => !path.has(p)).map((p) => depthOf(p, path) + 1));
    path.delete(id);
    depth.set(id, d);
    return d;
  };
  inner.forEach((x) => depthOf(x.id));
  // linked researches stand side by side
  const group = new Map<string, number>();
  const join = (id: string, g: number) => {
    if (group.has(id)) return;
    group.set(id, g);
    for (const x of inner) if (up.get(x.id)!.includes(id)) join(x.id, g);
    up.get(id)!.forEach((p) => join(p, g));
  };
  inner.forEach((x, i) => join(x.id, i));
  const levels: string[][] = Array.from({ length: inner.length ? Math.max(...depth.values()) + 1 : 0 }, () => []);
  for (const x of inner) levels[depth.get(x.id)!].push(x.id);
  const wide = Math.max(0, ...levels.map((l) => l.length));
  const at = new Map<string, number>();
  levels.forEach((level, d) => {
    if (!d) return level.sort((a, b) => group.get(a)! - group.get(b)!).forEach((id, i) => at.set(id, i));
    const wish = new Map(level.map((id) => [id, up.get(id)!.reduce((n, p) => n + at.get(p)!, 0) / up.get(id)!.length]));
    level.sort((a, b) => wish.get(a)! - wish.get(b)!);
    level.forEach((id, i) => at.set(id, Math.max(Math.round(wish.get(id)! * 2) / 2, i ? at.get(level[i - 1])! + 1 : 0)));
    for (let i = level.length - 1; i >= 0; i--) at.set(level[i], Math.min(at.get(level[i])!, i < level.length - 1 ? at.get(level[i + 1])! - 1 : wide - 1));
  });
  // where the plain tiles go: beside the researches, or in rows under them
  const shapes: { cols: number; rows: number; beside: number }[] = [];
  for (let n = 1; n <= 8; n++) {
    if (wide && plain.length && wide + n <= 8) shapes.push({ beside: n, cols: wide + n, rows: Math.max(levels.length, Math.ceil(plain.length / n)) });
    const cols = Math.max(2, wide, n);
    shapes.push({ beside: 0, cols, rows: levels.length + Math.ceil(plain.length / cols) });
  }
  const size = (s: typeof shapes[number]) => s.cols * (s.rows + 1) + 3 * s.rows;
  const shape = shapes.sort((a, b) => size(a) - size(b) || a.rows - b.rows || a.cols - b.cols)[0];
  const cols = shape.cols, tiles: Unit["tiles"] = [];
  const left = (cols - wide - shape.beside) / 2;
  plain.forEach((p, i) => {
    const across = shape.beside || cols, line = shape.beside || Math.min(cols, plain.length - Math.floor(i / cols) * cols);
    const x = shape.beside ? left + wide + i % across : (cols - line) / 2 + i % across;
    tiles.push({ id: `${u.id}:${p.build.id}`, build: p.build.id, frame: u.id, span: 1, x, y: (shape.beside ? 0 : levels.length) + Math.floor(i / across) });
  });
  for (const x of inner) tiles.push({ id: x.id, frame: u.id, opens: parts.filter((p) => p.gate === x).map((p) => p.name), span: 1, x: left + at.get(x.id)!, y: depth.get(x.id)! });
  tiles.push({ id: u.id, frame: u.id, span: 2, x: (cols - 2) / 2, y: shape.rows });
  return { id: u.id, age, w: cols, h: shape.rows + 1, tiles, up: [], down: [], row: 0, col: 0 };
}

/** A link between two units of a band, with the cells of its tiles inside them. */
interface Tie {
  a: Unit;
  b: Unit;
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export const GAP = 0.5;

/** A research that brings something out of the ground, the water or the wild: it goes in the top zone. */
export function gathers(rules: Rules, u: UnlockDef): boolean {
  return !!u.effects.ores?.length || (u.effects.builds ?? []).some((id) => {
    const b = rules.builds.find((x) => x.id === id);
    return !!b && (!!b.extractor || !!b.planter || b.role === "post" || (!!b.workshop && !b.workshop.in?.length));
  });
}

/** An order of the units, each after its parents among them: `pick` chooses among those that are ready. */
function ordered(units: Unit[], pick: (ready: Unit[]) => Unit): Unit[] {
  const out: Unit[] = [], left = new Set(units);
  while (left.size) {
    const ready = [...left].filter((u) => u.up.every((p) => !left.has(p)));
    const u = pick(ready.length ? ready : [...left]);
    out.push(u);
    left.delete(u);
  }
  return out;
}

/** Order of the frames and of the harvest row that keeps links short, drawn from a fixed seed. */
export function arrangeMain(top: Unit[], frames: Unit[], ties: Tie[]) {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const own = new Set(top);
  const downward = ties.filter((t) => own.has(t.a) && !own.has(t.b)), along = ties.filter((t) => own.has(t.a) && own.has(t.b));
  let best = Infinity, keep: [Unit, number][] = [];
  for (let n = 0; n < 600; n++) {
    let col = 0;
    for (const f of n ? ordered(frames, (r) => r[Math.floor(random() * r.length)]) : frames) f.col = col, col += f.w;
    let next = 0;
    for (const u of ordered(top, (r) => n ? r[Math.floor(random() * r.length)] : r[0])) {
      const under = downward.filter((t) => t.a === u).map((t) => t.b.col + t.bx);
      u.col = Math.max(next, under.length ? Math.round(under.reduce((a, b) => a + b, 0) / under.length) : next);
      next = u.col + 1;
    }
    let cost = 0.5 * Math.max(col, next);
    for (const t of downward) cost += Math.abs(t.a.col - t.b.col - t.bx);
    for (const t of along) cost += 3 * Math.abs(t.b.col - t.a.col - 1) + (t.b.col < t.a.col ? 10 : 0);
    if (cost < best) best = cost, keep = [...top, ...frames].map((u) => [u, u.col]);
  }
  for (const [u, col] of keep) u.col = col;
}

/** Between two rows of a family at the side, in rows: the branches of one parent stand apart. */
const STEP = 1.25;

/** Each family of linked researches, left to right, families side by side. Returns width and height in cells. */
export function arrangeSide(side: Unit[]): { w: number; h: number } {
  const own = new Set(side), seen = new Set<Unit>(), families: { units: Unit[]; w: number; h: number }[] = [];
  for (const first of side) {
    if (seen.has(first)) continue;
    const family: Unit[] = [], todo = [first];
    while (todo.length) {
      const x = todo.pop()!;
      if (seen.has(x) || !own.has(x)) continue;
      seen.add(x);
      family.push(x);
      todo.push(...x.up, ...x.down);
    }
    family.sort((a, b) => side.indexOf(a) - side.indexOf(b));
    const depth = new Map<Unit, number>(), under = new Map<Unit, Unit>();
    for (const u of ordered(family, (r) => r[0])) {
      // it follows the deepest of its parents
      const from = u.up.filter((p) => depth.has(p)).sort((a, b) => depth.get(b)! - depth.get(a)!)[0];
      depth.set(u, from ? depth.get(from)! + 1 : 0);
      if (from) under.set(u, from);
    }
    let row = 0;
    // the smaller branches first: their lines stay short
    const size = (u: Unit): number => 1 + family.filter((k) => under.get(k) === u).reduce((n, k) => n + size(k), 0);
    const set = (u: Unit) => {
      u.col = depth.get(u)!, u.row = row * STEP;
      family.filter((k) => under.get(k) === u).sort((a, b) => size(a) - size(b)).forEach((k, i) => (i && row++, set(k)));
    };
    family.filter((u) => !under.has(u)).forEach((u, i) => (i && row++, set(u)));
    families.push({ units: family, w: Math.max(...family.map((u) => u.col)) + 1, h: row * STEP + 1 });
  }
  families.sort((a, b) => b.h - a.h || b.w - a.w);
  const pack = (room: number) => {
    let col = 0, row = 0, tall = 0, w = 0;
    const at = families.map((f) => {
      if (col && col + f.w > room) row += tall + GAP, col = 0, tall = 0;
      const p = { col, row };
      col += f.w, w = Math.max(w, col), col++, tall = Math.max(tall, f.h);
      return p;
    });
    return { at, w, h: row + tall };
  };
  // across rather than down: a few side by side at the least
  let room = Math.max(Math.min(5, families.reduce((n, f) => n + f.w + 1, 0)), ...families.map((f) => f.w));
  const most = families.reduce((n, f) => n + f.w + 1, 0);
  // no higher than the tallest family and one row of lone researches under the others
  const tallest = Math.max(0, ...families.map((f) => f.h)), limit = tallest > 1 ? tallest + GAP + 1 : 1;
  while (pack(room).h > limit && room < most) room++;
  const packed = pack(room);
  families.forEach((f, i) => f.units.forEach((u) => (u.col += packed.at[i].col, u.row += packed.at[i].row)));
  return families.length ? { w: packed.w, h: packed.h } : { w: 0, h: 0 };
}
