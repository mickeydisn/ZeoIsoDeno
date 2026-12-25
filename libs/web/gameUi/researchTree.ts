/**
 * L'arbre des recherches, sans page : où chaque carte se place (de gauche à droite selon `needs`),
 * et où en est chaque recherche (découverte, en cours, possible, bloquée). Il se dessine à partir des
 * données : une recherche de plus dans le fichier de règles, et elle a sa carte.
 */
import { missingBuilds } from "@iso-engine/game/research.ts";
import { autoText } from "./autoText.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { currentObjective } from "@iso-engine/game/objectives.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules, Stack, UnlockDef } from "@iso-engine/game/types.ts";

export interface TreeNode {
  id: string;
  /** Colonne : 0 pour une recherche sans prérequis, sinon 1 de plus que son prérequis le plus loin. */
  col: number;
  /** Ligne (peut être décimale : une recherche se met en face de ses prérequis). */
  row: number;
}

export interface TreeLink {
  from: string;
  to: string;
}

export interface TreeLayout {
  nodes: TreeNode[];
  links: TreeLink[];
  cols: number;
  rows: number;
}

/**
 * Place les recherches. Les prérequis inconnus sont ignorés, et un cercle (A veut B, B veut A) ne bloque pas :
 * le lien qui ferme le cercle est laissé de côté.
 */
export function layoutTree(unlocks: readonly UnlockDef[]): TreeLayout {
  const ids = new Set(unlocks.map((u) => u.id));
  const parents = new Map<string, string[]>();
  for (const u of unlocks) parents.set(u.id, [...new Set(u.needs ?? [])].filter((n) => ids.has(n) && n !== u.id));
  // colonne = chemin le plus long depuis une racine ; `path` sert à couper les cercles
  const col = new Map<string, number>();
  const depth = (id: string, path: Set<string>): number => {
    const known = col.get(id);
    if (known !== undefined) return known;
    path.add(id);
    let c = 0;
    for (const p of parents.get(id) ?? []) {
      if (path.has(p)) parents.set(id, parents.get(id)!.filter((x) => x !== p)); // le lien qui ferme un cercle
      else c = Math.max(c, depth(p, path) + 1);
    }
    path.delete(id);
    col.set(id, c);
    return c;
  };
  for (const u of unlocks) depth(u.id, new Set());
  const cols = unlocks.length ? Math.max(...col.values()) + 1 : 0;

  // lignes : colonne par colonne ; une recherche vise la moyenne de ses prérequis, sans passer sur sa voisine
  const row = new Map<string, number>();
  const order = new Map(unlocks.map((u, i) => [u.id, i]));
  for (let c = 0; c < cols; c++) {
    const here = unlocks.filter((u) => col.get(u.id) === c);
    const wish = (id: string) => {
      const ps = parents.get(id) ?? [];
      return ps.length ? ps.reduce((n, p) => n + row.get(p)!, 0) / ps.length : Infinity;
    };
    here.sort((a, b) => wish(a.id) - wish(b.id) || order.get(a.id)! - order.get(b.id)!);
    let last = -1;
    for (const u of here) {
      const w = wish(u.id);
      const r = Math.max(last + 1, Number.isFinite(w) ? w : 0);
      row.set(u.id, r);
      last = r;
    }
  }
  const nodes = unlocks.map((u) => ({ id: u.id, col: col.get(u.id)!, row: row.get(u.id)! }));
  const links: TreeLink[] = [];
  for (const u of unlocks) for (const p of parents.get(u.id) ?? []) links.push({ from: p, to: u.id });
  return { nodes, links, cols, rows: nodes.length ? Math.max(...nodes.map((n) => n.row)) + 1 : 0 };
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
  // the same rule as the engine: a research that says its age waits for it
  if (u.age !== undefined && u.age > s.age) return { kind: "blocked", reason: say("ui_opens_age", { n: u.age }), missing, have, canStart: false, progress: 0 };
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

/**
 * The age a research belongs to: its own, that of what it needs, and that of the earliest building it opens (many
 * researches of the later age files say no age of their own).
 */
export function ageOf(rules: Rules, u: UnlockDef, seen = new Set<string>()): number {
  seen.add(u.id);
  const opened = (u.effects.builds ?? []).map((id) => rules.builds.find((b) => b.id === id)?.age ?? 1);
  const needs = (u.needs ?? []).map((id) => unlockOf(rules, id)).filter((n) => !!n && !seen.has(n.id)).map((n) => ageOf(rules, n!, seen));
  return Math.max(u.age ?? 1, opened.length ? Math.min(...opened) : 1, ...needs);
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
  return rules.unlocks.filter((u) => (u.needs ?? []).includes(id));
}

/** Avancement de la recherche en cours (de 0 à 1) et son nom, ou null. */
export function runningProgress(s: GameState, rules: Rules): { id: string; name: string; progress: number; fed: number; need: number } | null {
  const run = s.research, u = run && unlockOf(rules, run.unlock);
  if (!run || !u) return null;
  const fed = u.cost.reduce((n, c) => n + (run.fed[c.id] ?? 0), 0), need = u.cost.reduce((n, c) => n + c.n, 0);
  return { id: u.id, name: u.name, progress: need ? Math.min(1, (fed + Math.min(1, run.acc)) / need) : 1, fed, need };
}

export { nameOf };
