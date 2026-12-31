/**
 * The parts of the report that show the rules: science of each age, recipes and prices before / after, exchanges.
 *   import { changements, echanges, science } from "./rapport/regles.ts"
 */
import { ageOf } from "../../../../libs/engine/game/research/research.ts";
import type { Stack } from "../../../../libs/engine/game/types.ts";
import { FIOLES } from "../proposer/science.ts";
import { C, n0, n1, replie, S, table } from "./blocs.ts";
import { base, D, liste, neuf, nom } from "./donnees.ts";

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
  const t = (l: X[]) => table(["Quoi", "Avant", "Après", "Pourquoi"], l.map((c) => [c.libelle, c.champ === "aux" ? "pas de sciure" : liste(c.avant), c.champ === "aux" ? "3 sciures remplacent 1 charbon, s'il y en a" : liste(c.apres), c.raison]));
  // the same piece in several quarters is told once
  const vus = new Set<string>(), uniques = (l: X[]) => l.filter((c) => { const k = c.raison + JSON.stringify(c.apres); return !vus.has(k) && vus.add(k); });
  return `<h2 id="recettes">6. Recettes et prix, avant et après</h2>
<p>Aucun nouveau bâtiment, aucune nouvelle chaîne. Les nombres sont ceux des fichiers de règles ; le jeu les allège ensuite comme aujourd'hui.</p>
<h3>Ateliers</h3>${t(par("atelier"))}<h3>Bâtiments et pièces de quartier</h3>${t(uniques([...par("piece"), ...par("etape")]))}
${replie("Archive", t(par("archive")))}`;
}

export function echanges(): string {
  const l: X[] = D.echanges.lignes, villages = [...new Map(l.map((x) => [x.village, x])).values()].sort((a, b) => a.age - b.age), p = (n: number | null) => n === null ? "–" : `${n0(n)} %`;
  const route = (id: string) => liste(neuf.neighbours!.find((v) => v.id === id)!.road ?? null), avant = (id: string) => base.neighbours!.find((v) => v.id === id)!.exchanges.map((x) => `${x.want.n} ${nom(x.want.id).toLowerCase()} → ${x.give.n} ${nom(x.give.id).toLowerCase()}`).join(" ; ");
  const trop = l.filter((x) => (x.partMarchands ?? 0) > 100 * D.echanges.limite + 2);
  return `<h2 id="echange">9. Les avant-postes : ce qu'ils prennent et ce qu'ils donnent</h2>
<p>Chaque échange rend le travail apporté, plus le temps du marchand. Commercer aide donc une ville qui manque d'un bien, sans remplacer ses ateliers.</p>
<ul><li><strong>Limite choisie : un avant-poste apporte au plus 30 % de ce que la ville consomme d'un bien</strong>, avec des marchands. ${S}</li>
<li>Réglages : 2 marchands par route au lieu de 4, 4 par comptoir au lieu de 6, et 20 secondes d'arrêt au lieu de 10. La réserve maximale reste d'une pile (60).</li>
<li>Ce plafond d'une pile est le vrai frein : si la ville a déjà 60 pièces du bien, personne ne part.</li>
<li>Un comptoir a 4 marchands, donc de quoi servir deux routes. Si le joueur bâtit plusieurs comptoirs et ouvre plusieurs routes vers le même bien, les parts s'ajoutent.</li>
<li>Au-dessus de la limite malgré tout : ${trop.map((x) => `${nom(x.donne.id).toLowerCase()} (${n0(x.partMarchands)} %)`).join(", ")}. Ce sont de petits volumes, où un voyage rapporte déjà le minimum utile.</li></ul>
<p>Les deux dernières colonnes sont des plafonds ${C} : la ville est toujours en manque et peut toujours payer. Un train peut couvrir tout le besoin d'un bien peu utilisé ; il faut alors le payer en objets, donc faire tourner d'autres chaînes. Chaque échange, même par train, épargne au plus ${n1(Math.max(...l.map((x) => x.gagneTrain).filter(Number.isFinite)))} % du travail d'un âge.</p>
${table(["Âge", "Avant-poste", "Il prend", "Il donne", "Taille", "Valeur rendue", "Part max., marchands", "Part max., train"], villages.flatMap((v) => l.filter((x) => x.village === v.village).map((x, i) => [i ? "" : String(x.age), i ? "" : x.nom, `${x.demande.n} ${nom(x.demande.id).toLowerCase()}`, `${x.donne.n} ${nom(x.donne.id).toLowerCase()}`, x.taille > 1 ? "moyen" : "petit", `× ${n1(x.rapport)}`, p(x.partMarchands), p(x.partTrain)])))}
<h3>Prix des routes, et raisons</h3>
${table(["Avant-poste", "Route", "Pourquoi ces échanges", "Échanges d'aujourd'hui"], villages.map((v) => [v.nom, route(v.village), par("echange").find((c) => c.id === v.village)?.raison ?? "", avant(v.village)]))}`;
}
