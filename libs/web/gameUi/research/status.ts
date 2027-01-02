/** Where a research stands, in the words of the window: known, running, in the line, startable or blocked. Pure. */
import { ageOf, missingBuilds, waitsAge } from "@iso-engine/game/research/research.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { cardStatus } from "./window/researchTree.ts";

export type Kind = "known" | "running" | "line" | "possible" | "blocked";

export const KIND_NAME: Record<Kind, string> = { known: "Connue", running: "En cours", line: "En file", possible: "À lancer", blocked: "Bloquée" };

export interface Status {
  kind: Kind;
  /** Its place in the line, from 1. */
  line?: number;
  /** Why it is blocked, in the words of the rules. */
  reason: string;
  /** The age it waits for (0: none). */
  later: number;
  /** 0 to 1. */
  progress: number;
}

export function statusOf(s: GameState, rules: Rules, u: UnlockDef): Status {
  const st = cardStatus(s, rules, u, (c, v) => say(rules, c, v));
  const at = st.kind === "known" || st.kind === "running" ? -1 : s.studies.indexOf(u.id);
  return { kind: at >= 0 ? "line" : st.kind, ...(at >= 0 ? { line: at + 1 } : {}), reason: st.reason, later: waitsAge(s, rules, u) || 0, progress: st.progress };
}

export type Blocker = { age: number } | { need: UnlockDef };

/** What stops a research, first thing first. */
export function blockers(s: GameState, rules: Rules, u: UnlockDef): Blocker[] {
  const out: Blocker[] = [], find = (id: string) => rules.unlocks.find((x) => x.id === id);
  const add = (need: UnlockDef) => out.some((b) => "need" in b && b.need === need) || out.push({ need });
  const age = waitsAge(s, rules, u);
  if (age) out.push({ age });
  for (const id of u.needs ?? []) {
    const need = find(id);
    if (need && !s.unlocks.includes(id)) add(need);
  }
  for (const id of missingBuilds(s, rules, u)) {
    const gate = rules.unlocks.find((x) => x.effects.builds?.includes(id) && !s.unlocks.includes(x.id));
    const b = rules.builds.find((x) => x.id === id);
    if (gate) add(gate);
    else if (b && b.age > s.age && !out.some((o) => "age" in o)) out.push({ age: b.age });
  }
  return out;
}

export const researchAge = (rules: Rules) => (u: UnlockDef): number => ageOf(rules, u);
