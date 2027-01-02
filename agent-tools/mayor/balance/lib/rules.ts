/**
 * Reads a set of rules as the game plays it (shorter costs and workshops: day/pace.ts), from a folder or from the commit
 * the reference round was played with. Nothing is written.
 * Imported by nearly every script of balance/; prints nothing.
 */
import { readPhaseFiles } from "../../../../libs/server/rules/analysisFiles.ts";
import { gameText } from "../../../../libs/server/rules/gameRules.ts";
import { played } from "../../../../libs/server/play/playRules.ts";
import { checkRules } from "../../../../libs/engine/game/rules.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { flag } from "../../common.ts";

export const RACINE = new URL("../../../../", import.meta.url).pathname;
export const ICI = `${RACINE}agent-tools/mayor/balance/`;
/** The round the sums read: the reference games of the owner, or `--round=<folder of games/runs>`. */
export const TOURNEE = `${RACINE}agent-tools/mayor/games/runs/${flag("round") ?? "metiers-6cartes-2027-01-02"}/`;
export const ACTUELLES = `${RACINE}iso-config/game-rules/`;
/** The rules that round was played with (its commit.txt). */
export const COMMIT = Deno.readTextFileSync(`${TOURNEE}commit.txt`).trim();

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
    out[f] = JSON.parse(new TextDecoder().decode(stdout));
  }
  return out;
}

/** Every entry `id` of the list `liste` of the rule files, with the file it is in. */
export const tous = (F: Fichiers, liste: string, id: string) => Object.entries(F).flatMap(([f, j]) => (j[liste] ?? []).filter((e: Brut) => e.id === id).map((e: Brut) => ({ f, e })));
/** `{ wood: 2 }` as the rules write a price. */
export const stacks = (l: Record<string, number>): Stack[] => Object.entries(l).map(([id, n]) => ({ id, n }));

/** The rules as played, and what the checker says of them. */
export function lire(fichiers: Fichiers): { rules: Rules; problems: string[] } {
  const texte = gameText(Object.fromEntries(Object.entries(fichiers).map(([k, v]) => [k, JSON.stringify(v)])));
  const { rules, problems } = checkRules(JSON.parse(texte));
  if (!rules) throw new Error(`the rules do not read: ${problems.slice(0, 5).join(" | ")}`);
  return { rules: played(rules), problems };
}

export const reglesDe = async (dossier: string): Promise<Rules> => lire(await fichiersDe(dossier)).rules;
export const reglesTournee = async (): Promise<Rules> => lire(await fichiersTournee()).rules;
