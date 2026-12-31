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
5. Échanges : valeur rendue = travail apporté + temps du marchand, plafond 1,4 à tous les âges ; marchands : 30 % au plus de l'usage d'un
   bien à l'ouverture, 50 % visés pour un village plein ; 2 marchands par route, 4 par comptoir, arrêt de 20 s. La pile de 60 reste le frein.
   Corrigé le 2026-12-31 : le moteur multiplie ce qui est donné par rang (1 à 4) x 1,5 (Métiers), oublié au premier calcul (`rangs.ts`,
   `lib/bonus.ts`). Proposé, à faire dans `libs/` par le propriétaire : +10 % par rang, +10 % Métiers, arrondi vers le bas. Au plus 2,1.
   Un village n'est compté plein (rang 3 et 4) qu'un âge après son ouverture : il faut 8 groupes, à 4 minutes d'écart.
6. Suppositions (à confirmer par une tournée) : moitié des réserves dormantes utilisable, moitié de la sciure libre brûlée (31 % mesurés),
   route ouverte 60 % de l'âge, âge 7 au rythme de l'âge 6.

## État
Fini le 2026-12-31. `appliquer.ts --ecrire` n'a jamais été lancé : c'est au propriétaire de décider. Page non regardée dans un navigateur.
