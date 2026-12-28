/**
 * L'arbre des recherches, sans page : où chaque carte se place (de haut en bas, un bandeau par âge, les
 * prérequis au-dessus), par où passent les liens, et où en est chaque recherche. Il se dessine à partir des
 * données : une recherche de plus dans le fichier de règles, et elle a sa carte.
 */
import { ageOf, ancestorsOf, missingBuilds, parentsOf, waitsAge, waitsStage } from "@iso-engine/game/research.ts";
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

/** How many conditions of a big research are met, of how many. With `needsAny` the workshops count for one; its `group` counts for nothing. */
export function boxCount(s: GameState, u: UnlockDef, box: Box): { done: number; total: number } {
  const open = box.parts.filter((x) => !partWait(s, x)).length, known = box.needs.filter((x) => s.unlocks.includes(x.id)).length;
  return u.needsAny ? { done: known + Math.min(1, open), total: box.needs.length + 1 } : { done: known + open, total: box.needs.length + box.parts.length };
}

/** The researches of a group that are a choice, and how many are done. */
export function choiceCount(s: GameState, box: Box): { done: number; total: number } {
  const ids = new Set([...box.group, ...box.parts.flatMap((p) => p.gate ? [p.gate] : [])].map((x) => x.id));
  return { done: [...ids].filter((id) => s.unlocks.includes(id)).length, total: ids.size };
}

/** Is one workshop still to be researched before the group opens? (none of them is there from the start) */
export const asksOne = (u: UnlockDef, box: Box): boolean => !!u.needsAny && box.parts.length > 0 && box.parts.every((p) => p.gate && !p.gate.start);

/** The rule of a group, in a sentence for its card. */
export function groupText(s: GameState, rules: Rules, u: UnlockDef, box: Box): string {
  const adds = "Chaque recherche du groupe ajoute ses morceaux.";
  if (s.unlocks.includes(u.id)) return adds;
  if (asksOne(u, box) && missingBuilds(s, rules, u).length) return `Un seul atelier suffit pour l’ouvrir. ${adds}`;
  const waits = waitsAge(s, rules, u) || (u.needs ?? []).some((id) => !s.unlocks.includes(id));
  return `${waits ? "Pas besoin de tout chercher avant." : "Tu peux l’ouvrir tout de suite."} ${adds}`;
}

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

/** The word a tile says for its role in a group. */
export const ROLE_WORD = { one: "1 atelier suffit", free: "Morceaux au choix", must: "Obligatoire", any: "Au choix" } as const;

/** The pieces of growing buildings a research opens, by building. */
export function piecesOf(rules: Rules, u: UnlockDef): string[] {
  return rules.builds.filter((b) => b.grows && !b.hidden).flatMap((b) => {
    const names = b.grows!.kinds.filter((k) => k.unlock === u.id).map((k) => k.name);
    return names.length ? [`${b.name} : ${names.join(", ")}`] : [];
  });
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

/** May a link be a plain line: between near tiles (in cells across and rows down; 0 rows: side by side). */
const short = (dx: number, dy: number) => dy === 0 ? dx <= 6 : dy > 0 && ((dy <= 1.6 && dx <= 4) || (dy <= 2.6 && dx <= 1));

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

/** Sizes in pixels: a tile, the gaps around it, and the title strip of a band. */
export interface TreeSizes {
  w: number;
  h: number;
  gx: number;
  gy: number;
  title: number;
}

/** The sizes the tree is drawn at, for a text at 100 %: the game's window and the tech tree app place it alike. */
export const TREE_SIZES: TreeSizes = { w: 104, h: 144, gx: 32, gy: 48, title: 30 };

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
  const bandTop: number[] = [];
  let y = 0;
  for (const b of lay.bands) {
    bandTop.push(y + z.title + z.gy / 2);
    const height = z.title + b.rows * (z.h + z.gy);
    bands.push({ age: b.age, y, height });
    y += height + z.gy / 4;
  }
  const left = (col: number) => z.gx + col * (z.w + z.gx);
  // a row may be a half one (the gap between zones): counted from the top of its band
  const top = (row: number) => {
    const i = lay.bands.findLastIndex((b) => b.row <= row);
    return bandTop[i] + (row - lay.bands[i].row) * (z.h + z.gy);
  };
  for (const n of lay.nodes) pos.set(n.id, { x: left(n.col), y: top(n.row), w: n.span * (z.w + z.gx) - z.gx, h: z.h, row: n.row });
  const pad = z.gx / 4;
  const block = (b: TreeBlock): Rect & { id: string } => ({ id: b.id, x: left(b.col) - pad, y: top(b.row) - pad, w: b.cols * (z.w + z.gx) - z.gx + 2 * pad, h: b.rows * (z.h + z.gy) - z.gy + 2 * pad });
  const frames = lay.frames.map(block);
  const height = Math.max(0, y - z.gy / 4);
  const bandOf = new Map(lay.nodes.map((n) => [n.id, n.age]));
  const frameOf = new Map(lay.nodes.map((n) => [n.id, n.frame]));
  const ends = lay.links.map(({ from, to }) => {
    const a = pos.get(from)!, b = pos.get(to)!;
    // several links into one tile arrive side by side
    const into = lay.links.filter((l) => l.to === to).sort((p, q) => pos.get(p.from)!.x - pos.get(q.from)!.x);
    const x2 = b.x + b.w / 2 + (into.findIndex((l) => l.from === from) - (into.length - 1) / 2) * 12;
    return { from, to, x1: a.x + a.w / 2, y1: a.y + a.h, x2, y2: b.y, a, b, frames: [frameOf.get(from), frameOf.get(to)], rows: b.row - a.row };
  });
  const near = ends.filter((e) => bandOf.get(e.from) === bandOf.get(e.to) && (nextColumn(e, z) || (short(Math.abs(e.x2 - e.x1) / (z.w + z.gx), e.rows) && (e.rows > 0 || e.b.x > e.a.x))));
  const lines = plainLines([...pos.values()], frames, z, near);
  // the other links are tags on the child; their way is only shown when one of their ends is pointed at
  const route = router([...pos.values()], frames, z, width, ends.filter((e) => !lines.has(e)));
  const paths = [...ends].sort((p, q) => p.y2 - p.y1 - (q.y2 - q.y1) || p.x1 - q.x1).map((e) => ({ from: e.from, to: e.to, tag: !lines.has(e), d: lines.get(e) ?? route(e) }));
  return { width, height, pos, bands, paths, frames, others: lay.others.map(block) };
}

type Segment = [number, number, number, number];

/** Is the child in the column right after its parent, and not too far above or below? */
const nextColumn = (e: LinkEnds, z: TreeSizes) => e.b.x >= e.a.x + e.a.w && e.b.x - e.a.x - e.a.w <= z.gx + 1 && Math.abs(e.b.y - e.a.y) <= 6 * z.h;

/**
 * The plain lines: down, across in a gap, down; side by side, straight from one side to the other (or over the row, else under it). No two parents share a track (one parent's links share their trunk),
 * no line enters a frame that holds none of its ends or runs along a border. Without such a clean way, no line.
 */
function plainLines(tiles: Rect[], frames: (Rect & { id: string })[], z: TreeSizes, ends: LinkEnds[]): Map<LinkEnds, string> {
  const out = new Map<LinkEnds, string>(), taken: { from: string; s: Segment }[] = [], trunk = new Map<string, number>();
  const hits = (r: Rect, s: Segment, m: number) => s[0] < r.x + r.w + m && s[2] > r.x - m && s[1] < r.y + r.h + m && s[3] > r.y - m;
  const segment = (ax: number, ay: number, bx: number, by: number): Segment => [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
  const flat = (s: Segment) => s[1] === s[3];
  const onTrack = (p: Segment, q: Segment) =>
    flat(p) === flat(q) && (flat(p) ? Math.abs(p[1] - q[1]) < 6 && p[0] < q[2] + 4 && q[0] < p[2] + 4 : Math.abs(p[0] - q[0]) < 6 && p[1] < q[3] + 4 && q[1] < p[3] + 4);
  const along = (f: Rect, s: Segment) =>
    flat(s) ? Math.min(Math.abs(s[1] - f.y), Math.abs(s[1] - f.y - f.h)) < 4 && s[0] < f.x + f.w && s[2] > f.x
      : Math.min(Math.abs(s[0] - f.x), Math.abs(s[0] - f.x - f.w)) < 4 && s[1] < f.y + f.h && s[3] > f.y;
  const across = (p: Segment, q: Segment): boolean => flat(p) !== flat(q) && (flat(p) ? q[0] > p[0] && q[0] < p[2] && p[1] > q[1] && p[1] < q[3] : across(q, p));
  for (const e of [...ends].sort((a, b) => a.rows - b.rows || Math.abs(a.x2 - a.x1) - Math.abs(b.x2 - b.x1) || a.y1 - b.y1 || a.x1 - b.x1)) {
    const clear = (segments: Segment[]) => !segments.some((s) =>
      tiles.some((t) => hits(t, s, 0)) || frames.some((f) => e.frames.includes(f.id) ? along(f, s) : hits(f, s, 2)) ||
      taken.some((o) => o.from !== e.from && onTrack(o.s, s))
    );
    if (nextColumn(e, z)) {
      // out of the side of the parent, into the side of the child
      const ax = e.a.x + e.a.w, ay = e.a.y + e.a.h / 2, bx = e.b.x;
      let done = false;
      for (const [turn, shift] of [0, -1, 1].flatMap((t) => [0, -1, 1].map((n) => [t * z.gx / 5, n * z.h / 5]))) {
        const cx = bx - z.gx / 2 + turn, by = e.b.y + e.b.h / 2 + shift;
        const segments = ay === by ? [segment(ax, ay, bx, by)] : [segment(ax, ay, cx, ay), segment(cx, ay, cx, by), segment(cx, by, bx, by)];
        if (!clear(segments)) continue;
        out.set(e, ay === by ? `M${ax},${ay} H${bx}` : `M${ax},${ay} H${cx} V${by} H${bx}`);
        taken.push(...segments.map((s) => ({ from: e.from, s })));
        done = true;
        break;
      }
      if (done) continue;
    }
    if (e.rows === 0) {
      const mid = e.a.y + e.a.h / 2, straight = segment(e.a.x + e.a.w, mid, e.b.x, mid);
      let d = `M${straight[0]},${mid} H${straight[2]}`, segments = [straight];
      if (!clear(segments)) {
        // over the row first: under it, it would seem to join the links going down
        const way = (y: number, from: number) => [segment(e.x1, from, e.x1, y), segment(e.x1, y, e.x2, y), segment(e.x2, y, e.x2, from)];
        const turn = [[-1, e.a.y], [1, e.y1]].flatMap(([side, from]) => [0, 1, -1].map((n) => ({ y: from + side * z.gy / 3 + n * z.gy / 8, from })))
          .find((t) => clear(way(t.y, t.from)));
        if (!turn) continue;
        d = `M${e.x1},${turn.from} V${turn.y} H${e.x2} V${turn.from}`;
        segments = way(turn.y, turn.from);
      }
      out.set(e, d);
      taken.push(...segments.map((s) => ({ from: e.from, s })));
      continue;
    }
    const gap = e.y2 - z.gy / 2, key = `${e.from}:${gap}`;
    const ys = [...(trunk.has(key) ? [trunk.get(key)!] : []), ...[0, -1, 1, -2, 2].map((n) => gap + n * z.gy / 6)];
    let best: { d: string; segments: Segment[]; y: number; cost: number } | undefined;
    ys.forEach((y, i) => {
      [0, -14, 14, -28, 28].forEach((shift, j) => {
        const x2 = e.x2 + shift;
        const segments = e.x1 === x2 ? [segment(e.x1, e.y1, x2, e.y2)] : [segment(e.x1, e.y1, e.x1, y), segment(e.x1, y, x2, y), segment(x2, y, x2, e.y2)];
        if (!clear(segments)) return;
        const crossed = segments.reduce((n, s) => n + taken.filter((o) => o.from !== e.from && across(o.s, s)).length, 0);
        const cost = crossed * 100 + i * 2 + j;
        if (!best || cost < best.cost) best = { d: e.x1 === x2 ? `M${e.x1},${e.y1} V${e.y2}` : `M${e.x1},${e.y1} V${y} H${x2} V${e.y2}`, segments, y, cost };
      });
    });
    if (!best) continue;
    out.set(e, best.d);
    trunk.set(key, best.y);
    taken.push(...best.segments.map((s) => ({ from: e.from, s })));
  }
  return out;
}

interface LinkEnds {
  from: string;
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** The two tiles. */
  a: Rect;
  b: Rect;
  rows: number;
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
