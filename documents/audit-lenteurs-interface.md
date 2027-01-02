# Audit des lenteurs quand on pose des choses (31 décembre 2026)

Ville d'âge 7 : 380 bâtiments, 6 600 cases de chemin, 1 058 cases de rail, 15 gares. Quatorze gestes faits à la souris
dans la vraie page, un à la fois. Une image dure 16 ms : au-delà d'environ 30 ms, on voit un accroc.
Une seule mesure par geste et par version : un écart de quelques ms ne veut rien dire.

## Avant et après

« Geste » : le calcul à chaque case survolée (valeur courante). « Clic » : la pose elle-même.
« Pas suivant » : le premier calcul des règles juste après.

| Geste | Geste (ms) | Clic (ms) | Pas suivant (ms) |
|---|---|---|---|
| Rangée de bâtiments | 31 → 27 | 22 → 19 | 56 → 26 |
| Quartier | 22 → 14 | 51 → 39 | 59 → 35 |
| Petit bâtiment | 9 → 6 | 40 → 24 | 56 → 23 |
| Démolir | – | 42 → 20 | 68 → 26 (le plus long) |
| Annuler un chemin | – | 38 → 18 | 77 → 57 (le plus long) |
| Gare | 2 → 1 | 14 → 8 | 47 → 19 |
| Rails | 7 → 5 | 5 → 6 | 42 → 26 |
| Canal | 8 → 5 | 43 → 46 | 41 → 41 |
| Effacer un chemin | 18 → 21 | 16 → 17 | 38 → 21 |
| Améliorer un chemin | 2 → 0 | 16 → 16 | 34 → 20 |
| Chemin | 4 → 5 | 13 → 13 | 32 → 32 |
| Chemin large | 4 → 4 | 10 → 10 | 20 → 34 |
| Chemin aplani | 7 → 8 | 10 → 11 | 22 → 20 |
| Terrain | 1 → 1 | 16 → 14 à 33 | 11 → 9 |

Rien ne prend des secondes. Les pires gestes étaient ceux qui posent ou retirent un bâtiment.

## Corrigé

1. **Toute la carte des routes refaite à chaque bâtiment posé ou retiré.** Seul le voisinage est maintenant recalculé.
2. **Les règles et l'affichage s'effaçaient l'un l'autre leur carte des routes** : elle était refaite en entier bien plus
   souvent que nécessaire. Chacun garde la sienne.
3. **Recherche de la place libre** sous la souris : deux fois plus rapide, mêmes réponses.
4. **Trajets des marchands** cherchés à nouveau dans toute la ville après chaque bâtiment : gardés si rien n'a bougé pour eux.
5. **Chemin posé tout seul** entre un nouveau bâtiment et le village : la ville entière n'est parcourue que si besoin.
6. **Niveaux du sol** retrouvés directement, au lieu de relire toute la liste pour chaque case.
7. **Terrains gardés libres autour des quartiers** : gardés en mémoire quartier par quartier.

8. **Pauses de 100 à 230 ms** dans les 15 premières secondes d'une grande partie : le jeu cherchait d'un coup le terrain des
   14 villages voisins. Il le cherche maintenant par petits morceaux. Images de plus de 100 ms en 25 s, sur trois essais :
   2, 5 et 5 avant, 1, 2 et 1 après ; la pire passe de 177-205 ms à 108-137 ms. Le chargement des images n'y était pour rien.

Le canal et la pose de bâtiments en rangée, lents eux aussi, ont été retirés du jeu.

## Reste à décider

- **Quartier, clic** (39 ms) : la mise en forme du terrain autour, dans un dossier du générateur que je ne devais pas toucher.
- **Annuler** : un pas à 57 ms reste possible.
- **Lu dans le code, coût non mesuré** : l'aperçu des rails recopie toute la voie à chaque image ; l'aperçu du sol
  des quartiers et la recherche des cases au bord de l'eau sont refaits très souvent.

## Preuve que les règles n'ont pas changé

Mêmes états finaux, à l'identique, avant et après : 400 pas sur deux villes, et 80 actions mêlées sur deux autres.
Chaque carte des routes mise à jour a aussi été comparée à une carte refaite en entier sur trois villes (163 fois) : aucun écart.

## Deuxième passe : les fenêtres et les menus

Même ville, dans la vraie page. Une seule série de mesures après correction (trois essais avant, un à trois après).

| Action | Avant (ms) | Après (ms) |
|---|---|---|
| Commander un bloc dans un quartier | 381 | 65 |
| Ouvrir la recherche, première fois | 525 | 258 |
| Bâtiment fermé, vers sa recherche | 168 | 161 |
| Menu pause (Échap) | 230 | 10 |
| Onglet Échanges, première fois | 258 | 173 |
| Onglet Échanges, ensuite | 80 | 11 |
| Onglet Ateliers d'un quartier | 55 | 24 |

1. **Commande d'un bloc** : la carte des routes était refaite pour chacune des 28 réserves. Une seule sert maintenant.
2. **Recherche** : l'arbre entier était redessiné à chaque image reçue, et l'âge de chaque recherche recalculé sans arrêt.
   Il est redessiné au plus une fois par seconde, et l'âge est gardé.
3. **Pause et tri du sac** : la partie est préparée à côté de la page, puis écrite un instant plus tard. Quitter la partie ou la
   page l'enregistre toujours tout de suite.
4. **Échanges** : les réserves liées sont cherchées une fois pour les 14 villages.
5. **Pied « Ton sac »** : le quartier entier était recopié pour chaque objet du sac. Une copie par bâtiment sert pour tout le dessin.

Rapides, rien à faire : bâtiments simples, menu Construire, survol, récolte, zoom, rotation, marche, trains, ville.
Restent lents : Ctrl+clic pour tout ranger dans une réserve (90 à 130 ms), première ouverture de la grande carte (une image de 200 ms).
Non mesurés : ajouter ou retirer un ouvrier, fenêtre « Parties », vraie carte graphique, téléphone.
