/**
 * Le journal des quêtes, sans page : les `objectives` du fichier de règles tels quels, rangés par ligne
 * (pas à pas, campement seul, âge suivant) en faits, en cours et à venir. Pas de récompense, pas de moteur neuf :
 * on lit seulement `s.done` et `progressOf` du moteur.
 */
import { availableBuilds } from "@iso-engine/game/state.ts";
import { currentObjective, progressOf } from "@iso-engine/game/objectives.ts";
import { objectiveOf } from "@iso-engine/game/rules.ts";
import { OBJECTIVE_LINES, type Condition, type GameState, type ObjectiveDef, type ObjectiveLine, type Rules } from "@iso-engine/game/types.ts";

export type QuestState = "done" | "now" | "later";

export interface Quest {
  id: string;
  line: ObjectiveLine;
  state: QuestState;
  /** Le texte des règles ; vide pour une quête à venir qui parle de l'âge suivant (elle reste cachée). */
  text: string;
  hidden: boolean;
  have: number;
  need: number;
  /** Le code du texte d'aide sur la touche à utiliser. */
  help: string;
}

/** Le code du texte d'aide d'une condition : la touche ou le geste à employer. */
export function helpCode(c: Condition): string {
  return `quest_help_${c.type}`;
}

/** Une quête à venir parle de l'âge suivant si elle demande un bâtiment pas encore ouvert, ou un âge qu'on n'a pas. */
export function isNextAge(o: ObjectiveDef, s: GameState, rules: Rules): boolean {
  const c = o.when;
  if (c.type === "age") return c.n > s.age;
  if (c.type === "built" || c.type === "stage" || c.type === "grown") {
    const def = rules.builds.find((b) => b.id === c.build);
    return !!def && !availableBuilds(s, rules).some((b) => b.id === def.id);
  }
  return false;
}

/** Les quêtes d'une ligne, dans l'ordre de la chaîne. */
export function chainOf(rules: Rules, line: ObjectiveLine): ObjectiveDef[] {
  const ofLine = rules.objectives.filter((o) => o.line === line);
  const next = new Set(ofLine.map((o) => o.next).filter((x): x is string => !!x));
  const out: ObjectiveDef[] = [];
  let cur: ObjectiveDef | undefined = ofLine.find((o) => !next.has(o.id));
  while (cur && !out.includes(cur)) {
    out.push(cur);
    cur = cur.next ? objectiveOf(rules, cur.next) : undefined;
  }
  return out;
}

/** Toutes les quêtes, ligne par ligne. */
export function questsOf(s: GameState, rules: Rules): Quest[] {
  const out: Quest[] = [];
  for (const line of OBJECTIVE_LINES) {
    const now = currentObjective(s, rules, line);
    let seenNow = false;
    for (const o of chainOf(rules, line)) {
      if (o === now) seenNow = true;
      const state: QuestState = s.done.includes(o.id) ? "done" : seenNow ? (o === now ? "now" : "later") : "later";
      const p = progressOf(o.when, s, rules);
      const hidden = state === "later" && isNextAge(o, s, rules);
      out.push({ id: o.id, line, state, text: hidden ? "" : o.text, hidden, have: Math.min(p.have, p.need), need: p.need, help: helpCode(o.when) });
    }
  }
  return out;
}
