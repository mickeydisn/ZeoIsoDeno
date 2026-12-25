/**
 * L'arbre des recherches, sans page : où chaque carte se place (de haut en bas, un bandeau par âge, les
 * prérequis au-dessus), par où passent les liens, et où en est chaque recherche. Il se dessine à partir des
 * données : une recherche de plus dans le fichier de règles, et elle a sa carte.
 */
import { ageOf, ancestorsOf, missingBuilds, parentsOf, waitsAge } from "@iso-engine/game/research.ts";
import { autoText } from "./autoText.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { currentObjective } from "@iso-engine/game/objectives.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Rules, Stack, UnlockDef } from "@iso-engine/game/types.ts";

export { ageOf, ancestorsOf, parentsOf };

export interface TreeNode {
  /** The research, or `frame:build` for a small building that needs no research. */
  id: string;
  age: number;
  /** Grid cell of its top left corner, from the top and the left of the whole tree. */
  row: number;
  col: number;
  /** Width in cells (2 for the big research of a frame). */
  span: number;
  /** The frame it is in (the big research's id). */
  frame?: string;
  /** A plain tile: the building, no research. */
  build?: string;
  /** In a frame: the needed buildings this research opens. */
  opens?: string[];
}

export interface TreeLink {
  from: string;
  to: string;
}

/** A block of cells: a frame (`id` is its big research) or the researches with no link. */
export interface TreeBlock {
  id: string;
  age: number;
  row: number;
  col: number;
  cols: number;
  rows: number;
}

export interface TreeBand {
  age: number;
  /** First row of the band, and how many it has. */
  row: number;
  rows: number;
}

export interface TreeLayout {
  nodes: TreeNode[];
  links: TreeLink[];
  bands: TreeBand[];
  frames: TreeBlock[];
  others: TreeBlock[];
  cols: number;
  rows: number;
}

/** The most cells in one row of a family. */
export const ROW_MAX = 10;

/** The parents to draw: one already implied by a longer way is left out. */
export function directParents(rules: Rules, u: UnlockDef): string[] {
  const parents = parentsOf(rules, u);
  const before = new Map(parents.map((p) => [p, ancestorsOf(rules, unlockOf(rules, p)!)]));
  return parents.filter((p) => !parents.some((q) => q !== p && before.get(q)!.has(p) && !before.get(p)!.has(q)));
}

/** The buildings a research asks for that no research opens: shown on its tile, as no link says them. */
export function looseBuilds(rules: Rules, u: UnlockDef): string[] {
  return (u.needsBuilds ?? []).filter((b) => !rules.unlocks.some((x) => x.effects.builds?.includes(b)));
}

export interface BoxPart {
  build: BuildDef;
  name: string;
  /** The research that opens it, when one does. */
  gate?: UnlockDef;
}

/**
 * What a big research holds, drawn in its frame: the buildings it asks for (`needsBuilds`, in the order of the
 * building's kinds) and the researches it `needs`. It is one that opens a growing building and either asks for the
 * small buildings it is made of, or needs a research of its own age. Undefined for the other researches.
 */
export function boxOf(rules: Rules, u: UnlockDef): { build: BuildDef; parts: BoxPart[]; needs: UnlockDef[] } | undefined {
  const find = (id: string) => rules.builds.find((b) => b.id === id);
  const grown = (u.effects.builds ?? []).map(find).filter((b) => !!b?.grows) as BuildDef[];
  const build = grown.find((b) => b.grows!.kinds.some((k) => k.gives?.work)) ?? grown[0];
  if (!build) return undefined;
  const small = build.grows!.kinds.some((k) => k.gives?.work) && !!u.needsBuilds?.length;
  // one that also opens a needed building is said by that building
  const needs = (u.needs ?? []).map((id) => unlockOf(rules, id)).filter((x) => !!x)
    .filter((x) => !x.effects.builds?.some((b) => u.needsBuilds?.includes(b))) as UnlockDef[];
  if (!small && !needs.some((x) => ageOf(rules, x) === ageOf(rules, u))) return undefined;
  const names = new Map<string, string>();
  for (const k of build.grows!.kinds) {
    // a craft table worked in a growing building counts as the table
    if (k.gives?.work) names.set(find(k.gives.work.build)?.tableOf ?? k.gives.work.build, k.name);
  }
  const order = [...names.keys()];
  const at = (id: string) => order.includes(id) ? order.indexOf(id) : order.length;
  const parts = [...u.needsBuilds ?? []].sort((a, b) => at(a) - at(b)).flatMap((id) => {
    const b = find(id);
    if (!b) return [];
    const gate = rules.unlocks.find((x) => x.effects.builds?.includes(id));
    return [{ build: b, name: names.get(id) ?? b.name, ...(gate ? { gate } : {}) }];
  });
  return { build, parts, needs };
}

/** Why a needed building is not open yet ("": it is). */
export function partWait(s: GameState, part: BoxPart): string {
  if (part.gate && !s.unlocks.includes(part.gate.id)) return `S'ouvre avec la recherche ${part.gate.name}`;
  return !part.gate && part.build.age > s.age ? `S'ouvre à l'âge ${part.build.age}` : "";
}

/** The research to do first on the way to this one (undefined: nothing comes before it). */
export function firstToDo(s: GameState, rules: Rules, u: UnlockDef): UnlockDef | undefined {
  let cur = u;
  const seen = new Set([u.id]);
  for (;;) {
    const next = parentsOf(rules, cur).filter((id) => !s.unlocks.includes(id) && !seen.has(id))
      .map((id) => unlockOf(rules, id)!).sort((a, b) => ageOf(rules, a) - ageOf(rules, b))[0];
    if (!next) return cur === u ? undefined : cur;
    seen.add(next.id);
    cur = next;
  }
}

/** A tile or a whole frame, as the placing sees it. */
interface Unit {
  id: string;
  age: number;
  w: number;
  h: number;
  /** Its tiles, by their cell inside the unit. */
  tiles: (Omit<TreeNode, "age" | "row" | "col"> & { x: number; y: number })[];
  up: Unit[];
  down: Unit[];
  row: number;
  col: number;
}

/** The frame of a big building: its plain tiles, its researches by depth, the big research at the bottom. */
function frameUnit(rules: Rules, u: UnlockDef, age: number, parts: BoxPart[], inner: UnlockDef[]): Unit {
  const plain = parts.filter((p) => !p.gate);
  const depth = (x: UnlockDef, seen = new Set<string>()): number => {
    seen.add(x.id);
    const before = ancestorsOf(rules, x);
    return Math.max(0, ...inner.filter((y) => before.has(y.id) && !seen.has(y.id)).map((y) => depth(y, new Set(seen)) + 1));
  };
  const levels: (BoxPart | UnlockDef)[][] = [];
  for (const x of inner) (levels[depth(x)] ??= []).push(x);
  // the plain tiles stand first, beside the researches that start when there is room
  const wide = plain.length + (levels[0]?.length ?? 0);
  const cols = Math.max(2, wide <= 6 ? (inner.length ? wide : Math.min(3, wide)) : 3);
  const rows: (BoxPart | UnlockDef)[][] = [];
  const first = wide <= cols ? [[...plain, ...(levels[0] ?? [])], ...levels.slice(1)] : [plain, ...levels];
  for (const level of first) {
    for (let i = 0; i < level.length; i += cols) rows.push(level.slice(i, i + cols));
  }
  const tiles: Unit["tiles"] = [];
  rows.forEach((line, y) =>
    line.forEach((t, i) => {
      const x = (cols - line.length) / 2 + i;
      if ("build" in t) tiles.push({ id: `${u.id}:${t.build.id}`, build: t.build.id, frame: u.id, span: 1, x, y });
      else tiles.push({ id: t.id, frame: u.id, opens: parts.filter((p) => p.gate === t).map((p) => p.name), span: 1, x, y });
    })
  );
  tiles.push({ id: u.id, frame: u.id, span: 2, x: (cols - 2) / 2, y: rows.length });
  return { id: u.id, age, w: cols, h: rows.length + 1, tiles, up: [], down: [], row: 0, col: 0 };
}

/** Free cells of a block of rows, `width` cells wide. */
function grid(width: number) {
  const used = new Set<string>();
  const cells = (col: number, u: Unit) => Array.from({ length: u.w * u.h }, (_, i) => `${u.row + Math.floor(i / u.w)}/${col + i % u.w}`);
  return {
    /** The free column nearest to `wish`, or undefined. */
    near(u: Unit, wish: number): number | undefined {
      return Array.from({ length: Math.max(0, width - u.w + 1) }, (_, c) => c).filter((c) => cells(c, u).every((k) => !used.has(k)))
        .sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish) || a - b)[0];
    },
    take(u: Unit) {
      cells(u.col, u).forEach((k) => used.add(k));
    },
  };
}

/** Places one family of linked units in its own rectangle: parents above, children below. */
function placeFamily(family: Unit[]): { w: number; h: number } {
  const order: Unit[] = [], seen = new Set<Unit>();
  const visit = (u: Unit) => {
    if (seen.has(u)) return;
    seen.add(u);
    u.up.forEach(visit);
    order.push(u);
  };
  family.forEach(visit);
  const level = new Map<Unit, number>();
  for (const u of order) level.set(u, Math.max(0, ...u.up.map((p) => (level.get(p) ?? -1) + 1)));
  const sums = new Map<number, number>();
  for (const u of order) sums.set(level.get(u)!, (sums.get(level.get(u)!) ?? 0) + u.w);
  const width = Math.max(...family.map((u) => u.w), Math.min(ROW_MAX, Math.max(...sums.values())));
  const middle = (u: Unit) => u.col + (u.w - 1) / 2;
  const mean = (list: Unit[], or: number) => list.length ? list.reduce((n, x) => n + middle(x), 0) / list.length : or;
  const first = grid(width);
  for (const u of order) {
    u.row = Math.max(0, ...u.up.filter((p) => order.indexOf(p) < order.indexOf(u)).map((p) => p.row + p.h));
    let col: number | undefined;
    while ((col = first.near(u, mean(u.up, (width - u.w) / 2) - (u.w - 1) / 2)) === undefined) u.row++;
    u.col = col;
    first.take(u);
  }
  // the rows stay; the columns move under the parents, then over the children
  for (const side of ["down", "up", "down", "up", "down"] as const) {
    const before = family.map((u) => u.col);
    const g = grid(width);
    const queue = [...family].sort((a, b) => b.w - a.w || (side === "down" ? b.down.length - a.down.length || a.row - b.row : b.row - a.row));
    const ok = queue.every((u) => {
      const ties = side === "down" ? (u.up.length ? u.up : u.down) : (u.down.length ? u.down : u.up);
      const col = g.near(u, mean(ties, middle(u)) - (u.w - 1) / 2);
      if (col === undefined) return false;
      u.col = col;
      g.take(u);
      return true;
    });
    if (!ok) family.forEach((u, i) => u.col = before[i]);
  }
  const left = Math.min(...family.map((u) => u.col));
  family.forEach((u) => u.col -= left);
  return { w: Math.max(...family.map((u) => u.col + u.w)), h: Math.max(...family.map((u) => u.row + u.h)) };
}

/**
 * Places the researches: a band per age. In a band, each family of linked researches is a rectangle with the parents
 * above; a big building is one block holding what it needs; the researches with no link are gathered in a grid at the
 * side. A circle does not hang.
 */
export function layoutTree(rules: Rules): TreeLayout {
  const unlocks = rules.unlocks;
  const age = new Map(unlocks.map((u) => [u.id, ageOf(rules, u)]));
  const taken = new Set<string>();
  const units: Unit[] = [];
  const boxes = unlocks.flatMap((u) => {
    const box = boxOf(rules, u);
    return box ? [{ u, box, inner: [] as UnlockDef[] }] : [];
  });
  // a research goes into one frame: first those that open a needed building, then those a big one needs. A research
  // of another age stays in its band, and a big one keeps its own frame: both are told by a plain link.
  const big = new Set(boxes.map((x) => x.u.id));
  for (const of of [(x: typeof boxes[number]) => x.box.parts.flatMap((p) => p.gate ? [p.gate] : []), (x: typeof boxes[number]) => x.box.needs]) {
    for (const x of boxes) {
      for (const r of of(x)) {
        if (taken.has(r.id) || big.has(r.id) || age.get(r.id) !== age.get(x.u.id)) continue;
        taken.add(r.id);
        x.inner.push(r);
      }
    }
  }
  for (const { u, box, inner } of boxes) units.push(frameUnit(rules, u, age.get(u.id)!, box.parts, inner));
  const inFrame = new Set(units.flatMap((x) => x.tiles.map((t) => t.id)));
  for (const u of unlocks) {
    if (!inFrame.has(u.id)) units.push({ id: u.id, age: age.get(u.id)!, w: 1, h: 1, tiles: [{ id: u.id, span: 1, x: 0, y: 0 }], up: [], down: [], row: 0, col: 0 });
  }
  const unitOf = new Map(units.flatMap((x) => x.tiles.map((t) => [t.id, x] as const)));
  const frameOf = new Map(units.flatMap((x) => x.tiles.map((t) => [t.id, t.frame] as const)));
  const links: TreeLink[] = [];
  const linked = new Set<string>();
  for (const u of unlocks) {
    for (const p of directParents(rules, u)) {
      // the frame says what the big one needs
      if (frameOf.get(p) === u.id) continue;
      links.push({ from: p, to: u.id });
      linked.add(p).add(u.id);
      const a = unitOf.get(p)!, b = unitOf.get(u.id)!;
      // a link that would close a circle is not used to place
      const reaches = (x: Unit, seen = new Set<Unit>()): boolean => x === a || (!seen.has(x) && !!seen.add(x) && x.down.some((y) => reaches(y, seen)));
      if (a !== b && a.age === b.age && !b.up.includes(a) && !reaches(b)) b.up.push(a), a.down.push(b);
    }
  }

  const ages = [...new Set(units.map((u) => u.age))].sort((a, b) => a - b);
  const nodes: TreeNode[] = [], bands: TreeBand[] = [], frames: TreeBlock[] = [], others: TreeBlock[] = [];
  let top = 0, width = 0;
  for (const a of ages) {
    const here = units.filter((u) => u.age === a);
    const alone = here.filter((u) => u.w === 1 && !u.tiles[0].frame && !linked.has(u.id));
    const seen = new Set<Unit>(), families: { units: Unit[]; w: number; h: number; row: number; col: number }[] = [];
    for (const u of here.filter((u) => !alone.includes(u))) {
      if (seen.has(u)) continue;
      const family: Unit[] = [], todo = [u];
      while (todo.length) {
        const x = todo.pop()!;
        if (seen.has(x)) continue;
        seen.add(x);
        family.push(x);
        todo.push(...x.up, ...x.down);
      }
      family.sort((p, q) => units.indexOf(p) - units.indexOf(q));
      families.push({ units: family, ...placeFamily(family), row: 0, col: 0 });
    }
    // the families are packed from the top left, the largest first
    families.sort((p, q) => q.w * q.h - p.w * p.h);
    const room = Math.max(ROW_MAX, ...families.map((f) => f.w));
    const floor = Array<number>(room).fill(0);
    for (const f of families) {
      const spots = Array.from({ length: room - f.w + 1 }, (_, c) => ({ col: c, row: Math.max(...floor.slice(c, c + f.w)) }));
      const at = spots.sort((p, q) => p.row - q.row || p.col - q.col)[0];
      f.row = at.row, f.col = at.col;
      floor.fill(at.row + f.h, at.col, at.col + f.w);
    }
    let w = Math.max(0, ...families.map((f) => f.col + f.w)), h = Math.max(0, ...families.map((f) => f.row + f.h));
    if (alone.length) {
      let cols = h ? Math.ceil(alone.length / h) : Math.min(ROW_MAX, alone.length);
      let col = w, row = 0;
      if (w + cols > ROW_MAX + 2) cols = Math.min(ROW_MAX, alone.length), col = 0, row = h;
      alone.forEach((u, i) => (u.row = row + Math.floor(i / cols), u.col = col + i % cols));
      others.push({ id: `others:${a}`, age: a, row: top + row, col, cols, rows: Math.ceil(alone.length / cols) });
      w = Math.max(w, col + cols), h = Math.max(h, row + Math.ceil(alone.length / cols));
    }
    for (const f of families) f.units.forEach((u) => (u.row += f.row, u.col += f.col));
    for (const u of here) {
      for (const { x, y, ...t } of u.tiles) nodes.push({ ...t, age: a, row: top + u.row + y, col: u.col + x });
      if (u.tiles[0].frame) frames.push({ id: u.id, age: a, row: top + u.row, col: u.col, cols: u.w, rows: u.h });
    }
    bands.push({ age: a, row: top, rows: h });
    top += h;
    width = Math.max(width, w);
  }
  // each band is centred
  for (const b of bands) {
    const mine = nodes.filter((n) => n.age === b.age);
    const shift = (width - Math.max(...mine.map((n) => n.col + n.span))) / 2;
    for (const x of [...mine, ...frames.filter((x) => x.age === b.age), ...others.filter((x) => x.age === b.age)]) x.col += shift;
  }
  return { nodes, links, bands, frames, others, cols: width, rows: top };
}

/** Sizes in pixels: a tile, the gaps around it, and the title strip of a band. */
export interface TreeSizes {
  w: number;
  h: number;
  gx: number;
  gy: number;
  title: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const placed = new Map<string, ReturnType<typeof place>>();

/** The layout in pixels. The ways of the links are found once per layout and sizes: the window draws again often. */
export function placeTree(lay: TreeLayout, z: TreeSizes): ReturnType<typeof place> {
  const key = JSON.stringify([lay.nodes, lay.links, z]);
  let out = placed.get(key);
  if (!out) placed.clear(), placed.set(key, out = place(lay, z));
  return out;
}

function place(lay: TreeLayout, z: TreeSizes) {
  const width = Math.max(1, lay.cols) * (z.w + z.gx) + z.gx;
  const pos = new Map<string, Rect & { row: number }>();
  const bands: { age: number; y: number; height: number }[] = [];
  const tops: number[] = [];
  let y = 0;
  for (const b of lay.bands) {
    const top = y + z.title + z.gy / 2;
    for (let i = 0; i < b.rows; i++) tops[b.row + i] = top + i * (z.h + z.gy);
    const height = z.title + b.rows * (z.h + z.gy);
    bands.push({ age: b.age, y, height });
    y += height + z.gy / 4;
  }
  const left = (col: number) => z.gx + col * (z.w + z.gx);
  for (const n of lay.nodes) pos.set(n.id, { x: left(n.col), y: tops[n.row], w: n.span * (z.w + z.gx) - z.gx, h: z.h, row: n.row });
  const pad = z.gx / 4;
  const block = (b: TreeBlock): Rect & { id: string } => ({ id: b.id, x: left(b.col) - pad, y: tops[b.row] - pad, w: b.cols * (z.w + z.gx) - z.gx + 2 * pad, h: b.rows * (z.h + z.gy) - z.gy + 2 * pad });
  const frames = lay.frames.map(block);
  const height = Math.max(0, y - z.gy / 4);
  const bandOf = (id: string) => lay.bands.findIndex((x) => x.age === lay.nodes.find((n) => n.id === id)!.age);
  const frameOf = new Map(lay.nodes.map((n) => [n.id, n.frame]));
  const ends = lay.links.map(({ from, to }) => {
    const a = pos.get(from)!, b = pos.get(to)!;
    // several links into one tile arrive side by side
    const into = lay.links.filter((l) => l.to === to).sort((p, q) => pos.get(p.from)!.x - pos.get(q.from)!.x);
    const x2 = b.x + b.w / 2 + (into.findIndex((l) => l.from === from) - (into.length - 1) / 2) * 12;
    return { from, to, x1: a.x + a.w / 2, y1: a.y + a.h, x2, y2: b.y, down: b.row > a.row, frames: [frameOf.get(from), frameOf.get(to)], far: Math.abs(bandOf(to) - bandOf(from)) > 1 };
  }).filter((e) => e.down);
  const route = router([...pos.values()], frames, z, width, ends);
  // the short links take their place first
  const paths = [...ends].sort((p, q) => p.y2 - p.y1 - (q.y2 - q.y1) || p.x1 - q.x1).map((e) => ({ from: e.from, to: e.to, far: e.far, d: route(e) }));
  return { width, height, pos, bands, paths, frames, others: lay.others.map(block) };
}

interface LinkEnds {
  from: string;
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** The frames its ends are in: the only ones it may go through. */
  frames: (string | undefined)[];
}

/**
 * Finds the way of each link on a grid of the gaps (shortest path): never through a tile nor a frame that holds none
 * of its ends, never along a border; inside its own frame a way costs more, so it leaves by the nearest free side.
 * Bends, crossings and running over another link cost too.
 */
function router(tiles: Rect[], frames: (Rect & { id: string })[], z: TreeSizes, width: number, ends: LinkEnds[]) {
  const sorted = (list: number[]) => [...new Set(list)].sort((a, b) => a - b);
  const xs = sorted([z.gx / 2, width - z.gx / 2, ...ends.flatMap((e) => [e.x1, e.x2]), ...tiles.flatMap((t) => [t.x - z.gx / 2, t.x + t.w + z.gx / 2])]);
  const ys = sorted([...ends.flatMap((e) => [e.y1, e.y2]), ...tiles.flatMap((t) => [t.y - z.gy / 2, t.y + t.h + z.gy / 2].flatMap((y) => [y - z.gy / 6, y, y + z.gy / 6]))]);
  const W = xs.length, N = W * ys.length;
  const hits = (r: Rect, ax: number, ay: number, bx: number, by: number, mx: number, my: number) =>
    Math.min(ax, bx) < r.x + r.w + mx && Math.max(ax, bx) > r.x - mx && Math.min(ay, by) < r.y + r.h + my && Math.max(ay, by) > r.y - my;
  // the piece of grid from a node to its right (0) or below it (1): null through a tile, else the frames it touches
  const near = z.gx / 8;
  const pieces = [0, 1].map((down) =>
    Array.from({ length: N }, (_, n) => {
      const i = n % W, j = (n - i) / W;
      if (down ? j + 1 >= ys.length : i + 1 >= W) return null;
      const ax = xs[i], ay = ys[j], bx = down ? ax : xs[i + 1], by = down ? ys[j + 1] : ay;
      if (tiles.some((t) => hits(t, ax, ay, bx, by, down ? 3 : 0, down ? 0 : 3))) return null; // nor along its edge
      return frames.filter((f) => hits(f, ax, ay, bx, by, near, near)).map((f) => {
        const along = down ? Math.min(Math.abs(ax - f.x), Math.abs(ax - f.x - f.w)) < near : Math.min(Math.abs(ay - f.y), Math.abs(ay - f.y - f.h)) < near;
        return { id: f.id, along };
      });
    })
  );
  const used = [new Map<number, LinkEnds[]>(), new Map<number, LinkEnds[]>()];
  const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  return (e: LinkEnds): string => {
    const start = ys.indexOf(e.y1) * W + xs.indexOf(e.x1), goal = ys.indexOf(e.y2) * W + xs.indexOf(e.x2);
    // a state is a node and the way it was entered (1: going down)
    const cost = new Float64Array(N * 4).fill(Infinity), back = new Int32Array(N * 4).fill(-1);
    const heap: [number, number][] = [];
    const push = (c: number, state: number) => {
      let k = heap.push([c, state]) - 1;
      for (let p = (k - 1) >> 1; k && heap[p][0] > c; k = p, p = (k - 1) >> 1) heap[k] = heap[p], heap[p] = [c, state];
    };
    const pop = () => {
      const top = heap[0], last = heap.pop()!;
      for (let k = 0; heap.length;) {
        let c = 2 * k + 1;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (c >= heap.length || heap[c][0] >= last[0]) {
          heap[k] = last;
          break;
        }
        heap[k] = heap[c], k = c;
      }
      return top;
    };
    cost[start * 4 + 1] = 0;
    push(0, start * 4 + 1);
    const end = goal * 4 + 1;
    while (heap.length) {
      const [c, state] = pop();
      if (state === end) break;
      if (c > cost[state]) continue;
      const n = state >> 2, way = state & 3, i = n % W, j = (n - i) / W;
      STEP.forEach(([dx, dy], next) => {
        if (next === (way + 2) % 4 || i + dx < 0 || i + dx >= W || j + dy < 0 || j + dy >= ys.length) return;
        const m = n + dx + dy * W, down = dy ? 1 : 0, at = Math.min(n, m), touched = pieces[down][at];
        if (!touched || touched.some((f) => f.along || !e.frames.includes(f.id))) return;
        const length = Math.abs(xs[i + dx] - xs[i]) + Math.abs(ys[j + dy] - ys[j]);
        let price = length * (touched.length ? 4 : 1) + (next === way ? 0 : 30);
        const strangers = (list?: LinkEnds[]) => !!list?.some((o) => o.from !== e.from && o.to !== e.to);
        if (strangers(used[down].get(at))) price += length * 3 + 20;
        // another link goes across the node
        if (strangers(used[1 - down].get(m))) price += 40;
        const to = m * 4 + next;
        if (c + price < cost[to]) cost[to] = c + price, back[to] = state, push(c + price, to);
      });
    }
    const way: number[] = [];
    for (let at = end; at >= 0; at = back[at]) way.unshift(at >> 2);
    for (let k = 1; k < way.length; k++) {
      const at = Math.min(way[k - 1], way[k]), down = Math.abs(way[k] - way[k - 1]) === 1 ? 0 : 1;
      (used[down].get(at) ?? used[down].set(at, []).get(at)!).push(e);
    }
    let d = `M${e.x1},${e.y1}`;
    for (let k = 1; k < way.length; k++) {
      const p = way[k - 1], q = way[k], r = way[k + 1];
      const vertical = p % W === q % W;
      // only the corners and the end are written
      if (r !== undefined && (q % W === r % W) === vertical) continue;
      d += vertical ? ` V${ys[(q - q % W) / W]}` : ` H${xs[q % W]}`;
    }
    return d;
  };
}

// ---------- où en est une recherche ----------

export type CardKind = "known" | "running" | "possible" | "blocked";

export interface CardStatus {
  kind: CardKind;
  /** Pourquoi elle est bloquée, ou pourquoi on ne peut pas la lancer maintenant ("" : rien). */
  reason: string;
  /** Ce qui manque dans le sac : { id, n } avec n = ce qu'il faut encore. */
  missing: Stack[];
  /** Ce qu'on a de chaque pièce du coût : le tableau suit `cost`. */
  have: number[];
  /** On peut la lancer maintenant. */
  canStart: boolean;
  /** Avancement de 0 à 1 (1 si découverte). */
  progress: number;
}

/** Où en est une recherche. Les textes viennent de `say` (le fichier de règles). */
export function cardStatus(
  s: GameState,
  rules: Rules,
  u: UnlockDef,
  say: (code: string, vars?: Record<string, string | number>) => string,
): CardStatus {
  const have = u.cost.map((c) => count(s.inventory, c.id));
  const run = s.research?.unlock === u.id ? s.research : null;
  const fedOf = run?.fed ?? s.kept?.[u.id] ?? {}; // a research put aside keeps its pieces
  // les pièces déjà données à une recherche en cours ne manquent plus
  const missing = u.cost
    .map((c, i) => ({ id: c.id, n: Math.max(0, c.n - (fedOf[c.id] ?? 0) - have[i]) }))
    .filter((m) => m.n > 0);
  if (s.unlocks.includes(u.id)) return { kind: "known", reason: "", missing: [], have, canStart: false, progress: 1 };
  if (run) {
    const done = u.cost.reduce((n, c) => n + (run.fed[c.id] ?? 0), 0), need = u.cost.reduce((n, c) => n + c.n, 0);
    return { kind: "running", reason: "", missing, have, canStart: false, progress: need ? Math.min(1, (done + Math.min(1, run.acc)) / need) : 1 };
  }
  // the same rule as the engine (research.ts)
  const later = waitsAge(s, rules, u);
  if (later) return { kind: "blocked", reason: say("ui_opens_age", { n: later }), missing, have, canStart: false, progress: 0 };
  // a production milestone comes by itself: never a button
  if (u.auto) return { kind: "blocked", reason: autoText(u, s, rules), missing: [], have, canStart: false, progress: 0 };
  const first = (u.needs ?? []).find((n) => !s.unlocks.includes(n) && unlockOf(rules, n));
  if (first) {
    return { kind: "blocked", reason: say("needs_first", { name: u.name, need: unlockOf(rules, first)!.name }), missing, have, canStart: false, progress: 0 };
  }
  const lack = missingBuilds(s, rules, u);
  if (lack.length && boxOf(rules, u)) return { kind: "blocked", reason: say("ui_all_green"), missing, have, canStart: false, progress: 0 };
  if (lack.length) {
    const need = lack.map((id) => rules.builds.find((b) => b.id === id)?.name ?? id).join(", ");
    return { kind: "blocked", reason: say("needs_first", { name: u.name, need }), missing, have, canStart: false, progress: 0 };
  }
  return { kind: "possible", reason: "", missing, have, canStart: true, progress: 0 };
}

/** Ce que la recherche débloque, en phrases courtes (les bâtiments par leur nom). */
export function unlockedBy(rules: Rules, u: UnlockDef): string[] {
  const e = u.effects as Record<string, unknown>;
  const out: string[] = [];
  for (const b of (e.builds as string[] | undefined) ?? []) out.push(rules.builds.find((x) => x.id === b)?.name ?? b);
  if (typeof e.carry === "number") out.push(`Porteurs : ${e.carry} pièces`);
  if (typeof e.bag === "number") out.push(`Sac : ${e.bag} cases`);
  if (typeof e.walk === "number") out.push(`Marche : +${Math.round(e.walk * 100)} %`);
  if (typeof e.posts === "number") out.push(`Postes : +${Math.round(e.posts * 100)} %`);
  if (typeof e.bridge === "number") out.push(`Pont : ${e.bridge} bois/case`);
  if (Array.isArray(e.ores)) for (const id of e.ores as string[]) out.push(`Récolte : ${rules.items.find((i) => i.id === id)?.name ?? id}`);
  if (typeof e.houses === "number") out.push(`Logis : +${e.houses} place`);
  if (typeof e.bridgeMax === "number") out.push(`Pont : ${e.bridgeMax} cases`);
  if (typeof e.builders === "number") out.push("Bâtisseurs ×2");
  if (e.stamp) out.push("Copier un quartier");
  if (e.fed) out.push(`Nourri : +${Math.round((e.fed as { bonus: number }).bonus * 100)} % de vitesse`);
  // un effet que cette fenêtre ne connaît pas encore : on le montre quand même
  for (const [k, v] of Object.entries(e)) {
    if (!["builds", "carry", "bag", "walk", "posts", "bridge", "ores", "houses", "bridgeMax", "builders", "stamp", "fed"].includes(k)) out.push(`${k} : ${JSON.stringify(v)}`);
  }
  return out;
}

/**
 * The one research to show first: the running one, else the one the quest asks for, else the cheapest one of the
 * current age (one the bag can pay first), else an older one. A research of a later age is never shown first.
 */
export function nextUseful(s: GameState, rules: Rules, say: (code: string, vars?: Record<string, string | number>) => string): UnlockDef | undefined {
  const quest = rules.objectives?.length ? currentObjective(s, rules, "minute")?.when : undefined;
  const all = rules.unlocks.map((u) => ({ u, st: cardStatus(s, rules, u, say), age: ageOf(rules, u), price: u.cost.reduce((n, c) => n + c.n, 0) }))
    .filter((x) => !(x.age > s.age));
  const score = (x: (typeof all)[number]) =>
    x.st.kind === "running" ? 3 : x.st.kind === "possible" ? (quest?.type === "unlocked" && quest.unlock === x.u.id ? 2 : 1) : 0;
  return all.sort((a, b) => score(b) - score(a) || b.age - a.age || Number(!!a.st.missing.length) - Number(!!b.st.missing.length) || a.price - b.price)[0]?.u;
}

/** Les recherches qui s'ouvrent après celle-ci. */
export function opensNext(rules: Rules, id: string): UnlockDef[] {
  return rules.unlocks.filter((u) => parentsOf(rules, u).includes(id));
}

/** Avancement de la recherche en cours (de 0 à 1) et son nom, ou null. */
export function runningProgress(s: GameState, rules: Rules): { id: string; name: string; progress: number; fed: number; need: number } | null {
  const run = s.research, u = run && unlockOf(rules, run.unlock);
  if (!run || !u) return null;
  const fed = u.cost.reduce((n, c) => n + (run.fed[c.id] ?? 0), 0), need = u.cost.reduce((n, c) => n + c.n, 0);
  return { id: u.id, name: u.name, progress: need ? Math.min(1, (fed + Math.min(1, run.acc)) / need) : 1, fed, need };
}

export { nameOf };
