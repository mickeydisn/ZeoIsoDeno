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
  id: string;
  age: number;
  /** Visual row in the whole tree, from the top. */
  row: number;
  /** Place across, in tiles (may be a half: each row is centred). */
  col: number;
  /** Width in tiles: more than 1 for a box. */
  span: number;
  /** The small buildings in its box (0: an ordinary tile). */
  parts: number;
}

export interface TreeLink {
  from: string;
  to: string;
}

export interface TreeBand {
  age: number;
  /** First visual row of the band, and how many it has. */
  row: number;
  rows: number;
}

export interface TreeLayout {
  nodes: TreeNode[];
  links: TreeLink[];
  bands: TreeBand[];
  cols: number;
  rows: number;
}

/** The most tiles in one row. */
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

/** A box is this many tiles wide, and holds this many small buildings in a row. */
export const BOX_SPAN = 3, BOX_COLS = 5;

export interface BoxPart {
  build: BuildDef;
  name: string;
  /** The research that opens it, when one does. */
  gate?: UnlockDef;
}

/**
 * The box of a research that opens a growing building made of small ones: the kinds that work, in their order, then
 * what the research asks for that is not among them. Undefined for the other researches (the growing houses too).
 */
export function boxOf(rules: Rules, u: UnlockDef): { build: BuildDef; parts: BoxPart[] } | undefined {
  const find = (id: string) => rules.builds.find((b) => b.id === id);
  const build = (u.effects.builds ?? []).map(find).find((b) => b?.grows?.kinds.some((k) => k.gives?.work));
  if (!build) return undefined;
  const parts = new Map<string, BoxPart>();
  const add = (id: string, name?: string, unlock?: string) => {
    // a craft table worked in a growing building counts as the table
    const b = find(find(id)?.tableOf ?? id);
    if (!b || parts.has(b.id)) return;
    const gate = unlock ? unlockOf(rules, unlock) : rules.unlocks.find((x) => x.effects.builds?.includes(b.id));
    parts.set(b.id, { build: b, name: name ?? b.name, ...(gate ? { gate } : {}) });
  };
  for (const k of build.grows!.kinds) if (k.gives?.work) add(k.gives.work.build, k.name, k.unlock);
  for (const id of u.needsBuilds ?? []) add(id);
  return { build, parts: [...parts.values()] };
}

/** Why a small building of a box is not open yet ("": it is). */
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

/**
 * Places the researches: a band per age, in a band one level per step of parents of the same age, a level too
 * wide on several rows. A few barycentre passes order each level, to cross fewer links. A circle does not hang.
 */
export function layoutTree(rules: Rules): TreeLayout {
  const unlocks = rules.unlocks;
  const age = new Map(unlocks.map((u) => [u.id, ageOf(rules, u)]));
  const parents = new Map(unlocks.map((u) => [u.id, directParents(rules, u)]));
  const depth = new Map<string, number>();
  const depthOf = (id: string, path: Set<string>): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    path.add(id);
    let d = 0;
    for (const p of parents.get(id)!) {
      if (path.has(p)) parents.set(id, parents.get(id)!.filter((x) => x !== p)); // the link that closes a circle
      else {
        const up = depthOf(p, path);
        if (age.get(p) === age.get(id)) d = Math.max(d, up + 1);
      }
    }
    path.delete(id);
    depth.set(id, d);
    return d;
  };
  for (const u of unlocks) depthOf(u.id, new Set());

  const ages = [...new Set(age.values())].sort((a, b) => a - b);
  const levels = ages.map((a) => {
    const here = unlocks.filter((u) => age.get(u.id) === a).map((u) => u.id);
    return Array.from({ length: Math.max(...here.map((id) => depth.get(id)!)) + 1 }, (_, d) => here.filter((id) => depth.get(id) === d));
  });
  const all = levels.flat();
  const parts = new Map(unlocks.map((u) => [u.id, boxOf(rules, u)?.parts.length ?? 0]));
  const span = (id: string) => parts.get(id) ? BOX_SPAN : 1;
  const width = (line: string[]) => line.reduce((n, id) => n + span(id), 0);
  /** A level cut into the rows it takes. */
  const lines = (level: string[]) => {
    const out: string[][] = [];
    for (const id of level) {
      if (out.length && width(out.at(-1)!) + span(id) <= ROW_MAX) out.at(-1)!.push(id);
      else out.push([id]);
    }
    return out;
  };
  const cols = Math.min(ROW_MAX, Math.max(0, ...all.map(width)));
  const col = new Map<string, number>();
  const spread = (level: string[]) => {
    for (const line of lines(level)) {
      let at = (cols - width(line)) / 2;
      for (const id of line) col.set(id, at), at += span(id);
    }
  };
  const middle = (id: string) => col.get(id)! + (span(id) - 1) / 2;
  all.forEach(spread);
  const children = new Map<string, string[]>(unlocks.map((u) => [u.id, []]));
  for (const [id, ps] of parents) for (const p of ps) children.get(p)!.push(id);
  const sort = (level: string[], ties: Map<string, string[]>) => {
    const wish = new Map(level.map((id) => {
      const t = ties.get(id)!;
      return [id, t.length ? t.reduce((n, x) => n + middle(x), 0) / t.length : middle(id)];
    }));
    level.sort((a, b) => wish.get(a)! - wish.get(b)!);
    spread(level);
  };
  for (let pass = 0; pass < 4; pass++) {
    for (const level of all) sort(level, parents);
    for (const level of [...all].reverse()) sort(level, children);
  }
  for (const level of all) sort(level, parents);

  const row = new Map<string, number>();
  let next = 0;
  const bands = ages.map((a, i) => {
    const first = next;
    for (const level of levels[i]) {
      for (const line of lines(level)) {
        for (const id of line) row.set(id, next);
        next++;
      }
    }
    return { age: a, row: first, rows: next - first };
  });
  const nodes = unlocks.map((u) => ({ id: u.id, age: age.get(u.id)!, row: row.get(u.id)!, col: col.get(u.id)!, span: span(u.id), parts: parts.get(u.id)! }));
  const links: TreeLink[] = [];
  for (const u of unlocks) for (const p of parents.get(u.id)!) links.push({ from: p, to: u.id });
  return { nodes, links, bands, cols, rows: next };
}

/** Sizes in pixels: a tile, the gaps around it, the title strip of a band, the head of a box and one row of its grid. */
export interface TreeSizes {
  w: number;
  h: number;
  gx: number;
  gy: number;
  title: number;
  head: number;
  cell: number;
}

/** The layout in pixels. A link goes through the gaps only, never through a tile. */
export function placeTree(lay: TreeLayout, z: TreeSizes) {
  const width = Math.max(1, lay.cols) * (z.w + z.gx) + z.gx;
  const pos = new Map<string, { x: number; y: number; w: number; h: number; row: number }>();
  const bands: { age: number; y: number; height: number }[] = [];
  const tall = (n: TreeNode) => n.parts ? z.head + Math.ceil(n.parts / BOX_COLS) * z.cell : z.h;
  // a row is as high as its highest tile
  const heights = Array.from({ length: lay.rows }, (_, row) => Math.max(z.h, ...lay.nodes.filter((n) => n.row === row).map(tall)));
  const tops: number[] = [];
  let y = 0;
  for (const b of lay.bands) {
    let top = y + z.title + z.gy / 2;
    for (let row = b.row; row < b.row + b.rows; row++) tops[row] = top, top += heights[row] + z.gy;
    for (const n of lay.nodes) {
      if (n.age === b.age) pos.set(n.id, { x: z.gx + n.col * (z.w + z.gx), y: tops[n.row], w: n.span * (z.w + z.gx) - z.gx, h: tall(n), row: n.row });
    }
    const height = top - y - z.gy / 2;
    bands.push({ age: b.age, y, height });
    y += height + z.gy / 4;
  }
  const taken: { x: number; w: number }[][] = Array.from({ length: lay.rows }, () => []);
  for (const p of pos.values()) taken[p.row].push(p);
  // one lane per source in each gap, so two links that share a gap stay apart
  const lanes = new Map<number, string[]>();
  const lane = (gap: number, from: string) => {
    const list = lanes.get(gap) ?? lanes.set(gap, []).get(gap)!;
    if (!list.includes(from)) list.push(from);
    return (list.indexOf(from) % 5 - 2) * z.gy / 12;
  };
  const paths = lay.links.flatMap(({ from, to }) => {
    const a = pos.get(from)!, b = pos.get(to)!;
    if (b.row <= a.row) return [];
    const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y;
    const into = y2 - z.gy / 2 + lane(b.row, from);
    if (b.row === a.row + 1) return [{ from, to, d: `M${x1},${y1} V${into} H${x2} V${y2}` }];
    const between = taken.slice(a.row + 1, b.row).flat();
    const free = (x: number) => between.every((t) => x <= t.x - 3 || x >= t.x + t.w + 3);
    const across = [x1, x2, z.gx / 2, ...between.flatMap((t) => [t.x - z.gx / 2, t.x + t.w + z.gx / 2])].filter(free)
      .sort((p, q) => Math.abs(p - x1) + Math.abs(p - x2) - Math.abs(q - x1) - Math.abs(q - x2))[0];
    const out = tops[a.row] + heights[a.row] + z.gy / 2 + lane(a.row + 1, from);
    return [{ from, to, d: `M${x1},${y1} V${out} H${across} V${into} H${x2} V${y2}` }];
  });
  return { width, height: Math.max(0, y - z.gy / 4), pos, bands, paths };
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
