/**
 * Writes notebook/archive/balance/rapport-passe2.html (first and second pass, French, for the owner of the game) from the figures the other scripts left in donnees/. No game.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/archive/equilibre/report.ts
 */
import { barres, C, M, n0, n1, page, paires, replie, S, signe, table, tuiles } from "../../mayor/balance/report/blocks.ts";
import { AGES, BASES, D, fins, nom, premiers } from "./report/data.ts";
import { echanges } from "./report/outposts.ts";
import { passe2 } from "./report/pass2.ts";
import { changements, science } from "./report/rules.ts";
import { ICI } from "../../mayor/balance/lib/rules.ts";

type L = Record<string, number>;
const lignes: L[] = D.comparer.lignes, som = (k: string) => lignes.reduce((n, l) => n + l[k], 0), min = [som("minutes"), som("minutesApres")];
const T = [D.avant.total, D.apres.total], sert: { id: string; nom: string; niveau: number; age: number; faitAvant: number; sertAvant: number; faitApres: number; sertApres: number }[] = D.controle.sert;
const reel = AGES.reduce((n, a) => n + D.bilan.ages[a].minutes, D.bilan.ages[1].minutes), ecart = (a: number, b: number) => signe(100 * (b / a - 1));
const SUIVIS = ["wheel", "hinge", "bucket", "crate", "pulley", "piston", "boiler_part", "machine_part", "compass", "blueprint", "gear", "bronze_ingot", "preserves", "canned_food", "battery", "dynamo", "tape", "sleeper", "chart"];
const suivis = SUIVIS.map((id) => sert.find((x) => x.id === id)!), part = (a: number, b: number) => b > 0 ? 100 * a / b : 0;
const utile = (["sertAvant", "sertApres"] as const).map((k) => suivis.reduce((n, x) => n + x[k], 0)), faits = (["faitAvant", "faitApres"] as const).map((k) => suivis.reduce((n, x) => n + x[k], 0));

const resume = `<h1>Équilibre des ressources : nouvelles règles proposées</h1>
<p>Analyse des 12 parties de la tournée 15 et du graphe des règles, sans jouer de partie. Rien n'est appliqué au jeu : tout est dans <code>agent-tools/mayor/balance/</code>.</p>
<p>${M} lu dans les 12 parties · ${C} fait par un script · ${S} choix de ma part, à confirmer en jouant</p>
${tuiles([
  ["Âges 2 à 7, plus grand écart à la moyenne", `${D.durees.ecarts[0]} → ${D.durees.ecarts[2]} %`, "sans échange ; l'erreur du calcul est de 7 à 14 %"],
  ["Âges 2 à 7, sans puis avec échanges", `${n0(D.gains.total.sans)} → ${n0(D.gains.total.avec)} min`, `${n0(D.durees.total[0])} min aujourd'hui, sans échange`],
  [`Usage de ${SUIVIS.length} objets complexes`, `${n0(part(utile[0], faits[0]))} → ${n0(part(utile[1], faits[1]))} %`, "part de ce qui est fabriqué et qui sert, âges 2 à 6"],
  ["Recherches qui demandent la science de tous les âges", `${D.controle.science[0].reduce((n: number, x: L) => n + x.tousLesAges, 0)} → ${D.controle.science[1].reduce((n: number, x: L) => n + x.tousLesAges, 0)}`, `sur ${D.controle.science[1].reduce((n: number, x: L) => n + x.recherches, 0)} recherches des âges 2 à 7`],
])}
<nav><a href="#passe2">Deuxième passe</a><a href="#verif">1. Chiffres vérifiés</a><a href="#ou">2. Où part chaque ressource</a><a href="#reel">3. Idéal et réel</a><a href="#science">4. Science</a><a href="#objets">5. Objets complexes</a><a href="#recettes">6. Recettes et prix</a><a href="#temps">7. Temps</a><a href="#niveaux">8. Niveaux</a><a href="#echange">9. Échanges</a><a href="#suite">10. À attendre, risques</a></nav>`;

const verif = `<h2 id="verif">1. Les chiffres de la tournée 15, vérifiés</h2>
<p>J'ai refait les comptes avec un autre script : pour chaque bien, ce qui est fabriqué doit être égal à ce qui est utilisé, bâti, jeté ou en stock. Le test qui compte : ce qui reste après les usages connus doit être égal au prix des quartiers bâtis. ${M}</p>
${table(["Bien", "Fabriqué par partie", "Reste après usages", "Prix des quartiers", "Écart"], D.bilan.controle.slice(0, 12).map((c: { item: string; attendu: number; reste: number; ecart: number }) => [nom(c.item), n0([1, ...AGES].reduce((n, a) => n + (D.bilan.ages[a].biens[c.item]?.fait ?? 0), 0)), n0(c.reste), n0(c.attendu), n0(c.ecart)]))}
<ul><li>Les briques, le bien le plus bâti, tombent juste à 2 % près, et la pierre taillée à 8 % près : les chiffres sont assez fiables pour décider.</li>
<li>La sciure et la cendre sont vraiment jetées, faute de preneur : 3 200 sciures par partie.</li>
<li>Bois, pierre et argile ont un petit écart négatif (2 à 4 % de ce qui est fabriqué). Il vient sans doute de matériaux rendus par le monorail et les démolitions ; ce n'est pas prouvé.</li>
<li>Deux corrections dans <code>resources.ts</code> : les pertes étaient surestimées (les écarts négatifs étaient ignorés) et l'âge des objets faits à la main était parfois faux.</li></ul>`;

const plance = D.bilan.ages[4].biens;
const ou = `<h2 id="ou">2. Où part vraiment chaque ressource de base</h2>
<p>À gauche, qui prend la ressource en premier ${M}. À droite, dans quoi elle finit une fois toutes les recettes suivies jusqu'au bout ${C}. Âges 2 à 6, règles d'aujourd'hui.</p>
<h3>Le bois de l'âge 4 vient des planches, et les planches des poutres</h3>
<p>Tu avais raison : à l'âge 4, ${n0(premiers("wood", [4]).parts.find(([x]) => x === nom("plank"))?.[1] ?? 0)} % du bois sert à faire des planches. Les poutres en prennent le plus, et aussi ${n0(100 * plance.nail.usages["recette:beam"] / plance.nail.consomme)} % des clous. Je n'ai donc pas touché au bois : j'ai allégé les poutres et sorti le moulin à sciure des planches.</p>
<div class="gr">${barres("Bois, âge 4 : premier usage", premiers("wood", [4]).parts)}${barres("Bois, âge 4 : au bout de la chaîne", fins("wood", "avant", [4]))}${barres("Planches, âge 4 : premier usage", premiers("plank", [4]).parts)}${barres("Planches, âge 4 : au bout de la chaîne", fins("plank", "avant", [4]))}</div>
${BASES.map((id) => `<h3>${nom(id)}, âges 2 à 6</h3><div class="gr">${barres("Premier usage", premiers(id).parts, `${n0(premiers(id).total)} par partie`)}${barres("Au bout de la chaîne", fins(id))}</div>`).join("")}`;

const reelHtml = `<h2 id="reel">3. Le parcours idéal et la réalité</h2>
<p>L'idéal ${C} : tout le monde travaille au bon endroit et personne ne marche. La réalité ${M} est 4 à 5 fois plus longue, et cet écart est régulier d'un âge à l'autre : il sert à convertir l'idéal en vrai temps.</p>
${table(["Âge", "Idéal", "Réel", "Au travail", "En marche", "Arrêtés", "Fabriqué bien au-delà du besoin (fait / besoin)"], AGES.map((a) => { const x = D.avant.ages[a], c = x.gaps.crew; return [String(a), `${n1(x.ideal)} min`, `${n0(x.real)} min`, `${c.work} %`, `${c.walk} %`, `${c.stopped} %`, x.gaps.surplus.slice(0, 4).map((s: { id: string; fait: number; graphe: number }) => `${nom(s.id).toLowerCase()} ${n0(s.fait)} / ${n0(s.graphe)}`).join(", ")]; }))}
<ul><li><strong>La marche</strong> prend environ la moitié du temps : c'est la première cause d'écart, avant les recettes.</li>
<li><strong>Les réserves</strong> : la ville garde ${n0(D.bilan.ages[6].biens.wood.stockFin)} bois et ${n0(D.bilan.ages[6].biens.clay.stockFin)} argiles à la fin de l'âge 6. Elle fabrique aussi des objets complexes pour remplir ses réserves, sans usage derrière.</li>
<li><strong>Ce que le parcours idéal ne compte pas</strong> : routes, monorail, outils et feux.</li>
<li><strong>Jamais commencés</strong> dans les 12 parties : laine, œuf, cuir, bronze, panier, piquet et poisson cuit.</li></ul>`;

const objets = `<h2 id="objets">5. Les objets complexes servent enfin</h2>
<p>Part de ce qui est fabriqué et qui sert vraiment, âges 2 à 6. Avant ${M}, après ${C} en gardant les mêmes villes et les mêmes réserves.</p>
${paires("Part utile de la production", suivis.map((x) => [x.nom, part(x.sertAvant, x.faitAvant), part(x.sertApres, x.faitApres)]), "%")}
${replie("Les nombres", table(["Objet", "Niveau", "Fait avant", "Sert avant", "Fait après", "Sert après"], suivis.map((x) => [x.nom, x.niveau, x.faitAvant, x.sertAvant, x.faitApres, x.sertApres])))}
<p>Les échanges ne sont pas comptés ici. Le détail des ressources encore basses est dans la deuxième passe, en haut de la page.</p>
<h3>Ce qui n'a toujours pas d'usage obligatoire, et pourquoi</h3>
<ul><li>Œuf, poisson cuit et laine : ils servent aux échanges, au choix. Les imposer obligerait chaque ville à avoir un poulailler, une rive ou une bergerie.</li>
<li>Outils, graines, râteau et pinceau : ils s'utilisent à la main, pas dans une recette.</li>
<li>Pierre de lune, corail et les autres biens des planètes : ils viennent après la fusée.</li></ul>`;

const temps = `<h2 id="temps">7. La base de temps, avant et après</h2>
<p>Cette partie ne compte que le travail, âge par âge. Les durées prévues, avec le monument et ce qui passe d'un âge à l'autre, sont dans la deuxième passe.</p>
<h3>Les mêmes 12 villes, recomptées avec les nouvelles règles</h3>
<p>Je garde tout ce que les villes ont vraiment consommé, je change les prix et les recettes, et je recalcule le travail. ${C} à partir du ${M}.</p>
${paires("Minutes par âge", lignes.map((l) => [`Âge ${l.age}`, l.minutes, l.minutesApres]), "min")}
${table(["Âge", "Habitants", "Réel", "Après", "Écart de travail", "Avec 200 habitants, avant", "Après ", "Fioles et objets étudiés, avant", "Après  "], [...lignes.map((l) => [String(l.age), n0(l.habitants), `${n0(l.minutes)} min`, `${n0(l.minutesApres)} min`, ecart(l.travailAvant, l.travailApres), `${n0(l.a200Avant)} min`, `${n0(l.a200Apres)} min`, n0(l.leconsAvant), n0(l.leconsApres)]), ["2 à 6", "", `${n0(min[0])} min`, `${n0(min[1])} min`, "", `${n0(som("a200Avant"))} min`, `${n0(som("a200Apres"))} min`, n0(som("leconsAvant")), n0(som("leconsApres"))]])}
<h3>Le parcours complet sur le graphe</h3>
<p>Ici toutes les recherches sont faites et rien n'est pris en réserve : c'est le cas le plus dur. ${C}</p>
${table(["Âge", "Travail avant (personnes × min)", "Après", "Minutes prévues avant", "Après ", "Réel", "Erreur du calcul"], [...[1, ...AGES, 7].map((a) => { const x = D.avant.ages[a], y = D.apres.ages[a]; return [String(a), n0(x.work), n0(y.work), n0(x.predicted), n0(y.predicted), x.real ? n0(x.real) : "–", x.error ? `${n0(100 * x.error)} %` : "–"]; }), ["Total", n0(T[0].work), n0(T[1].work), n0(T[0].predicted), n0(T[1].predicted), "", ""]])}
<p>Les deux comptes encadrent le résultat : entre ${ecart(min[0], min[1])} et ${ecart(T[0].predicted, T[1].predicted)}. Les 12 villes finissent entre 145 et 186 habitants, assez près des 200 visés. L'âge 7 utilise le rythme de l'âge 6 ${S}.</p>
<p>Faiblesse connue : à l'âge 5, le recompte trouve moins de bois que la réalité, car les villes gardent leurs vieilles scieries.</p>`;

const niv = (q: "avant" | "apres", i: number, l: number) => { const x = D.comparer[q][i].niveaux[l]; return x ? x.tete.slice(0, 3).map(([g, n]: [string, number]) => `${nom(g).toLowerCase()} ${n0(100 * n / x.total)} %`).join(", ") : "–"; };
const niveaux = `<h2 id="niveaux">8. Qui domine, par niveau et par âge</h2>
<p>Niveau 1 : récolté. Niveau 2 : fait avec du niveau 1, et ainsi de suite. Les trois plus gros de chaque niveau, en part du niveau. ${C} sur les villes des 12 parties.</p>
${table(["Âge", "Niveau", "Avant", "Après"], AGES.flatMap((a, i) => [1, 2, 3, 4, 5].filter((l) => D.comparer.avant[i].niveaux[l]).map((l) => [String(a), String(l), niv("avant", i, l), niv("apres", i, l)])))}
<p>Le bois reste premier à l'âge 4 : c'est normal, la ville se bâtit en planches. Le changement net est au niveau 3, où les clous ne dominent plus autant.</p>`;

const suite = `<h2 id="suite">10. Ce qui devrait changer en jouant, et les risques</h2>
<ul><li>On fait des piquets, du bronze et des paniers, qui n'existaient dans aucune partie.</li><li>Les roues, charnières, pistons et pièces de machine quittent les réserves pour les recherches et les bâtiments.</li><li>Moins de clous et moins de fer dans les poutres ; un peu plus de pierre et de fibres.</li><li>Une vieille science garde sa valeur : il faut continuer à faire des fioles d'ocre à l'âge 7.</li></ul>
<h3>Ce que seule une vraie tournée peut confirmer</h3>
<ul><li><strong>Une recherche s'arrête s'il manque une seule sorte.</strong> C'est le risque principal : avec 5 à 9 sortes par recherche, une fiole oubliée bloque. À surveiller : les fioles d'ocre et les pistons.</li>
<li><strong>Le maire doit garder un peu de chaque ancienne science.</strong> Je n'ai pas testé qu'il le fait bien.</li>
<li><strong>Les piquets se font à la table de pierre.</strong> Le travail est faible (moins d'un quart de poste à l'âge 4), mais le maire doit penser à le lancer : sinon les poutres attendent.</li>
<li><strong>L'âge 7</strong> n'a été joué dans aucune des 12 parties : ses chiffres sont tous calculés.</li>
<li><strong>Les échanges</strong> n'ont jamais eu lieu dans la tournée 15 : leurs effets sont des plafonds, pas des prévisions.</li>
<li><strong>Les valeurs des avant-postes vont avec un changement du moteur</strong> (partie 9). Sans lui, un village plein rend bien plus que prévu, voir partie 9.</li></ul>
<h3>Ce que j'ai supposé ${S}</h3>
<ul><li>La moitié des réserves dormantes peut payer les nouveaux usages.</li><li>La moitié de la sciure en trop est brûlée à la place du charbon, contre 31 % mesurés avec les seuls fours à briques.</li><li>Une route d'échange est ouverte pendant 60 % de l'âge.</li><li>Un train roule à 5 cases par seconde et s'arrête 20 secondes.</li></ul>
<h3>Contrôles passés ${C}</h3>
<ul><li>Contrôle des règles : aucun problème. Analyse des règles : 0 erreur, et les 2 mêmes remarques qu'aujourd'hui.</li><li>Aucune recette ne tourne en rond, et aucun bien n'est demandé avant de pouvoir être fait.</li><li>Chaque recherche peut être payée avant d'être faite.</li></ul>
<h3>Pour l'essayer</h3><p>Les fichiers de règles complets sont dans <code>agent-tools/mayor/balance/regles/</code>. Le script <code>apply.ts</code> refait la liste sur les règles du jour et signale ce qui a bougé ; il n'écrit dans le jeu qu'avec l'option <code>--ecrire</code>, que je n'ai pas utilisée. Conseil : une tournée avec la science et les recettes, puis une avec les échanges, une fois le bonus des villages corrigé dans le moteur.</p>`;

Deno.writeTextFileSync(`${ICI}../../notebook/archive/balance/rapport-passe2.html`, page("Équilibre des ressources", [resume, passe2(), verif, ou, reelHtml, science(), objets, changements(), temps, niveaux, echanges(), suite].join("\n")));
console.log(`rapport-passe2.html : ${n0(min[0])} -> ${n0(min[1])} min ; graphe ${T[0].predicted} -> ${T[1].predicted} ; objets ${n0(part(utile[0], faits[0]))} -> ${n0(part(utile[1], faits[1]))} %`);
