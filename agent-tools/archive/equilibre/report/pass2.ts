/**
 * The first part of the report: what the second pass changed. Length of the ages, use of the weak goods, exchanges, time with
 * and without trade. Every figure comes from donnees/.
 * Imported by report.ts; returns HTML.
 */
import { barres, C, M, n0, n1, paires, replie, S, signe, table } from "../../../mayor/balance/report/blocks.ts";
import { D, liste, neuf, nom } from "./data.ts";

// deno-lint-ignore no-explicit-any
type X = any;
const pct = (n: number, d: number) => d > 0 ? 100 * n / d : 0;
/** Why a good stays under one half. */
const RESTE: Record<string, string> = {
  tape: "Elle arrive à la toute fin de l'âge 6. L'antenne en demande moins, pour ne plus l'attendre. Elle sert à l'âge 7, dans les recherches.",
  preserves: "La ville en garde plus de 120 en réserve ; aucune recette ne peut corriger cela.",
  crate: "Réserve d'environ 130 caisses.", pulley: "Réserve d'environ 80 poulies.", dynamo: "Réserve d'environ 60 dynamos ; l'âge 7 et un avant-poste en prennent aussi.",
};

export function passe2(): string {
  const ages: X[] = D.durees.ages, avant7 = D.durees.avant7, sert: X[] = D.controle.sert, p: Record<string, [number, number]> = D.premiere.sert, G = D.gains;
  const suivis = sert.filter((x) => x.niveau >= 3 && x.faitApres > 5 && x.age <= 6 && pct(x.sertAvant, x.faitAvant) < 50).map((x) => ({ ...x, a: pct(x.sertAvant, x.faitAvant), b: pct(...(p[x.id] ?? [0, 1])), c: pct(x.sertApres, x.faitApres) })).sort((x, y) => x.c - y.c);
  const attend = D.oeuvres as X[], R: X[] = D.rangs[2].lignes, haut = (f: (x: X) => boolean) => Math.round(100 * Math.max(...R.filter(f).map((x) => x.part)));
  const villages = neuf.neighbours!.filter((v) => v.exchanges.length).sort((x, y) => x.age - y.age), troc = (l: X[]) => l.map((x) => `${x.want.n} ${nom(x.want.id).toLowerCase()} → ${x.give.n} ${nom(x.give.id).toLowerCase()}`).join(" ; ");
  const premier = (id: string) => D.premiere.echanges[id] ?? [];
  const moyen = D.durees.moyen, dernier = (o: X, quand: "avant" | "apres") => o[quand].flat().filter((c: X) => c.pret !== null).sort((x: X, y: X) => y.pret - x.pret)[0];
  return `<h2 id="passe2">Deuxième passe : durée des âges, ressources délaissées, échanges</h2>
<h3>Les âges durent presque autant</h3>
${paires("Minutes par âge, sans échange", ages.map((x) => [`Âge ${x.age}`, x.reel ?? avant7, x.prevu]), "min", ["Aujourd'hui", "Maintenant proposé"])}
${table(["Âge", "Aujourd'hui", "Première proposition", "Maintenant", "Entre", "Écart à la moyenne"], ages.map((x) => [String(x.age), `${n0(x.reel ?? avant7)} min`, `${n0(x.premiere)} min`, `${n0(x.prevu)} min`, `${n0(x.bas)} et ${n0(x.haut)} min`, signe(100 * (x.prevu / moyen - 1))]))}
<ul><li>Le plus grand écart à la moyenne passe de ${D.durees.ecarts[0]} % à ${D.durees.ecarts[2]} %. Le total des âges 2 à 7 passe de ${n0(D.durees.total[0])} à ${n0(D.durees.total[2])} minutes. L'âge 1 reste court, environ 20 minutes : c'est l'apprentissage. ${C}</li>
<li><strong>Incertitude</strong> : le calcul se trompe de 7 à 14 % sur les vraies parties. Les écarts qui restent entre les âges sont de la même taille que cette erreur : je ne peux pas faire mieux sans jouer. L'âge 7 n'a jamais été joué : son temps est calculé, aujourd'hui comme après.</li>
<li>« Maintenant » est le milieu de deux calculs : le travail à faire, et le moment où les matériaux du grand monument sont prêts. Ce qu'un âge n'a pas fini passe à l'âge suivant.</li></ul>
<h3>Pourquoi l'âge 2 était si long</h3>
<p>Dans les 12 parties, un âge attend surtout <strong>la dernière sorte de matériau que son monument demande</strong>, bien plus que la quantité. ${M} À l'âge 2, le premier goudron et le premier fer sortaient vers 120 minutes, et la grande halle les attendait.</p>
${table(["Âge", "Monument", "Dernier matériau prêt, aujourd'hui", "Maintenant", "Fin prévue par ce calcul"], attend.map((o) => { const a = dernier(o, "avant"), b = dernier(o, "apres"); return [String(o.age), neuf.builds.find((x) => x.id === o.id)!.name, `${nom(a.id).toLowerCase()}, vers ${a.pret} min`, `${nom(b.id).toLowerCase()}, vers ${b.pret} min`, `${n0(o.prevu)} min`]; }))}
<ul><li><strong>Âge 2</strong> : la halle prend de la pierre taillée, du chaume, de la corde et du tissu, sans goudron ni fer, et presque plus de briques. Recherches et quartiers demandent environ un tiers de moins.</li>
<li><strong>Âge 3</strong> : le beffroi prend plus de poutres et de briques.</li>
<li><strong>Âge 4</strong> : l'observatoire devient un grand chantier. Les recherches demandent environ deux fois plus de science, et les quartiers moitié plus de matériaux.</li>
<li><strong>Âge 6</strong> : la recherche de l'antenne n'attend plus les bandes magnétiques, et l'antenne demande moins de radios, de batteries et de bandes.</li></ul>
${replie("Les étapes des monuments", table(["Monument", "Étape", "Avant", "Après"], attend.flatMap((o) => o.apres.map((s: X[], i: number) => [i ? "" : neuf.builds.find((x) => x.id === o.id)!.name, String(i + 1), liste(o.avant[i]), liste(s)]))))}
<h3>Les ressources délaissées</h3>
<p>Part de ce qui est fabriqué et qui sert avant l'âge 7. ${C} Je suppose que la moitié des réserves dormantes peut payer ces nouveaux usages. ${S}</p>
${table(["Ressource", "Aujourd'hui", "Première proposition", "Maintenant", "Si elle reste basse"], suivis.map((x) => [x.nom, `${n0(x.a)} %`, `${n0(x.b)} %`, `${n0(x.c)} %`, x.c < 48 ? RESTE[x.id] ?? "Le reste dort en réserve." : ""]))}
<ul><li><strong>Une partie du problème n'est pas une recette</strong> : la ville fabrique d'avance 60 à 150 pièces de chaque bien, et des quêtes demandaient 20 traverses ou 10 bandes d'un coup. J'ai baissé trois quêtes. Pour aller plus loin, il faudrait baisser les réserves du maire, un réglage que je n'ai pas touché.</li>
<li><strong>Jamais fabriqués</strong> : le chaume sert à la halle et aux porches. La laine, l'œuf et le poisson cuit servent aux avant-postes seulement : les imposer obligerait chaque ville à avoir une bergerie, un poulailler ou une rive.</li>
<li>Une nouvelle recette : la bande magnétique prend aussi une batterie.</li></ul>
<h3>Les échanges font gagner du temps, sans être obligatoires</h3>
${paires("Minutes par âge", G.ages.map((x: X) => [`Âge ${x.age}`, x.sans, x.avec]), "min", ["Sans aucun échange", "Avec des échanges"])}
<ul><li>Sans aucun échange, une ville met <strong>${n1(G.total.plus)} % de temps en plus</strong> : ${n0(G.total.sans)} minutes au lieu de ${n0(G.total.avec)} pour les âges 2 à 7. ${C} Tu voulais 10 à 20 % : c'est le bas de la fourchette. L'erreur du calcul est aussi grande que ce gain, donc seule une partie jouée avec et sans échanges le prouvera.</li>
<li><strong>Ce que cela coûte</strong> : pour gagner du temps, un avant-poste au plus haut rend jusqu'à ${n1(Math.max(...R.map((x) => x.valeurTard).filter(Number.isFinite)))} fois le travail donné, un peu au-dessus des 2,1 visés. Plus bas, le gain passerait sous 10 %.</li>
<li><strong>Avec les échanges</strong>, les âges vont de ${n0(Math.min(...G.ages.map((x: X) => x.avec)))} à ${n0(Math.max(...G.ages.map((x: X) => x.avec)))} minutes.</li>
<li>Un avant-poste ne prend et ne donne que des biens de son âge ou d'avant : c'est la nouvelle règle du jeu.</li>
<li>Le gain est presque nul aux âges 2 et 3 (${G.ages.slice(0, 2).map((x: X) => `${n0(x.plus)} %`).join(" et ")}), car les routes viennent d'ouvrir. Il va ensuite de ${n0(Math.min(...G.ages.slice(2).map((x: X) => x.plus)))} à ${n0(Math.max(...G.ages.slice(2).map((x: X) => x.plus)))} %, quand les avant-postes grandissent.</li>
<li>Je suppose 2 routes à l'âge 2, 4 à l'âge 4, 5 à l'âge 6, avec des marchands seulement. Les trains ajouteraient du gain. ${S} Ce calcul demande aussi le changement du moteur décrit en partie 9.</li>
<li><strong>Jamais obligatoire</strong> : j'ai retiré tous les avant-postes et vérifié ${n0(D.controle.sansEchange.vus)} prix (recherches, quêtes, monuments, pièces, recettes). ${D.controle.sansEchange.impayables.length ? `${D.controle.sansEchange.impayables.length} ne peuvent pas être payés.` : "Tous peuvent être payés."}</li>
<li><strong>La nourriture est dans ${new Set(G.champs.map((c: X) => c.village)).size} avant-postes sur ${villages.length}</strong>, avec un ou deux échanges chacun, et au moins un par âge. C'est surtout celle qui sert peu : viande cuite ou fumée, poisson, œufs, fruits, fromage. Les autres échanges prennent des objets qui dorment.</li>
<li><strong>Ce qui montait trop haut</strong> : un village plein apportait jusqu'à ${n0(100 * D.premiere.pleine)} % de ce que la ville fabrique d'un bien, maintenant ${haut((x) => x.taille === 3 && x.rang === 4)} %. Un avant-poste agrandi tôt montait à ${n0(100 * D.premiere.tot)} %, maintenant ${haut((x) => x.taille === 3 && x.rang < 3)} %. Pour cela : un marchand par route au lieu de 4, et des avant-postes qui grandissent à partir de l'âge 4 au lieu de 3.</li></ul>
<h3>Nourriture contre matières brutes : les champs et les bras</h3>
${table(["Âge", "Avant-poste", "Échange", "Nourriture par minute", "Habitants occupés à la produire"], [...G.champs].sort((x: X, y: X) => x.age - y.age).map((c: X) => [String(c.age), c.village, `${c.demande.n} ${nom(c.demande.id).toLowerCase()} → ${c.donne.n} ${nom(c.donne.id).toLowerCase()}`, n1(c.parMin), n1(c.gens)]))}
<p>Il faut donc de 0 à 2 habitants de plus par route avec un petit avant-poste, et jusqu'à trois fois plus avec un grand. Ce sont des habitants qui travaillent sans marcher ; en vrai il en faut un peu plus. ${C}</p>
${replie("Tous les échanges changés", table(["Âge", "Avant-poste", "Première proposition", "Maintenant"], villages.map((v) => [String(v.age), v.name, troc(premier(v.id)), troc(v.exchanges)])))}`;
}
