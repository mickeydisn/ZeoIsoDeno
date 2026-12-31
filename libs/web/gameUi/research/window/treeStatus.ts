/** Where a research stands in a game, and what it opens. */
import { ageOf, missingBuilds, parentsOf, waitsAge, waitsStage } from "@iso-engine/game/research/research.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { currentObjective } from "@iso-engine/game/goals/objectives.ts";
import { unlockOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules, Stack, UnlockDef } from "@iso-engine/game/types.ts";
import { autoText } from "../../messages/autoText.ts";
import { boxOf } from "./treeBoxes.ts";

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

export type CardKind = "known" | "running" | "possible" | "blocked";

export interface CardStatus {
  kind: CardKind;
  /** Pourquoi elle est bloquée, ou pourquoi on ne peut pas la lancer maintenant ("" : rien). */
  reason: string;
  missing: Stack[];
  have: number[];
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
  const missing = u.cost
    .map((c, i) => ({ id: c.id, n: Math.max(0, c.n - (fedOf[c.id] ?? 0) - have[i]) }))
    .filter((m) => m.n > 0);
  if (s.unlocks.includes(u.id)) return { kind: "known", reason: "", missing: [], have, canStart: false, progress: 1 };
  if (run) {
    const done = u.cost.reduce((n, c) => n + (run.fed[c.id] ?? 0), 0), need = u.cost.reduce((n, c) => n + c.n, 0);
    return { kind: "running", reason: "", missing, have, canStart: false, progress: need ? Math.min(1, (done + Math.min(1, run.acc)) / need) : 1 };
  }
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
  for (const [k, v] of Object.entries(e)) {
    if (!["builds", "carry", "bag", "walk", "posts", "bridge", "ores", "houses", "bridgeMax", "builders", "fed", "brush", "tools", "towns"].includes(k)) out.push(`${k} : ${JSON.stringify(v)}`);
  }
  return out;
}

/** Shown first: the running one, else the quest's, else the cheapest of the age. Never a later age. */
export function nextUseful(s: GameState, rules: Rules, say: (code: string, vars?: Record<string, string | number>) => string): UnlockDef | undefined {
  const quest = rules.objectives?.length ? currentObjective(s, rules, "minute")?.when : undefined;
  const all = rules.unlocks.map((u) => ({ u, st: cardStatus(s, rules, u, say), age: ageOf(rules, u), price: u.cost.reduce((n, c) => n + c.n, 0) }))
    .filter((x) => !(x.age > s.age));
  const score = (x: (typeof all)[number]) =>
    x.st.kind === "running" ? 3 : x.st.kind === "possible" ? (quest?.type === "unlocked" && quest.unlock === x.u.id ? 2 : 1) : 0;
  return all.sort((a, b) => score(b) - score(a) || b.age - a.age || Number(!!a.st.missing.length) - Number(!!b.st.missing.length) || a.price - b.price)[0]?.u;
}

export function runningProgress(s: GameState, rules: Rules): { id: string; name: string; progress: number; fed: number; need: number } | null {
  const run = s.research, u = run && unlockOf(rules, run.unlock);
  if (!run || !u) return null;
  const fed = u.cost.reduce((n, c) => n + (run.fed[c.id] ?? 0), 0), need = u.cost.reduce((n, c) => n + c.n, 0);
  return { id: u.id, name: u.name, progress: need ? Math.min(1, (fed + Math.min(1, run.acc)) / need) : 1, fed, need };
}
