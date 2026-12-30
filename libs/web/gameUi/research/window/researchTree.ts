/**
 * L'arbre des recherches, sans page : où chaque carte se place (de haut en bas, un bandeau par âge, les
 * prérequis au-dessus), par où passent les liens, et où en est chaque recherche. Il se dessine à partir des
 * données : une recherche de plus dans le fichier de règles, et elle a sa carte.
 */
import { ageOf, ancestorsOf, missingBuilds, parentsOf, waitsAge, waitsStage } from "@iso-engine/game/research/research.ts";
import { autoText } from "../../messages/autoText.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { currentObjective } from "@iso-engine/game/goals/objectives.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules/lookup.ts";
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

/** The parents to draw: one already implied by a longer way is left out. */
export function directParents(rules: Rules, u: UnlockDef): string[] {
  const parents = parentsOf(rules, u);
  const before = new Map(parents.map((p) => [p, ancestorsOf(rules, unlockOf(rules, p)!)]));
  return parents.filter((p) => !parents.some((q) => q !== p && before.get(q)!.has(p) && !before.get(p)!.has(q)));
}

export interface BoxPart {
  build: BuildDef;
  name: string;
  /** The research that opens it, when one does. */
  gate?: UnlockDef;
}

/** What a big research holds: its building, the small ones it is made of, what it needs, and what is only of its group. */
export interface Box {
  build: BuildDef;
  parts: BoxPart[];
  needs: UnlockDef[];
  /** Researches of its frame it does not ask for (`group`); one that opens a part is said by that part. */
  group: UnlockDef[];
}

/** A big research whose frame is a choice: nothing in it is asked for, or one workshop only. */
export const isGroup = (u: UnlockDef): boolean => !!u.needsAny || !!u.group?.length;

/**
 * What a big research holds, drawn in its frame: the buildings it is made of (`needsBuilds`, in the order of the
 * building's kinds), the researches of its `group` and those it `needs`. It is one that opens a growing building and
 * either names the small buildings it is made of, or holds a research of its own age. Undefined for the other researches.
 */
export function boxOf(rules: Rules, u: UnlockDef): Box | undefined {
  const find = (id: string) => rules.builds.find((b) => b.id === id);
  const grown = (u.effects.builds ?? []).map(find).filter((b) => !!b?.grows) as BuildDef[];
  const build = grown.find((b) => b.grows!.kinds.some((k) => k.gives?.work)) ?? grown[0];
  if (!build) return undefined;
  const small = build.grows!.kinds.some((k) => k.gives?.work) && !!u.needsBuilds?.length;
  // one that also opens a needed building is said by that building
  const said = (ids?: string[]) => (ids ?? []).map((id) => unlockOf(rules, id)).filter((x) => !!x && !x.effects.builds?.some((b) => u.needsBuilds?.includes(b))) as UnlockDef[];
  // the knowledge of the age comes before everything in it: no quarter holds it
  const lore = (x: UnlockDef) => ageOf(rules, x) === ageOf(rules, u) && !!x.effects.builds?.some((b) => find(b)?.grows?.config.startsWith("grow_research"));
  const needs = said(u.needs).filter((x) => !lore(x)), group = said(u.group);
  // else a research of its age must stand in it: one it needs, or one that opens a building it asks for
  const gates = (u.needsBuilds ?? []).flatMap((id) => rules.unlocks.filter((x) => x.effects.builds?.includes(id)));
  if (!small && ![...group, ...needs, ...gates].some((x) => ageOf(rules, x) === ageOf(rules, u))) return undefined;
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
  return { build, parts, needs, group };
}

/** Is one workshop still to be researched before the group opens? (none of them is there from the start) */
export const asksOne = (u: UnlockDef, box: Box): boolean => !!u.needsAny && box.parts.length > 0 && box.parts.every((p) => p.gate && !p.gate.start);

/**
 * What a tile is in the frame of a group, undefined elsewhere: the big research itself ("one": it asks for one
 * workshop, "free": for nothing of the frame), a research it does need ("must"), or a choice ("any").
 */
export function frameRole(rules: Rules, n: Pick<TreeNode, "id" | "frame" | "build">): "one" | "free" | "must" | "any" | undefined {
  const u = n.frame ? unlockOf(rules, n.frame) : undefined, box = u && isGroup(u) ? boxOf(rules, u) : undefined;
  if (!u || !box) return undefined;
  if (n.id === u.id) return asksOne(u, box) ? "one" : "free";
  return !n.build && box.needs.some((x) => x.id === n.id) ? "must" : "any";
}

/** The pieces of growing buildings a research opens, by building. */
export function piecesOf(rules: Rules, u: UnlockDef): string[] {
  return rules.builds.filter((b) => b.grows && !b.hidden).flatMap((b) => {
    const names = b.grows!.kinds.filter((k) => k.unlock === u.id).map((k) => k.name);
    return names.length ? [`${b.name} : ${names.join(", ")}`] : [];
  });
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

/**
 * The frame of a big building: its researches at the top, by dependency (a child right under its parents, so a link
 * never leaves the frame; a parent outside enters from just above), the plain tiles packed beside or under them, the
 * big research at the bottom; as few cells as it can.
 */
function frameUnit(rules: Rules, u: UnlockDef, age: number, parts: BoxPart[], inner: UnlockDef[]): Unit {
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
  // wide rather than high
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

/** The gap between two zones, and between two rows of families at the side, in rows. */
const GAP = 0.5;

/** A research that brings something out of the ground, the water or the wild: it goes in the top zone. */
function gathers(rules: Rules, u: UnlockDef): boolean {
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

/**
 * The harvest row and the frames under it: the order of the frames and of the row that keeps the links short, each
 * research of the row standing over its child in a frame when it can. The orders are drawn from a fixed seed.
 */
function arrangeMain(top: Unit[], frames: Unit[], ties: Tie[]) {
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

/**
 * The side zone: each family of linked researches read from left to right, a child in the column after its parent, its
 * further branches on rows below. The families are set side by side: across rather than down. Gives the zone's width and height, in cells.
 */
function arrangeSide(side: Unit[]): { w: number; h: number } {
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

const laid = new WeakMap<Rules, TreeLayout>();

/**
 * Places the researches: a band per age, the ages from top to bottom. In a band, three zones: the harvest researches
 * in a row on top, the big buildings' frames side by side under it, the upgrades and lone buildings to the right.
 * A band is as wide as it needs. A circle does not hang. Found once per rules.
 */
export function layoutTree(rules: Rules): TreeLayout {
  let out = laid.get(rules);
  if (!out) laid.set(rules, out = lay(rules));
  return out;
}

function lay(rules: Rules): TreeLayout {
  const unlocks = rules.unlocks;
  const age = new Map(unlocks.map((u) => [u.id, ageOf(rules, u)]));
  const taken = new Set<string>();
  const units: Unit[] = [];
  const boxes = unlocks.flatMap((u) => {
    const box = boxOf(rules, u);
    return box ? [{ u, box, inner: [] as UnlockDef[] }] : [];
  });
  // a research goes into one frame: first those that open a needed building or are of the group, then those a big one needs. A research
  // of another age stays in its band, a big one keeps its own frame, and what is gathered its row on top: a plain link
  // tells these.
  const big = new Set(boxes.map((x) => x.u.id));
  for (const of of [(x: typeof boxes[number]) => [...x.box.parts.flatMap((p) => p.gate ? [p.gate] : []), ...x.box.group.filter((r) => !gathers(rules, r) || !!r.effects.builds?.some((b) => x.box.build.grows!.kinds.some((k) => k.gives?.work?.build === b)))], (x: typeof boxes[number]) => x.box.needs.filter((r) => !gathers(rules, r))]) {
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
    // three zones: what is gathered on top, the big buildings under it, upgrades and lone buildings at the side
    const big = here.filter((u) => !!u.tiles[0].frame);
    const harvest = here.filter((u) => !u.tiles[0].frame && gathers(rules, unlockOf(rules, u.id)!));
    const side = here.filter((u) => !big.includes(u) && !harvest.includes(u));
    const tileOf = (u: Unit, id: string) => u.tiles.find((t) => t.id === id)!;
    arrangeMain(harvest, big, links.flatMap(({ from, to }) => {
      const p = unitOf.get(from)!, q = unitOf.get(to)!;
      if (p === q || p.age !== a || q.age !== a) return [];
      const s = tileOf(p, from), t = tileOf(q, to);
      return [{ a: p, b: q, ax: s.x, ay: s.y, bx: t.x, by: t.y }];
    }));
    const under = harvest.length ? 1 + GAP : 0;
    harvest.forEach((u) => u.row = 0);
    big.forEach((u) => u.row = under);
    const main = [...harvest, ...big];
    const w0 = Math.max(0, ...main.map((u) => u.col + u.w)), h0 = Math.max(0, ...main.map((u) => u.row + u.h));
    const beside = arrangeSide(side);
    const left = w0 ? w0 + 1 : 0;
    side.forEach((u) => u.col += left);
    if (side.length) others.push({ id: `others:${a}`, age: a, row: top, col: left, cols: beside.w, rows: beside.h });
    const w = side.length ? left + beside.w : w0, h = Math.max(h0, beside.h);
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
  const stage = waitsStage(s, rules, u);
  if (stage) return { kind: "blocked", reason: `Attend le monument « ${stage.name} », étape ${stage.n}.`, missing, have, canStart: false, progress: 0 };
  // a production milestone comes by itself: never a button
  if (u.auto) return { kind: "blocked", reason: autoText(u, s, rules), missing: [], have, canStart: false, progress: 0 };
  const first = (u.needs ?? []).find((n) => !s.unlocks.includes(n) && unlockOf(rules, n));
  if (first) {
    return { kind: "blocked", reason: say("needs_first", { name: u.name, need: unlockOf(rules, first)!.name }), missing, have, canStart: false, progress: 0 };
  }
  const lack = missingBuilds(s, rules, u);
  if (lack.length && !u.needsAny && boxOf(rules, u)) return { kind: "blocked", reason: say("ui_all_green"), missing, have, canStart: false, progress: 0 };
  if (lack.length) {
    const need = lack.map((id) => rules.builds.find((b) => b.id === id)?.name ?? id).join(u.needsAny ? " ou " : ", ");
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
  if (e.fed) out.push(`Nourri : +${Math.round((e.fed as { bonus: number }).bonus * 100)} % de vitesse`);
  if (typeof e.brush === "number") out.push(`Outils de sol : ${e.brush} cases`);
  if (Array.isArray(e.tools)) out.push("Râteau et pinceau offerts");
  if (e.towns) out.push("Fonder d’autres villes");
  // un effet que cette fenêtre ne connaît pas encore : on le montre quand même
  for (const [k, v] of Object.entries(e)) {
    if (!["builds", "carry", "bag", "walk", "posts", "bridge", "ores", "houses", "bridgeMax", "builders", "fed", "brush", "tools", "towns"].includes(k)) out.push(`${k} : ${JSON.stringify(v)}`);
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

/** Avancement de la recherche en cours (de 0 à 1) et son nom, ou null. */
export function runningProgress(s: GameState, rules: Rules): { id: string; name: string; progress: number; fed: number; need: number } | null {
  const run = s.research, u = run && unlockOf(rules, run.unlock);
  if (!run || !u) return null;
  const fed = u.cost.reduce((n, c) => n + (run.fed[c.id] ?? 0), 0), need = u.cost.reduce((n, c) => n + c.n, 0);
  return { id: u.id, name: u.name, progress: need ? Math.min(1, (fed + Math.min(1, run.acc)) / need) : 1, fed, need };
}

export { nameOf };
