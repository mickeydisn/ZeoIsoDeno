/**
 * What the report reads: the figures written by the other scripts, the names, and the sums they need. Nothing is typed by hand.
 *   import { D, nom, liste } from "./rapport/donnees.ts"
 */
import { ACTUELLES, ICI, reglesDe } from "../lib/regles.ts";
import { DONNEES } from "../lib/villes.ts";
import type { Stack } from "../../../../libs/engine/game/types.ts";

// deno-lint-ignore no-explicit-any
const lire = (f: string): any => JSON.parse(Deno.readTextFileSync(f));
export const base = await reglesDe(ACTUELLES), neuf = await reglesDe(`${ICI}regles/`);
export const D = { bilan: lire(`${DONNEES}bilan.json`), comparer: lire(`${DONNEES}comparer.json`), controle: lire(`${DONNEES}controle.json`), echanges: lire(`${DONNEES}echanges-apres.json`), rangs: lire(`${DONNEES}rangs.json`), premiere: lire(`${DONNEES}premiere.json`), durees: lire(`${DONNEES}durees.json`), gains: lire(`${DONNEES}gains.json`), oeuvres: lire(`${DONNEES}oeuvres.json`), avant: lire(`${DONNEES}temps-avant.json`), apres: lire(`${DONNEES}temps-apres.json`), changements: lire(`${ICI}changements.json`).changements };
const noms = new Map(base.items.map((i) => [i.id, i.name]));
export const nom = (id: string): string => noms.get(id) ?? id;
export const liste = (l: (Stack | string)[] | null): string => l?.length ? l.map((c) => typeof c === "string" ? nom(c).toLowerCase() : `${c.n} ${nom(c.id).toLowerCase()}`).join(", ") : "rien";
export const BASES = ["wood", "stone", "fiber", "clay", "coal", "iron_ore", "copper_ore"], AGES = [2, 3, 4, 5, 6];

const RAISONS: Record<string, string> = { recherche: "recherches", quartier: "quartiers", chantier: "chantiers", monument: "monuments", niveau: "agrandissements", route: "routes", mono: "monorail", repas: "repas", outil: "outils", echange: "échanges", feu: "feux", perdu: "jeté", autre: "sans explication" };
/** Mesured in the games: who takes a good first, in % of all that left, over some ages. */
export function premiers(id: string, ages = AGES): { total: number; parts: [string, number][] } {
  const t = new Map<string, number>();
  for (const a of ages) for (const [r, n] of Object.entries(D.bilan.ages[a].biens[id]?.usages ?? {}) as [string, number][]) if (n > 0) t.set(r, (t.get(r) ?? 0) + n);
  const total = [...t.values()].reduce((a, b) => a + b, 0);
  return { total, parts: tete([...t].map(([r, n]) => [r.startsWith("recette:") ? nom(r.slice(8)) : RAISONS[r] ?? r, 100 * n / total])) };
}
/** Worked out: in what a good ends once every recipe is followed to its last use. */
export function fins(id: string, quand: "avant" | "apres" = "avant", ages = AGES): [string, number][] {
  const t = new Map<string, number>();
  let total = 0;
  for (const a of ages) {
    const faits = Object.values(D.comparer[quand][a - 2].niveaux as Record<string, { tete: [string, number][] }>).flatMap((x) => x.tete).find(([g]) => g === id)?.[1] ?? 0;
    for (const [f, s] of Object.entries(D.comparer.bois[quand][a - 2][id] ?? {}) as [string, number][]) t.set(f, (t.get(f) ?? 0) + s * faits), total += s * faits;
  }
  return tete([...t].map(([f, n]) => [f === id ? `${nom(id)} tel quel` : nom(f), 100 * n / total]));
}
function tete(l: [string, number][], k = 6): [string, number][] {
  l.sort((a, b) => b[1] - a[1]);
  const reste = l.slice(k).reduce((n, [, x]) => n + x, 0);
  return [...l.slice(0, k), ...(reste >= 0.5 ? [["le reste", reste] as [string, number]] : [])];
}
