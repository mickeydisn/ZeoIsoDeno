/**
 * The parts of the report that show the rules: science of each age, recipes and prices before / after.
 * Imported by report.ts; returns HTML.
 */
import { ageOf } from "../../../../libs/engine/game/research/research.ts";
import type { Stack } from "../../../../libs/engine/game/types.ts";
import { FIOLES } from "../../../mayor/balance/propose/science.ts";
import { n0, replie, table } from "../../../mayor/balance/report/blocks.ts";
import { base, D, liste, neuf, nom } from "./data.ts";

// deno-lint-ignore no-explicit-any
type X = any;
const par = (sorte: string): X[] => D.changements.filter((c: X) => c.sorte === sorte);
const SAUF = "Les recherches qui n'ont pas la science de tous les âges sont celles qui ouvrent la science de leur âge, ou qui viennent avant elle : on ne peut pas encore la leur demander.";

export function science(): string {
  const u = new Map(neuf.unlocks.map((x) => [x.id, x])), exemple = (id: string) => {
    const c = par("recherche").find((x) => x.id === id), v = (l: Stack[]) => liste(l);
    return c ? [String(ageOf(neuf, u.get(id)!)), c.libelle, v(base.unlocks.find((x) => x.id === id)!.cost), v(neuf.unlocks.find((x) => x.id === id)!.cost)] : [];
  };
  return `<h2 id="science">4. La science : son âge et tous les âges d'avant</h2>
<p>La règle : une recherche demande surtout la science de son âge, puis un peu de chaque âge d'avant, et souvent un objet complexe à étudier.</p>
${table(["Âge", "Sa science"], Object.entries(FIOLES).map(([a, l]) => [a, l.map(nom).join(" ou ")]))}
${table(["Âge", "Recherches", "Avec la science de tous les âges, avant", "Après", "Avec un objet complexe, avant", "Après "], D.controle.science[1].map((x: X, i: number) => [String(x.age), n0(x.recherches), n0(D.controle.science[0][i].tousLesAges), n0(x.tousLesAges), n0(D.controle.science[0][i].avecObjet), n0(x.avecObjet)]))}
<p>${SAUF} Quand un âge a deux sciences, les recherches de métal et de machines prennent la suie et le plan, les autres la sève et la carte.</p>
<h3>Quelques exemples, en pièces payées dans le jeu</h3>
${table(["Âge", "Recherche", "Avant", "Après"], ["charrette", "acier", "machines_outils", "dynamos", "robots"].map(exemple).filter((l) => l.length))}
${replie(`Toutes les recherches changées (${par("recherche").length})`, table(["Âge", "Recherche", "Avant", "Après"], par("recherche").map((c) => exemple(c.id)).sort((a, b) => Number(a[0]) - Number(b[0]))))}`;
}

export function changements(): string {
  const val = (v: X) => typeof v === "number" ? String(v) : liste(v);
  const t = (l: X[]) => table(["Quoi", "Avant", "Après", "Pourquoi"], l.map((c) => [c.libelle, c.champ === "aux" ? "pas de sciure" : val(c.avant), c.champ === "aux" ? "3 sciures remplacent 1 charbon, s'il y en a" : val(c.apres), c.raison]));
  // the same piece in several quarters is told once
  const vus = new Set<string>(), uniques = (l: X[]) => l.filter((c) => { const k = c.raison + JSON.stringify(c.apres); return !vus.has(k) && vus.add(k); });
  return `<h2 id="recettes">6. Recettes et prix, avant et après</h2>
<p>Aucun nouveau bâtiment, aucune nouvelle chaîne. Les nombres sont ceux des fichiers de règles ; le jeu les allège ensuite comme aujourd'hui.</p>
<h3>Ateliers</h3>${t(par("atelier"))}<h3>Agrandir un quartier, et quêtes</h3>${t([...par("niveau"), ...par("quete")])}
${replie(`Pièces de quartier qui prennent un nouvel objet`, t(uniques(par("piece").filter((c) => c.apres.some((x: Stack) => !c.avant.some((y: Stack) => y.id === x.id))))))}
${replie(`Prix des quartiers des âges 2 et 4 (moins 30 %, plus 50 %)`, t([...par("cout"), ...par("piece")].filter((c) => /plus (long|court)/.test(c.raison))))}
${replie("Archive", t(par("archive")))}`;
}
