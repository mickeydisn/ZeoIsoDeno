/**
 * Reads a set of rules as the game plays it (shorter costs and workshops: day/pace.ts), from a folder or from the commit
 * round 15 was played with. The villages of that commit are left out: their format has changed since. Nothing is written.
 *   import { reglesDe, reglesTournee } from "./lib/regles.ts"
 */
import { readPhaseFiles } from "../../../../libs/server/rules/analysisFiles.ts";
import { gameText } from "../../../../libs/server/rules/gameRules.ts";
import { played } from "../../../../libs/server/play/playRules.ts";
import { checkRules } from "../../../../libs/engine/game/rules.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";

export const RACINE = new URL("../../../../", import.meta.url).pathname;
export const ICI = `${RACINE}agent-tools/maire-equilibre/propositions/`;
export const TOURNEE = `${RACINE}agent-tools/maire-equilibre/parties/runs/tournee-15/`;
export const ACTUELLES = `${RACINE}iso-config/game-rules/`;
/** The rules round 15 was played with. */
export const COMMIT = "1c623b7ad";

export const FICHIERS = ["age1_prehistoire", "age2_hameau", "age3_bourg", "age4_cite", "age5_caravanes_machines", "age6_rail_signal", "age7_contemporain", "age8_ailleurs"].map((f) => `${f}.json`);

// deno-lint-ignore no-explicit-any
export type Brut = Record<string, any>;
export type Fichiers = Record<string, Brut>;

export async function fichiersDe(dossier: string): Promise<Fichiers> {
  const tout = await readPhaseFiles(dossier) as Fichiers;
  return Object.fromEntries(FICHIERS.filter((f) => tout[f] ?? tout[f.replace(".json", "")]).map((f) => [f, tout[f] ?? tout[f.replace(".json", "")]]));
}

export async function fichiersTournee(): Promise<Fichiers> {
  const out: Fichiers = {};
  for (const f of FICHIERS) {
    const { stdout, success } = await new Deno.Command("git", { args: ["show", `${COMMIT}:iso-config/game-rules/${f}`], cwd: RACINE }).output();
    if (!success) throw new Error(`git show ${f}`);
    const j = JSON.parse(new TextDecoder().decode(stdout));
    delete j.neighbours;
    if (j.settings?.trade) j.settings.trade = undefined;
    out[f] = j;
  }
  return out;
}

/** The rules as played, and what the checker says of them. */
export function lire(fichiers: Fichiers): { rules: Rules; problems: string[] } {
  const texte = gameText(Object.fromEntries(Object.entries(fichiers).map(([k, v]) => [k, JSON.stringify(v)])));
  const { rules, problems } = checkRules(JSON.parse(texte));
  if (!rules) throw new Error(`the rules do not read: ${problems.slice(0, 5).join(" | ")}`);
  return { rules: played(rules), problems };
}

export const reglesDe = async (dossier: string): Promise<Rules> => lire(await fichiersDe(dossier)).rules;
export const reglesTournee = async (): Promise<Rules> => lire(await fichiersTournee()).rules;
