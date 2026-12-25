/**
 * Le journal des quêtes, sans page : les `objectives` du fichier de règles tels quels, rangés par ligne
 * (pas à pas, campement seul, âge suivant) en faits, en cours et à venir. Pas de récompense, pas de moteur neuf :
 * on lit seulement `s.done` et `progressOf` du moteur.
 */
import { availableBuilds } from "@iso-engine/game/state.ts";
import { chainsOf, currentObjectives, progressOf } from "@iso-engine/game/objectives.ts";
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
  /** Sa place dans sa chaîne (les étapes déjà passées avant elle). */
  step: number;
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

/** Les quêtes d'une ligne, dans l'ordre de ses chaînes (une par bâtiment pour la ligne "grow"). */
export const chainOf = (rules: Rules, line: ObjectiveLine): ObjectiveDef[] => chainsOf(rules, line).flat();

/** Toutes les quêtes, ligne par ligne. */
export function questsOf(s: GameState, rules: Rules): Quest[] {
  const out: Quest[] = [];
  for (const line of OBJECTIVE_LINES) {
    const now = currentObjectives(s, rules, line);
    for (const chain of chainsOf(rules, line)) {
      let seenNow = false;
      for (const [step, o] of chain.entries()) {
        if (now.includes(o)) seenNow = true;
        const state: QuestState = s.done.includes(o.id) ? "done" : seenNow && now.includes(o) ? "now" : "later";
        const p = progressOf(o.when, s, rules);
        const hidden = state === "later" && isNextAge(o, s, rules);
        // a chain that has not started says nothing
        if (line === "grow" && !seenNow && state !== "done") continue;
        out.push({ id: o.id, line, state, text: hidden ? "" : o.text, hidden, have: Math.min(p.have, p.need), need: p.need, help: helpCode(o.when), step });
      }
    }
  }
  return out;
}

/** Side quests shown at once outside the journal. */
export const SIDE_SHOWN = 2;

/** The quests in hand, for a short place: of the side line, only the ones nearest to being done. */
export function nowQuests(quests: readonly Quest[]): Quest[] {
  const now = quests.filter((q) => q.state === "now");
  const side = now.filter((q) => q.line === "grow").sort((a, b) => b.have / Math.max(1, b.need) - a.have / Math.max(1, a.need) || b.step - a.step);
  return [...now.filter((q) => q.line !== "grow"), ...side.slice(0, SIDE_SHOWN)];
}
