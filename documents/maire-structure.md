# Le code du maire : sa structure

Refait le 29 décembre 2026, en 7 étapes. Dossier : `libs/engine/game/mayor/`.

## Les étages

```
mayor/
  brain.ts  le chef d'orchestre : regarder, choisir, faire
  see/      ce qui est     la ville, et son index (par numéro, quartier, poste)
  know/     ce qu'il sait  prévision, trajets, bilan du jour, mémoire, leçons, réglages
  wish/     ce qu'il veut  un fichier par sujet : buts, vie, biens, mieux-être
  lever/    ce qu'il peut  un fichier par moyen : poste, réserve, maison, porteurs, pépinière…
  choose/   ce qu'il fait  l'arbitre, la bourse, les refus
  act/      les mains      construire, porter, creuser, équipes
  place/    où             terrain, rues, quartiers, ponts
```

- **Ajouter une idée** : un fichier (ou une fonction) dans `wish/`, une ligne dans `wish/list.ts`.
- **Ajouter un moyen** : un `Lever` (`lever/lever.ts`) dans un fichier de `lever/`, et son nom dans une ligne de `lever/ways.ts` (un objet manque, par cause) ou de `lever/forNeed.ts` (un besoin des habitants).
- **Ajouter un travail des mains** : une ligne dans `act/jobs.ts`.
- **Condition de départ d'un atelier** (premières bêtes, graines) : son travail est en tête de `act/jobs.ts` ; tant qu'elle manque, 1 personne et pas d'agrandissement (`roomOf`, `know/chain.ts`).
- **Changer un réglage** : `know/habits.ts`, rangé par étage (`know`, `lever` et `act` dans `know/habits/`). On l'essaie sans toucher au code avec `--set=wish.links=8`.
- Aucune décision ne lit le texte d'un libellé : elle lit des champs (`topic`, `sort`, `build`, `item`).

## Comment il choisit

1. Chaque souhait dit ce qu'il vaut, sur une seule échelle : la part du temps de la ville.
2. L'arbitre prend le plus fort, moins ce que son prix enlève à l'âge, et moins s'il faut attendre longtemps pour payer.
3. Ce qui manque pour le payer devient un souhait à son tour.
4. La bourse met de côté pour les premiers souhaits. Une attente sans fin est abandonnée pour une autre solution.
5. **La leçon** (`know/lessons.ts`) : un quart de jour après chaque action, il regarde si le souhait pèse moins. Ce qui aide plus que la moyenne est cru davantage (jusqu'à × 1,3), ce qui n'aide pas l'est moins (jusqu'à × 0,7). C'est gardé avec la partie.

Il reste trois refus (`choose/rules.ts`), chacun avec sa raison : les dernières cordes, une poignée de commandes sans porteurs, pas deux fois la même pièce.

## Vérifier

| Outil | Commande |
| --- | --- |
| 13 villes figées, 3 min de jeu (30 s) | `deno run -A --no-check agent-tools/simulations/moments.ts` |
| Les mêmes, 12 min de jeu (1 min) | `… moments.ts --minutes=12` |
| Essayer un réglage | `… moments.ts --minutes=12 --set=know.ahead=20` |
| Enregistrer un changement voulu | `… moments.ts --minutes=12 --keep` |
| Voir ses choix, ceux écartés et ses leçons | `… moments.ts --out=<dossier>`, fichiers `.appris` |

Même code, mêmes ordres : une ville « DIFFÉRENT » veut dire que les choix ont changé.

## Ce que les étapes ont donné

| Étape | Résultat |
| --- | --- |
| 1 à 6 (ranger) | ordres identiques sur les 13 villes, 3 et 12 minutes ; `brain.ts` passe de 939 à environ 240 lignes |
| 3 (index) | presque aucun gain de temps : le temps part dans le moteur et dans la recherche de place des quartiers |
| 7 (leçon) | sur un jour de jeu, 13 villes : quêtes 982 → 983, recherches 903 → 903, étapes de monument 89 → 90, sans métier 253 → 227 |

La leçon ne fait donc pas encore jouer nettement mieux : un jour est court pour apprendre. Son effet sur une partie entière n'est pas mesuré.

Essayé et laissé de côté : compter dans l'attente les commandes déjà en cours (mieux à l'âge 2, moins bien aux âges 3 et 5) ; juger après 12 minutes au lieu de 6 (un peu moins bien). Retirées : l'exception des planches et celle d'un seul niveau à la fois, qui ne changeaient presque rien.

## Encore ouvert

- La ville va 5 à 8 fois moins vite que le graphe idéal.
- Le maire du joueur (`cityMayor/`, `streets/`) n'a pas été touché.

## Pourquoi les ateliers attendent (mesuré sur 12 villes, un jour de jeu)

- Un ouvrier d'atelier travaille 13 % de son temps et attend une matière 30 % du temps ; 14 % du temps, l'atelier est plein.
- 63 % du temps où la matière manque, elle est déjà en réserve, mais loin : 40 à 95 cases entre la réserve et l'atelier.
- Le stock d'entrée d'un atelier dure 12 à 60 secondes, un trajet de porteur 2 à 16 minutes. C'est la durée du trajet qui limite.
- Fabriquer 10 % de plus ou de moins n'a presque pas changé les quêtes et les recherches en un jour : l'attente des ateliers n'est donc peut-être pas ce qui freine l'âge.

| Essayé | Résultat |
| --- | --- |
| Tas « Importer » près des ateliers, rempli d'avance | +2,9 % de biens en moyenne (4 passages avec, 5 sans, 6 villes), sous le hasard (environ 4 %) : retiré |
| Beaucoup de ces tas, ou un tas pour les produits finis | aucun gain : retiré |

Un seul passage ne prouve rien : d'un tirage à l'autre, les biens fabriqués varient de plusieurs pour cent. Pour juger une idée, comparer au moins trois tirages (`--set=know.review=1215`, puis 1245, 1260).

## Ce que les quêtes attendent (mesuré sur 13 villes, un jour de jeu, relevé toutes les 5 secondes)

| La quête en cours attend | Part du temps |
| --- | --- |
| Une matière à produire (cuivre, pierre taillée, caisses…) | 26 % |
| Un quartier ou un bloc que la ville peut payer, mais qui n'est pas posé | 21 % |
| Son quartier, pris par une autre commande | 15 % |
| Des pièces qui existent déjà, à porter | 14 % |
| Le monument : travail ou fête (10 %), habitants (5 %) | 15 % |
| Autre | 9 % |

- Les 21 % se coupent en deux. 12 % : le maire a noté « pas de place » (marché, caravansérail, camp de pierre ; la moitié vient de la seule ville `a2-terre-pauvre`). 9 % : rien ne manque, mais ses mains sont prises. Pour `m_cite`, 7 minutes entre « payable » et « posé », alors que la place était trouvée du premier coup.
- Le maire passe 42 % de son temps à porter des pièces aux quartiers, et 2 % à faire le souhait qu'il a choisi.
- Ces parts disent où passe le temps, pas ce qu'on gagnerait : une cause enlevée peut en découvrir une autre.

### Essai : la quête payable avant le portage (retiré)

Quand ses mains sont occupées, le maire réfléchit « au loin » toutes les 30 secondes (`afar`, `brain.ts`) et marque `think`. De retour, il saute donc le tour où il poserait la quête (`THINK`, 20 secondes). Deux versions essayées, 13 villes, un jour, trois tirages (totaux moyens, départ compris) :

| | Quêtes | Recherches | Payable, pas posé |
| --- | --- | --- | --- |
| Avant | 984 | 909 | 31 min |
| Quête d'abord, petits travaux arrêtés | 988 | 904 | 14 min |
| Quête d'abord, petits travaux finis | 986 | 905 | 19 min |

L'attente baisse de moitié, mais ce qui est gagné en quêtes est perdu en recherches (surtout `a1-montagne` et `a2-grande`) : pas de gain net, retiré. La cause de cette perte n’est pas cherchée ; arrêter ou non les petits travaux n’y change rien.

### Gardées ensuite

- **La quête n'est plus mise de côté 30 minutes** (`memory.barred(act, firm)`) : l'interdit « attendu en vain » ne touche plus la quête en cours.
- **Le premier poste d'un camp compte aussi ce qui pousse autour de son départ** (`fed`, `place/quarters/fit.ts`). Les deux ensemble, trois tirages : quêtes 984 → 999, recherches 909 → 914 ; `a2-terre-pauvre` 31 → 37.
- **Un quartier étouffé est démonté et reposé ailleurs** (`upkeep.restart`) : entre la pose et le premier bloc, ses voisins peuvent pousser tout autour. Il attendait alors sans fin, et la quête du marché avec lui (plus de 140 minutes). Reprise juste avant : 104 → 143 quêtes en 12 minutes de jeu.

## Plus aucun nombre d'habitants demandé (29 décembre 2026)

Les 27 étapes des monuments ne demandent plus d'habitants, et les quatre quêtes de population (60, 200, 330, 580) sont parties. Restent la première personne accueillie et la première au travail (tutoriel). Le maire ne vise plus aucun nombre : il bâtit des lits pour ceux qui n'en ont pas, et pour des nouveaux seulement quand moins de `lever.fewFree` personnes sont libres.

Ce qui l'a montré : avant, un quart à la moitié des habitants n'avaient pas de métier (155 sur 304 dans une ville arrêtée au phare).

## Le courant et le rythme (29 décembre 2026, suite)

Étude des cinq villes gardées : l'H2 prend 110 à 180 minutes parce que presque personne n'est libre (5 %), et l'H5 puis l'H6 perdent un tiers de leur temps sur des machines sans énergie.

- **Cause.** Le maire cherchait des moteurs, des centrales et des poteaux à poser seuls. Ils n'existent plus que comme blocs de quartier : aucune panne n'était jamais réparée.
- **`place/currents.ts`** compte l'énergie : la vapeur reste dans son quartier, le courant passe de poteau en poteau et entre dans tout quartier à portée.
- **Une machine vient après ce qui fait son énergie.** `quarters.next()` pose d'abord le moteur ou la centrale. Sans place pour eux, le quartier compte comme sombre et un autre est cherché.
- **`lever/power.ts`** apporte le courant aux quartiers qui n'en font pas (laboratoire de radio) : un quartier à poteaux à côté, ou un laboratoire à côté d'un poteau.
- **Ce que vaut une panne** monte avec le nombre de gens arrêtés par elle.
- **Règles changées :** un habitant toutes les 60 s au lieu de 90. Quatre recettes : lingots, pierre taillée et verre donnent 2 pièces, la pièce de chaudière prend 2 aciers.
- **Quai de l'entrepôt H5 :** la spécialité « outils » est retirée (accord du 29 décembre), `m_rack6` et neuf blocs redeviennent possibles.
- **Journal des étapes :** `agent-tools/simulations/longGame.ts` écrit `etapes.jsonl`, avec le temps de chaque âge, quête, recherche et étape de monument.

## Ce qui bloquait l'H6 (29 décembre 2026, soir)

- **Suites de métiers** (`place/quarters/fit.ts`, `crowds`, réglage `lever.lines`). Un atelier peut en demander deux autres dans son quartier (traverses, ossatures, planches). Un quartier garde ses dernières places pour la plus longue suite attendue.
- **Courant du laboratoire** (`lever/power.ts`, `Land.byPole`). Un poteau ne porte qu'à 7 cases. Le nouveau laboratoire commence donc dans sa portée, ou nulle part. Avant, il était posé 27 à 235 cases plus loin.
- **Près des fournisseurs** (`lever/stores.ts`, `feeds`, réglage `lever.feeds`). Un nouveau quartier d'ateliers se place là où le chemin vers tout ce qu'il utilise est le plus court. Gain pas encore prouvé.
- **Blocs impossibles** (`never`, `hopeless`) : le maire ne vise plus une quête qu'aucun quartier ne peut remplir, et le dit.
- **Porteurs ou ateliers** (`know.outpaced`) : si les ateliers, même à plein régime, font moins de la moitié du besoin, il en ajoute au lieu d'ajouter des porteurs. Pas de gain mesuré.
- **Garde-manger des ateliers** (`lever.larders`) : écrit, éteint, pas de gain clair.
- **Carte V-RK2Z2TQT :** 1 607 cuivres seulement, l'H6 y est impossible.
- **Canal :** `longGame.ts` écrit l'état de chaque partie dans `dist-parties/canal.log`, alerte après un jour sans progrès et arrête après deux.
- **Agrandir sans place** (`place/quarters/next.ts`, `next`) : quand la cour qui donnerait des places ne trouve pas de terrain, le quartier monte d'un niveau. Avant, le maire abandonnait et restait sans rien faire avec plus de 100 habitants libres.
- **Laboratoire qui tient** (`Land.grownThere`) : un quartier fondé pour une machine électrique n'est posé que là où elle a vraiment la place, vérifié avec le générateur.
- **Résultat :** M-QNX97W5P (`h6-montagne`) finit l'H6 à 960,5 minutes, 349 minutes après son début. C'est la première. Elle a été reprise plusieurs fois avec un maire corrigé, ce n'est pas une partie d'une traite.
- **Ordres du maire :** `suivi.jsonl` garde chaque commande et sa raison ; `INACTIF` dans le canal quand il ne commande rien pendant un jour.

## Charretiers, porteurs proches et journal (29 décembre 2026)

- **Porteur le plus proche** (`tripChoice.ts`, `NEAR`) : dans chaque priorité, un porteur sert d'abord ce qui est à moins de 60 cases de lui. Les priorités restent les mêmes.
- **Charretiers** (`lever/bonuses.ts`, `hauled`, réglage `lever.carters`) : leur bloc est un bloc bonus, il ne prend plus de place d'atelier. Le maire compte la marche qu'il épargne aux mineurs et aux cueilleurs. Avant, il en posait zéro ou un par ville.
- **Commander ce qui est demandé** (`place/quarters/`, `leads`, réglages `lever.aim`, `lever.whole`, `lever.retry`) : le maire vise un bloc et laisse passer ce que ce bloc demande, monte le quartier d'un niveau s'il le faut, et n'essaie pas sans fin un endroit qui n'existe pas.
- **Essai** (4 villes, 50 minutes chacune) : production par habitant +14 % avec les nouvelles règles, les charretiers et le porteur proche ; quêtes 38 au lieu de 44, recherches 64 au lieu de 68. Quatre villes, c'est peu : ces écarts peuvent venir du hasard.
- **Journal** (`longGame.ts`) : `suivi.jsonl` donne aussi `temps`, `arrets`, `porteurs`, `chantiers` ; `matieres.jsonl` donne, pour chaque matière, fait, utilisé, bâti et en réserve.

## Commandes perdues, quartiers gardés et trains (30 décembre 2026)

Joué ensuite dans les deux parties neuves : la vallée a terminé l'H6 avec ces changements, la montagne est encore en H6.

- **Terrain vérifié à temps** (`place/quarters/fit.ts`, `blind`) : le premier atelier d'un métier attendu n'est plus commandé derrière un autre bloc. Le maire attend que celui-ci ait poussé, puis demande au générateur si la place existe. Avant, le jeu annulait la commande sans rien dire (studio de bandes de M-QNX97W5P).
- **Blocs rendus** (`lost`) : le maire garde les commandes annulées faute de place, le journal les écrit dans `perdus`.
- **Quartier gardé** (`aimed`, `foreign`, `keptFor`) : un quartier fondé pour un atelier ne reçoit ni bonus, ni décor, ni courant qui ne lui sert pas, tant que cet atelier n'y est pas (40 minutes au plus).
- **Branches d'abord** (`next`, `suits`, `widens`) : pas de moteur ni de cour pour un atelier que les branches du quartier interdisent.
- **Recherches** (`act/studies.ts`, `order`) : la suivante est choisie même quand les mains du maire sont prises.
- **Porteurs** : pas de nouveau relais tant que trois places sont vides ; pas de nouveau charretier si la moitié n'ont rien à porter, ni dans un quartier desservi par un train.
- **Trains** (`lever/trains.ts`, `place/line.ts`, réglages `lever.train*`) : dès l'âge 4, le maire cherche le monorail, relie une mine à plus de 45 cases aux ateliers qui mangent son minerai, puis à une réserve. Quatre lignes au plus. La mine reçoit des postes et des mineurs pour remplir le train. Le journal écrit ce que les trains livrent dans `trains`.
- **Reste faible** : les trains partent peu remplis, environ 10 pièces sur 80.

## Hameaux lointains et navettes (30 décembre 2026, suite)

- **Quartier bloqué** (`place/quarters/fit.ts`, `stalled`) : un quartier n'est plus gardé pour un atelier dont une pièce manque et que personne ne fabrique encore.
- **Chacun son tour** (`choose/arbiter.ts`, `overdue`, réglage `act.turn`) : dans une grande ville les livraisons du maire ne finissent jamais, et ce qu'il devait fonder lui-même attendait toujours. Au bout de 2 minutes, la fondation passe devant.
- **Hameau** (`act/hamlets.ts`, `lever/trains.ts` `afar`) : dès l'âge 4, quand une matière manque et qu'aucun gisement n'est à portée des rues, le maire en choisit un au loin, celui dont la voie est la plus courte. Il charge tout avant de partir, puis pose une mine, des logements, un chemin et des réserves. Il rentre par les cols pour découvrir le terrain de la ligne.
- **Longue voie** (`place/farWay.ts`, `place/line.ts`) : le tracé cherche d'abord les cols et contourne les lacs, puis se pose morceau par morceau.
- **Payée par morceaux** (`lengthen`, gardée dans la mémoire du maire) : une ligne qui coûte plus de 300 pièces d'une même matière se pose bout par bout. Si le terrain a changé entre-temps, tout est repris et remboursé.
- **Navettes** (`lever/trains/shuttles.ts`) : ce qui compte est le débit multiplié par la distance, pas le nombre de porteurs occupés. `know/hauls.ts` `hands` en fait un nombre de porteurs épargnés. Une ligne est posée dès qu'elle en épargne 2 (`shuttleSpares`), à plus de 40 cases. Une réserve et ses deux meilleurs partenaires partagent une ligne quand le tracé existe. Six navettes au plus.
- **Moins de porteurs** : le nombre vient du plan des postes (plus bas).
- **Moins d'habitants** (`wish/life.ts`) : au-delà de 30 personnes libres, les familles en route ne font plus construire de lits. Ceux qui sont déjà là sans lit en reçoivent un.
- **Trains ×4** (règles `mono`) : 80 pièces par wagon, chargement ×4, 160 pièces aux ateliers d'un arrêt, un train plein (320) en attente à la mine.
- **Le train d'abord** (`mono/pickup.ts`, `tripChoice.ts`) : sur un trajet de plus de 40 cases, les porteurs laissent au train une pleine charge et ne prennent que le surplus. Au-delà de 60 cases, chaque case compte double dans le choix d'un trajet.
- **Terrain lointain** (`see/sight.ts` `veins`) : seul le monde du robot sait répondre. Dans la page du jeu, le maire ne cherche pas encore si loin.

- **Laboratoire sans courant** (`lever/power.ts`) : un laboratoire doit pousser à 7 cases d'un poteau. Le maire serrait ses quartiers électriques les uns contre les autres, et aucun laboratoire n'y tenait. Il retient maintenant les poteaux déjà essayés, attend que le nouveau poteau soit debout, et pose le quartier électrique suivant là où le terrain est ouvert.
- **Dernière place gardée** (`place/quarters/fit.ts`, `full`) : un atelier déjà présent ne prend plus la dernière place d’atelier d'un quartier quand un autre atelier attendu ne peut aller que là (7 ateliers radio, et plus de place pour le studio). Le quartier monte alors de niveau.

### Transports mesurés (4 sauvegardes d'H6, 6 à 9 minutes de jeu chacune)

| Trajet | Part des transports (pièces × cases) |
|---|---|
| Réserve vers atelier | 28 à 44 % |
| Atelier vers réserve | 16 à 20 % |
| Atelier vers atelier | 3 à 9 % |
| Mine ou récolte vers réserve | 7 à 25 % |

Les plus gros trajets entre deux quartiers portent 10 à 70 pièces par minute, un train peut en porter environ 80. Le portage fait par le maire lui-même n'est pas compté.

## Commandes effacées, chaînes complètes et archives (30 décembre 2026, soir)

- **Commandes effacées (bug corrigé)** : deux blocs commandés au même quartier dans la même seconde, le second effaçait le premier. Le maire croyait ensuite que son idée n'avait rien donné et la laissait de côté 75 minutes (poulies en vallée : 366 puis 441 min). La commande lit maintenant le quartier tel qu'il est au moment de l'ordre (`place/quarters/next.ts`), et une commande dont rien n'est sorti est redonnée après 3 minutes (`lever.lostAfter`).
- **Ce que tout attend** (`know/forecast.ts`, `holding`) : chaque chose compte combien d'autres ne peuvent pas commencer sans elle, par une recherche, le prix d'un atelier ou une matière. À partir de 3, elle passe presque aussi haut que la quête en cours (`WORTH.key`). En H5, les plans ouvrent tuyaux, chaudières, machines et rails.
- **Ateliers debout qui ne donnent rien depuis 10 minutes** : leur manque passe devant (`WORTH.still`).
- **Préparer l'âge suivant** (`nextAge`) : les 8 premières recherches de l'âge suivant et les ateliers qui font leur monnaie sont décomposés jusqu'à ce que la ville sait déjà faire (papier, engrenages, encre) : les réserves se remplissent avant le changement d'âge.
- **Places** : voir le plan des postes, plus bas.
- **Tout ce qui est en retard** prend aussi les places vides, tant qu'il y a des gens libres.
- **Moteur sans charbon** (`cold`) : le manque est le charbon, plus « pas de courant ». Avant, le maire commandait des ateliers et des moteurs de plus.
- **Moteurs (règle du 30 décembre)** : un moteur ne brûle du charbon que si une machine de son réseau travaille (un lot en cours avec quelqu'un, un bras ou un tapis qui porte). Le maire n'a plus à fermer les machines pour l'épargner.
- **Atelier plein loin des porteurs** (`relieve`) : le maire va chercher ce qui manque dès que l'atelier n'a plus la place d'un lot. Avant, il attendait 8 pierres taillées sur 8, et l'atelier s'arrêtait à 7.
- **Trains (règle du 30 décembre)** : un arrêt nomme 4 ressources au plus, un wagon est gardé pour chacune ; nommée deux fois, elle en a deux ; seule, elle a tout le train (`mono/slots.ts`). Les tas laissés aux postes et ce que les porteurs laissent au train suivent ce partage.
  - Le maire (`lever/trains.ts`) charge tout ce que la mine creuse et que la ville veut, avec plus de wagons pour ce qui manque le plus (`share`). Les navettes prennent jusqu'à 4 ressources dans chaque sens, et ne comptent comme porteurs épargnés que ceux de ce qui monte vraiment à bord.
  - Toutes les 4 minutes, `retune` règle à nouveau ses lignes : nouveaux postes de la mine, besoins, ce qui se porte encore à la main entre deux arrêts. Les lignes du joueur ne sont pas touchées.
- **Habitants** : les familles en route n'ont leurs lits que si moins de 8 % de la ville est libre (`wish.spareHands`).
- **Navettes en ville** : elles passent après tout le reste (`WORTH.shuttle`), elles prenaient le bois des ateliers.
- **Sauvegardes de passage d'âge** : elles gardent maintenant la mémoire du maire. Sans elle, une reprise ne voyait aucune réserve.

### Le journal
`reserves.jsonl` et `ateliers.jsonl` toutes les 5 minutes, `commandes.jsonl` à chaque étape d'un bloc commandé (`effacee` : donnée par le maire, jamais vue dans un quartier). `--blocked=1` arrête la partie quand une production nécessaire n'a rien donné depuis un jour de jeu (24 minutes). `waits.ts <dossier>` écrit le tableau des attentes par âge, avec la cause remontée le long de la chaîne.

## Se débloquer seul (`act/unstick.ts`, `act/scarce.ts`)

- **Bloqué** : la quête, ce que veut le premier souhait, ou le bout de la chaîne qui freine l'âge n'avance plus depuis 4 minutes.
- **Échelle** : la chaîne est descendue jusqu'à la ressource rare ; pour chacune (table de `scarce.ts`) : la libérer, en faire plus (`lever/ways.ts`), aller la chercher plus loin (atlas), puis changer de but.
- **Mémoire** (`Failures`, `know/aside.ts`) : une marche ratée n'est refaite que si ce dont elle dépend a changé. Une place refusée de même (terrain).
- **Bilan** : un geste contre le gaspillage, et les minerais qui vont manquer sont annoncés (`manque …`).
- **Journal** : quand tout a échoué, « bloqué … : il manque …, et pourquoi chaque marche a raté ».
- Aucune ressource ni aucun bâtiment n'y a de règle à lui.
- **Gisement suivant** (`raise`) : si le premier gisement n'a pas de place, le maire va voir le suivant tout de suite, même dans le brouillard.

## Quartier à l'étroit (`cramped`, `scrap`, 30 décembre 2026)

Un quartier encore vide qui n'a pas de terrain pour un métier attendu est démonté, sa place notée mauvaise : le suivant est
fondé ailleurs. `commission` ne recommande plus une mine que le jeu vient de rendre faute de place ; sans autre mine
possible, le quartier part aussi. Ville gelée `g7-mer`, invariant « attendu logé ». Reste : la recherche d'un départ près
d'un poteau (`land/search.ts`, `byPole`) a pris 38 s en une réflexion sur cette ville.

## Le plan des postes (`know/posts.ts`, 30 décembre 2026)

Un tableau, poste → gens, arrêt, priorité, recettes, raison. Il vient des buts : ce que la ville doit faire, la chaîne de
ce qui est attendu, les repas d'après le nombre de bouches, ce qu'on garde. Jamais de ce que les postes font à l'instant.

- **Refait** au bilan, ou sur un événement : quête, âge, recherche, bâtiment, gisement vidé, nourriture qui tombe, graine
  qui manque, bien attendu dont aucun poste n'est ouvert. Entre deux, un poste ouvert le reste et aucun chiffre ne baisse.
- **Gens** : un par métier utile d'abord, puis le reste, dans l'ordre faim, attendu, repas, buts, réserve. Un métier veut
  ce qui manque en `demand.minutes`, au rendement d'un poste qui a sa matière (moyenne des bilans). Postes lointains et
  mines d'un train : toutes les places.
- **Attendu** : une fois chacun servi, les gens qui restent prennent toutes les places des métiers qui font un bien attendu.
- **Graine** : un atelier fermé pour elle rouvre au plan suivant dès que les réserves en tiennent de nouveau assez.
- **Porteurs** : d'après les gens prévus aux ateliers et leur distance à la réserve.
- **Habitants voulus** : les gens du plan si tous les postes utiles étaient pourvus, plus la marge. Les lits et les départs le lisent.
- **Un seul écrivain** : `act/crews.ts`, qui n'envoie que ce qui change. L'échelle ne règle plus rien : elle dit un bien
  « attendu » (`posts.await`), qui passe devant au plan suivant, fait aussitôt.

Retirés : `busy`, `halted`, `steady`, `held`, `lately`, les `holds`, les leviers `closed`, `gluts`, `rivals`, `call` et
`shut`, les porteurs réglés par pas de 0,1, l'usage mesuré dans le chiffre à garder et la cadence mesurée dans le compte.
- **La façon la moins chère** (`know/ways.ts`) : un bien se compare en matière de base (miner ne coûte rien) ; une façon chère n'a de gens que si la moins chère manque ou ne couvre pas l'attendu.
- **Chiffre à garder** (`know/keep.ts`) : pour un bien fabriqué, jamais plus que ce que les buts connus prennent encore.
- **Habitants voulus** (`know/demand.ts`) : les porteurs viennent du plan, tout autre poste tenu compte, charretiers compris ; les lits fermés rouvrent quand ce nombre dépasse les habitants.
- **Train plein** (`lever/trains/lines.ts`, `keepRoom`) : si aucun arrêt ne prend le chargement, la réserve au bout de la ligne ne garde de places que pour lui, sauf si ses piles sont déjà choisies.
- **Terrain inconnu** (`place/quarters.ts`) : attendre derrière une commande ne vaut qu'après les autres quartiers et la fondation d'un neuf.
- **Monnaie des recherches** (`know/coin.ts`) : ce qui manque aux trois prochaines recherches du monument, et la chaîne qui le fabrique ; lu par `arbiter`, `purse`, `posts` et `jobs`.
