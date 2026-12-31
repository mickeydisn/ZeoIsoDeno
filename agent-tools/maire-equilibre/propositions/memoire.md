# Proposition d'équilibre des ressources : mémoire du travail (2026-12-31)

Demande : analyser les 12 parties de la tournée 15, proposer des règles douces (science, objets complexes, échanges),
sans jouer de partie et sans toucher `iso-config/`, `libs/`, `apps/`. Résultat : `rapport.html`, `regles/`, `changements.json`.

## Ce que le jeu fait (lu dans le code)
- Le jeu allège les prix (`libs/engine/game/day/pace.ts`) : dès l'âge 2, un coût de 4 ou plus est multiplié par 0,6 ; ateliers
  deux fois plus rapides ; étapes des monuments par 0,4. `lib/regles.ts` lit les règles telles qu'elles sont jouées.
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
4. Deux bases de temps : les 12 villes recomptées (`lib/rejeu.ts`, 497 -> 493 min, âges 2 à 6) et le graphe complet (595 -> 622 min).
5. Échanges (deuxième passe) : un voyage rend 1,4 fois le travail apporté, plus le temps du marchand, plafond 1,5 au départ, 2,25 au plus haut ;
   1 marchand par route, 2 par comptoir, arrêt de 10 s, un avant-poste grandit dès l'âge 4. Un avant-poste n'échange que des biens de son âge
   ou d'avant (règle du moteur, commit 816d18300). La nourriture dans une partie des échanges seulement, celle qui sert peu ; le reste prend ce qui dort.
   Bonus à changer dans `libs/` par le propriétaire (`rangs.ts`, `lib/bonus.ts`) : +10 % par rang, +10 % Métiers, arrondi vers le bas.
6. Suppositions (à confirmer par une tournée) : moitié des réserves dormantes utilisable, moitié de la sciure libre brûlée (31 % mesurés),
   route ouverte 60 % de l'âge, âge 7 au rythme de l'âge 6.

## Deuxième passe : durée des âges, biens délaissés, échanges (2026-12-31)
- Demande : âges 2 à 7 de durée proche, biens peu utilisés, échanges utiles mais jamais obligatoires ; sans échange, 10 à 20 % de temps en plus.
- Ce qui fait durer un âge : l'ouverture de la dernière chaîne que son monument demande, bien plus que la quantité (`oeuvres.ts`). Âge 2 :
  goudron et fer vers 120 min. Changer la quantité de science seule ne change presque rien.
- Un monument est payé par ses étapes seulement ; le premier graphe comptait aussi le prix du bâtiment (corrigé dans `lib/graphe.ts`).
- `durees.ts` : moyenne de deux calculs (travail, monument). Sans échange, âges 2 à 7 à 10 % de leur moyenne au plus (35 % aujourd'hui). L'âge 1 reste court.
- `gains.ts` : une ville garde 2 à 5 routes selon l'âge (supposé), sans train ; sans échange, +10,5 %. L'erreur des calculs est de 7 à 14 %.
- `controle.ts` refait tous les prix sans aucun avant-poste : tous payables.
- Une recherche ne peut demander que des biens garantis par ses parents : batterie, conserve et traverse vont dans les pièces, étapes et ateliers.
- Beaucoup de biens dorment à cause des réserves du maire (60 à 150 pièces de chaque) : aucun prix ne corrige cela. Non touché.
- `donnees/premiere.json` garde les chiffres de la première proposition, pour comparer.

## État
Appliqué au jeu le 2026-12-31 (commit 52fa9357b), joué dans la tournée 16 (`../tournees/tournee-16.html`).
`appliquer.ts` : tout est « déjà » en place, 0 conflit.

## Ce que la tournée 16 a corrigé et appris
- Deux cercles que `controle.ts` ne voyait pas (il ne lit ni `asks`, ni la première pièce `first` d'un quartier) : batterie dans les blocs
  de l'âge 6 (avant de jouer) ; caisse dans `hall5`, traverse dans `hall6` (12 villes sur 12 arrêtées à l'âge 5). `rules_reach_test` voit les deux.
- La première pièce d'un quartier neuf ne demande jamais un bien fait dans ce quartier. Un quartier tiré d'un ancien la reçoit payée :
  c'est pourquoi quelques villes avaient passé la première halle.
- Durées mesurées, âges 2 à 6 : 99, 134, 95, 113, 157 min (prévu avec échanges 106, 91, 86, 84, 93). L'erreur du calcul est donc bien plus
  grande que 7 à 14 % aux âges 3, 5 et 6 : il ne compte pas les attentes (charnière, fiole de suie ; dépêche, batterie, radio).
- 23 objets complexes : 30 % servis avant, 47 % maintenant (19 objets, 38 -> 63 % au calcul).
- Suppositions vues : échanges bien plus rares que supposé (4 villes sur 12 n'en font aucun), aucun train, aucun village d'après l'âge 3.
