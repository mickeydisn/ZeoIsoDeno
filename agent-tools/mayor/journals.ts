/**
 * The journals of a long game (longGame.ts) read back: their lines, and the names of goods, builds and steps.
 * Imported by the scripts of read/, goalRound.ts and a few of balance/; prints nothing.
 */
import type { Rules } from "../../libs/engine/game/types.ts";

export interface Step {
  sort: string;
  id: string;
  n?: number;
  age: number;
  t: number;
  ecart: number;
}

/** The lines of a journal file; none when it is not there, a line cut short is left out. */
export function read<T>(file: string): T[] {
  let text = "";
  try {
    text = Deno.readTextFileSync(file);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return text.split("\n").flatMap((line) => {
    try {
      return line ? [JSON.parse(line) as T] : [];
    } catch {
      return [];
    }
  });
}

export const itemName = (rules: Rules, id: string) => rules.items.find((i) => i.id === id)?.name ?? id;
export const buildName = (rules: Rules, id: string) => rules.builds.find((b) => b.id === id)?.name ?? id;

export const stepName = (rules: Rules, s: Step): string => {
  if (s.sort === "age") return `âge ${s.id}`;
  if (s.sort === "quete") return `quête « ${rules.objectives.find((o) => o.id === s.id)?.text ?? s.id} »`;
  if (s.sort === "recherche") return `recherche « ${rules.unlocks.find((u) => u.id === s.id)?.name ?? s.id} »`;
  return `${buildName(rules, s.id)}, étape ${s.n}`;
};

/** The wait the game ended in, `quest` the one it was on. */
export const endName = (rules: Rules, quest?: string) => `fin de partie (attend ${rules.objectives.find((o) => o.id === quest)?.text ?? quest ?? "le monument"})`;
