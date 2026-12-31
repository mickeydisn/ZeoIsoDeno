/** L'arbre des recherches, sans page : un bandeau par âge, les liens, et l'état de chaque recherche. */
import { ageOf, ancestorsOf, parentsOf } from "@iso-engine/game/research/research.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules/lookup.ts";
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { arrangeMain, arrangeSide, frameUnit, GAP, gathers, type Unit } from "./treeArrange.ts";
import { boxOf, directParents } from "./treeBoxes.ts";

export { ageOf, ancestorsOf, nameOf, parentsOf };
export { asksOne, type Box, boxOf, type BoxPart, directParents, frameRole, isGroup, piecesOf } from "./treeBoxes.ts";
export { type CardKind, type CardStatus, cardStatus, firstToDo, nextUseful, runningProgress, unlockedBy } from "./treeStatus.ts";

export interface TreeNode {
  id: string;
  age: number;
  /** Grid cell of its top left corner, from the top and the left of the whole tree. */
  row: number;
  col: number;
  span: number;
  frame?: string;
  build?: string;
  /** In a frame: the needed buildings this research opens. */
  opens?: string[];
}

export interface TreeLink {
  from: string;
  to: string;
}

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

const laid = new WeakMap<Rules, TreeLayout>();

/** Per age band: harvest row on top, big frames under it, upgrades to the right. A cycle does not hang. */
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
  // A research goes into one frame only, and never into one of another age: a plain link tells those.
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
      const reaches = (x: Unit, seen = new Set<Unit>()): boolean => x === a || (!seen.has(x) && !!seen.add(x) && x.down.some((y) => reaches(y, seen)));
      if (a !== b && a.age === b.age && !b.up.includes(a) && !reaches(b)) b.up.push(a), a.down.push(b);
    }
  }

  const ages = [...new Set(units.map((u) => u.age))].sort((a, b) => a - b);
  const nodes: TreeNode[] = [], bands: TreeBand[] = [], frames: TreeBlock[] = [], others: TreeBlock[] = [];
  let top = 0, width = 0;
  for (const a of ages) {
    const here = units.filter((u) => u.age === a);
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
  for (const b of bands) {
    const mine = nodes.filter((n) => n.age === b.age);
    const shift = (width - Math.max(...mine.map((n) => n.col + n.span))) / 2;
    for (const x of [...mine, ...frames.filter((x) => x.age === b.age), ...others.filter((x) => x.age === b.age)]) x.col += shift;
  }
  return { nodes, links, bands, frames, others, cols: width, rows: top };
}
