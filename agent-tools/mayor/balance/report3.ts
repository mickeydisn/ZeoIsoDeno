/**
 * Writes notebook/balance/rapport.html, the third pass (French, for the owner of the game), from donnees/ and changements3.json. No game.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/report3.ts [--notes=<file.md>]
 */
import { C, M, n0, n1, page, replie, S, table, tuiles } from "./report/blocks.ts";
import { ICI, reglesDe } from "./lib/rules.ts";
import { build } from "../../notebook/build.ts";
import { analysis } from "../../notebook/page.ts";
import { DONNEES, lire, moyenne } from "./lib/towns.ts";
import type { Stack } from "../../../libs/engine/game/types.ts";

// deno-lint-ignore no-explicit-any
type X = any;
const D: X = lire(`${DONNEES}recalage.json`), changes: X[] = lire(`${ICI}changements3.json`).changements;
const rules = await reglesDe(`${ICI}regles/`), noms = new Map(rules.items.map((i) => [i.id, i.name])), nom = (id: string) => (noms.get(id) ?? id).toLowerCase();
const PREVU: Record<number, number> = { 2: 106, 3: 91, 4: 86, 5: 84, 6: 93 };
const avant: X[] = lire(`${DONNEES}pesee.json`), apres: X[] = lire(`${DONNEES}pesee-apres.json`), ages: X[] = D.ages, som = (k: string) => ages.reduce((n, a) => n + a[k], 0);
const ecart = (k: string) => { const l = ages.map((a) => a[k]), m = moyenne(l); return Math.round(100 * Math.max(...l.map((x) => Math.abs(x - m))) / m); };
const tard = new Set(rules.neighbours!.filter((v) => v.age >= 4).map((v) => v.id)), villes = (l: X[]) => new Set(l.filter((v) => v.vaut && tard.has(v.village)).map((v) => v.ville)).size;
const parVille = (l: X[], date: string) => l.filter((v) => v.date === date && v.vaut).length / 12;
const pile = (l: Stack[]) => l.map((c) => `${c.n} ${nom(c.id)}`).join(", "), troc = (l: X[]) => l.map((x) => `${x.want.n} ${nom(x.want.id)} → ${x.give.n} ${nom(x.give.id)}${x.size ? " (agrandi)" : ""}`).join(" ; ");
const de = (sorte: string) => changes.filter((c) => c.sorte === sorte), vus = new Set<string>();
const routes = de("echange").filter((c) => c.champ === "road"), trocs = de("echange").filter((c) => c.champ === "exchanges" && !vus.has(c.id) && vus.add(c.id));
const attente = (a: number) => D.attentes[a].filter((x: X) => x.minutes >= 1).map((x: X) => `${nom(x.id)} ${n0(x.minutes)}`).join(", ");

const html = `<h1>Équilibre, troisième passe : les règles corrigées d'après la tournée 16</h1>
<p>31 décembre 2026. Faite avec les parties enregistrées et le graphe des règles, sans jouer. <strong>Ces règles sont dans le jeu</strong> ; aucune partie ne les a encore essayées.</p>
<p>${M} lu dans les parties · ${C} fait par un script · ${S} choix de ma part</p>
${tuiles([
  ["Âges 2 à 6, mesuré puis prévu", `${n0(som("mesure"))} → ${n0(som("prevu"))} min`, `${n0(som("avant"))} avec les règles d'avant la tournée 16`],
  ["Plus grand écart à la moyenne", `${ecart("mesure")} → ${ecart("prevu")} %`, "des âges 2 à 6"],
  ["Villes où un village des âges 4 à 7 vaut sa route", `${villes(avant)} → ${villes(apres)} sur 12`, "avec le calcul du maire, sur les villes enregistrées"],
  ["Âges atteignables, prouvé par le graphe", "7 sur 7", "un cercle caché trouvé et retiré"],
])}
<h2>La durée des âges</h2>
${table(["Âge", "Avant (tournée 15)", "Prévu alors, avec échanges", "Mesuré (tournée 16)", "De la plus courte à la plus longue", "Nouveau prévu", "Entre"], ages.map((a) => [String(a.age), `${n0(a.avant)} min`, `${PREVU[a.age]} min`, `${n0(a.mesure)} min${a.age === 5 ? " (7 villes)" : ""}`, `${n0(a.court)} à ${n0(a.long)}`, `${n0(a.prevu)} min`, `${n0(a.bas)} et ${n0(a.haut)}`]))}
<p>Les échanges ne sont pas comptés dans le nouveau prévu : ils ne peuvent que le raccourcir. L'âge 7 n'a jamais été joué.</p>
<h3>Pourquoi mon calcul s'était trompé</h3>
<p>Il comptait le travail et l'arrivée des matériaux du monument, pas la file des recherches. Or une recherche à qui il manque un seul objet retient les autres : le maire ne passe à une autre que si elle peut être payée tout de suite. J'avais demandé à beaucoup d'entre elles d'étudier un objet que la ville venait à peine d'apprendre à faire.</p>
<ul><li><strong>Âge 3</strong> ${M} : la recherche « Outils de fer » attendait des charnières, 27 minutes par ville. Dans une ville où cette attente dure plus, l'âge dure plus.</li>
<li><strong>Âge 6</strong> ${M} : chaque recherche attendait l'objet débloqué par la précédente (aimant, dynamo, ampoule, cristal, radio). La radio était trouvée à ${n0(D.chaine.mesure.radio)} minutes au lieu de ${n0(D.chaine.avant.radio)}, et la première batterie arrivait à ${n0(D.chaine.mesure.batterie)} au lieu de ${n0(D.chaine.avant.batterie)}. Ce n'était pas le maire : c'étaient mes prix.</li></ul>
${table(["Âge", "Ce qui arrêtait les recherches (minutes par ville)"], [2, 3, 4, 5, 6].map((a) => [String(a), attente(a)]))}
<h2>Ce qui change</h2>
<ul><li><strong>Recherches</strong> : ${de("recherche").length} changent. Celles qui mènent au grand monument étudient maintenant un objet d'un âge d'avant qui dort en réserve : cuir, poulie, piston, caisse, charnière, seau. Elles demandent toujours les fioles de tous les âges.</li>
<li><strong>Dépêches et suie</strong> : les premières recherches des âges 3 et 6 en demandent moins.</li>
<li><strong>Bâtiments</strong> : la halle de l'âge 6, l'atelier d'encre, l'atelier du fil et le quai reprennent un prix simple. Le studio et la maison en anneau n'attendent plus la batterie. Les fours n'attendent plus une torche.</li>
<li><strong>Antenne</strong> : un peu moins de batteries, dynamos, radios, cristaux et bandes.</li>
<li><strong>Sciure</strong> : elle remplace aussi du charbon à l'aciérie, à la fonderie à vapeur et chez les aimants.</li>
<li><strong>Agrandir un quartier à l'âge 6</strong> : 2 caisses au lieu de 3 traverses. Les traverses demandent des dépêches, faites dans un quartier déjà agrandi : une ville sans place aurait pu rester bloquée.</li></ul>
${replie("Toutes les recherches changées", table(["Recherche", "Avant", "Maintenant", "Pourquoi"], de("recherche").map((c) => [c.libelle, pile(c.avant), pile(c.apres), c.raison])))}
${replie("Les bâtiments, l'antenne et l'agrandissement", table(["Quoi", "Avant", "Maintenant", "Pourquoi"], [...de("piece"), ...de("etape"), ...de("niveau")].map((c) => [c.sorte === "etape" ? `${c.libelle}, étape ${c.n + 1}` : c.libelle, pile(c.avant), pile(c.apres), c.raison])))}
<h2>Les échanges</h2>
<p><strong>Pourquoi les villages des âges 4 à 7 n'ouvraient jamais</strong> ${C} : ils sont loin, et leur marchand marche environ 4 minutes par voyage. Il rapportait surtout du bois, de la pierre ou du minerai, que la ville ramasse plus vite elle-même. Le maire avait raison de refuser. Et la route coûtait des roues ou des caisses, chères à faire.</p>
<ul><li>Ils donnent maintenant des biens <strong>travaillés, qui manquent</strong> : acier, papier, poutres, verre, engrenages, tissu, circuits.</li><li>Ils prennent <strong>ce qui dort</strong> : charbon de bois, cuir, goudron, parchemins, cartes, dynamos, batteries, bandes. Chaque village prend de la nourriture ou un objet en trop, et chaque âge garde au moins un échange de nourriture.</li>
<li>Un voyage porte plus, et la route coûte environ deux fois moins de travail dès l'âge 3.</li><li>« Chaume contre planche » devient « charbon de bois contre planche ».</li>
<li>Le bonus d'un rang de village passe de 10 à 7 %, car les voyages valent plus au départ : le plus gros échange agrandi au maximum rend environ 2,6 fois le travail donné, la plupart autour de 2,1.</li>
<li><strong>Toujours pas obligatoires</strong> : 1 792 prix refaits sans aucun village, tous payables.</li></ul>
${table(["Au début de l'âge", "Échanges qui valent leur route, avant", "Maintenant"], ["age4", "age5", "age6", "age7"].map((d) => [d.slice(3), `${n1(parVille(avant, d))} par ville`, `${n1(parVille(apres, d))} par ville`]))}
<p>Ce compte dit qu'un échange est rentable, pas que le maire l'ouvrira : il ne regarde un village que lorsqu'un bien lui manque. ${S}</p>
${table(["Avant-poste", "Avant", "Maintenant"], trocs.map((c) => [c.libelle, troc(c.avant), troc(c.apres)]))}
${replie("Le prix des routes", table(["Avant-poste", "Avant", "Maintenant"], routes.map((c) => [c.libelle, pile(c.avant), pile(c.apres)])))}
<h2>Ce qui est solide, ce qui ne l'est pas</h2>
<ul><li><strong>Solide</strong> : les âges 2 à 4 (12 villes neuves), les attentes des recherches, la cause des échanges jamais ouverts.</li>
<li><strong>Moins sûr</strong> : l'âge 5 vient de 7 villes reprises ; j'ai écarté les 5 autres, faussées par l'arrêt. L'âge 6 vient de 12 villes reprises avec des réserves pleines : une ville neuve pourrait être plus lente.</li>
<li><strong>Supposé</strong> : que les minutes d'attente retirées soient vraiment gagnées, à moitié au moins. D'où les deux chiffres « entre ».</li>
<li><strong>Restent faibles</strong> : la bande magnétique avant l'âge 7. Cuir, dynamo, chaudière et batterie ont de nouveaux usages, mais le maire en garde toujours une grosse réserve, et la dynamo sert un peu moins dans l'antenne.</li></ul>
<h2>Contrôles</h2>
<ul><li>Un nouveau script ouvre les âges un par un : première halle, pièces, agrandissements, centrales, recherches, étapes et quêtes. Il retrouve les cercles qui avaient bloqué la tournée 16.</li>
<li>Types, réglages, analyse des règles (0 erreur) et tests des règles, des recherches, des quêtes et des échanges : tous passent, sans en assouplir un.</li></ul>
<p>Le travail des deux premières passes est dans <a href="../archive/balance/rapport-passe2.html">rapport-passe2.html</a>.</p>`;
Deno.writeTextFileSync(`${ICI}../../notebook/balance/rapport.html`, page("Équilibre, troisième passe", html + await analysis(Deno.args.find((a) => a.startsWith("--notes="))?.slice(8))));
await build();
console.log(`rapport.html : ${n0(som("mesure"))} -> ${n0(som("prevu"))} min, écart ${ecart("mesure")} -> ${ecart("prevu")} %, villages ${villes(avant)} -> ${villes(apres)}`);
