# Proposition d'équilibre des ressources : mémoire du travail (2026-12-31)

Demande : analyser les 12 parties de la tournée 15, proposer des règles douces (science, objets complexes, échanges),
sans jouer de partie et sans toucher `iso-config/`, `libs/`, `apps/`. Résultat : `../../notebook/balance/rapport.html`, `regles/`, `changements.json`.

## Ce que le jeu fait (lu dans le code)
- Le jeu allège les prix (`libs/engine/game/day/pace.ts`) : dès l'âge 2, un coût de 4 ou plus est multiplié par 0,6 ; ateliers
  deux fois plus rapides ; étapes des monuments par 0,4. `agent-tools/mayor/balance/lib/rules.ts` lit les règles telles qu'elles sont jouées.
- Le compteur `consumed` ne compte pas ce qui est bâti dans les quartiers (`growOrder`, niveaux). « Bâti » du journal est un reste
  (fait - consommé - stock) : la seule vraie preuve est de le comparer aux commandes de quartiers × leur prix.
- Une leçon prend une fiole ; les sortes avancent ensemble, en proportion ; s'il en manque une seule, la recherche s'arrête.
  L'archive d'un quartier de recherche ne garde que les choses de sa liste `archive` : à compléter.
- Un sous-produit (sciure, cendre) en trop est perdu : le tas plein n'arrête pas la chaîne.

## Décisions
1. Règles « avant » : commit 1c623b7ad (mêmes fichiers que 4db914d69, celui de la tournée). Règles « après » : fichiers du jour + changements.
2. Science : celle de son âge (au moins 60 %), une part de chaque âge d'avant, et souvent un objet complexe (dès l'âge 5, le double
   plus un, car ces objets dorment en stock). Exception : ce qui ouvre la science d'un âge ne peut pas encore la demander.
3. Bois de l'âge 4 : non baissé en soi ; ce sont les poutres (planches, clous) qui sont allégées, et le moulin à sciure prend du bois.
4. Deux bases de temps : les 12 villes recomptées (`agent-tools/mayor/balance/lib/replay.ts`, 497 -> 493 min, âges 2 à 6) et le graphe complet (595 -> 622 min).
5. Échanges (deuxième passe) : un voyage rend 1,4 fois le travail apporté, plus le temps du marchand, plafond 1,5 au départ, 2,25 au plus haut ;
   1 marchand par route, 2 par comptoir, arrêt de 10 s, un avant-poste grandit dès l'âge 4. Un avant-poste n'échange que des biens de son âge
   ou d'avant (règle du moteur, commit 816d18300). La nourriture dans une partie des échanges seulement, celle qui sert peu ; le reste prend ce qui dort.
   Bonus à changer dans `libs/` par le propriétaire (`ranks.ts`, `agent-tools/mayor/balance/lib/bonus.ts`) : +10 % par rang, +10 % Métiers, arrondi vers le bas.
6. Suppositions (à confirmer par une tournée) : moitié des réserves dormantes utilisable, moitié de la sciure libre brûlée (31 % mesurés),
   route ouverte 60 % de l'âge, âge 7 au rythme de l'âge 6.

## Deuxième passe : durée des âges, biens délaissés, échanges (2026-12-31)
- Demande : âges 2 à 7 de durée proche, biens peu utilisés, échanges utiles mais jamais obligatoires ; sans échange, 10 à 20 % de temps en plus.
- Ce qui fait durer un âge : l'ouverture de la dernière chaîne que son monument demande, bien plus que la quantité (`greatWorks.ts`). Âge 2 :
  goudron et fer vers 120 min. Changer la quantité de science seule ne change presque rien.
- Un monument est payé par ses étapes seulement ; le premier graphe comptait aussi le prix du bâtiment (corrigé dans `agent-tools/mayor/balance/lib/graph.ts`).
- `ageLengths.ts` : moyenne de deux calculs (travail, monument). Sans échange, âges 2 à 7 à 10 % de leur moyenne au plus (35 % aujourd'hui). L'âge 1 reste court.
- `tradeGains.ts` : une ville garde 2 à 5 routes selon l'âge (supposé), sans train ; sans échange, +10,5 %. L'erreur des calculs est de 7 à 14 %.
- `control.ts` refait tous les prix sans aucun avant-poste : tous payables (`--write` pour réécrire `donnees/controle.json`).
- Une recherche ne peut demander que des biens garantis par ses parents : batterie, conserve et traverse vont dans les pièces, étapes et ateliers.
- Beaucoup de biens dorment à cause des réserves du maire (60 à 150 pièces de chaque) : aucun prix ne corrige cela. Non touché.
- `agent-tools/mayor/balance/donnees/premiere.json` garde les chiffres de la première proposition, pour comparer.

## État
Première et deuxième passes : appliquées le 2026-12-31 (52fa9357b), jouées dans la tournée 16 (`../../notebook/archive/rounds/tournee-16.html`).
Troisième passe : appliquée le 2026-12-31, jouée dans la tournée 17 (`../../archive/maire/tournee-17.md`) ; âges 3 et 6 encore trop longs. Ne plus lancer `propose.ts` : il pèserait une deuxième fois des prix déjà pesés.

## Ce que la tournée 16 a corrigé et appris
- Deux cercles que `control.ts` ne voyait pas (il ne lit ni `asks`, ni la première pièce `first` d'un quartier) : batterie dans les blocs
  de l'âge 6 (avant de jouer) ; caisse dans `hall5`, traverse dans `hall6` (12 villes sur 12 arrêtées à l'âge 5). `rules_reach_test` voit les deux.
- La première pièce d'un quartier neuf ne demande jamais un bien fait dans ce quartier. Un quartier tiré d'un ancien la reçoit payée :
  c'est pourquoi quelques villes avaient passé la première halle.
- Durées mesurées, âges 2 à 6 : 99, 134, 95, 113, 157 min (prévu avec échanges 106, 91, 86, 84, 93). L'erreur du calcul est donc bien plus
  grande que 7 à 14 % aux âges 3, 5 et 6 : il ne compte pas les attentes (charnière, fiole de suie ; dépêche, batterie, radio).
- 23 objets complexes : 30 % servis avant, 47 % maintenant (19 objets, 38 -> 63 % au calcul).
- Suppositions vues : échanges bien plus rares que supposé (4 villes sur 12 n'en font aucun), aucun train, aucun village d'après l'âge 3.

## Troisième passe : ce que la tournée 16 a corrigé dans les règles (2026-12-31)
- Tables dans `pass3/`, liste dans `changements3.json` (71 changements), rapport `../../notebook/balance/rapport.html` ; l'ancien rapport est `../../notebook/archive/balance/rapport-passe2.html`.
- Cause des âges 3 et 6 trop longs : des recherches du chemin du monument demandaient un bien de leur propre âge, à peine découvert.
  Règle : une recherche qui mène au monument n'étudie que des biens d'un âge d'avant ; les pièces à côté peuvent garder les leurs.
- `recalibrate.ts` part des durées mesurées et retire ces attentes : 599 -> 517 min, plus grand écart à la moyenne 30 -> 9 %.
- Villages des âges 4 à 7 : le trajet (4 min) coûtait plus que le bien brut rapporté. `outpostWeights.ts` lit les villes enregistrées sans avancer
  le temps et refait le compte du maire : 0 ville sur 12 y trouvait un échange valable, 12 sur 12 maintenant.
- `reachable.ts` prouve que chaque âge s'atteint. Il a vu un cercle caché : traverse dans l'agrandissement de l'âge 6 (retirée).

## Pour la tournée 17
À surveiller :
- Âge 3 : `outils_fer` ne doit plus arrêter la file ; durée visée 96 à 115 min. La fiole de métal est la prochaine attente (18 min).
- Âge 6 : radio trouvée vers 35 à 45 min, batterie vers 80 à 105 ; durée visée 101 à 122 min.
- Âge 2 : 34 min d'attente de fiole de sève, laissées car l'âge a la bonne durée.
- Villages des âges 4 à 7 : combien ouverts, à quel âge. Le charbon de bois ne doit pas finir par manquer aux fours.
- Pas plus de la moitié de l'acier ou du papier d'une ville par les échanges (jamais mesuré avec ces valeurs).
Causes côté maire (non touchées, à corriger avant de jouer si possible) :
- `act/villages.ts`, `limits` : à chaque revue, un échange dont le bien ne manque plus est éteint, puis rallumé au manque suivant.
  D'où les 2 à 6 ouvertures par ville. Garder l'échange allumé et ne retirer que le marchand suffirait.
- `lever/villages.ts`, `venture` : un village n'est regardé que si un bien manque déjà et que la ville n'a pas de réponse en cours.
  Une route rentable peut donc rester fermée longtemps.
- `know/keep.ts` : le même plancher (160 à 235 pièces au début des âges 4 à 7) pour chaque bien encore demandé, qu'il en faille 5 ou 500.
  C'est la vraie cause des dynamos, batteries et bandes qui dorment ; aucun prix ne la corrige.
- `act/studies.ts` : une recherche affamée cède sa place après 2 min, mais seulement à une recherche payable tout de suite.
- `lever/trains/routes.ts` : une ligne de commerce n'est proposée que si un village demande au moins 2 marchands ; aucune en tournée 16.
