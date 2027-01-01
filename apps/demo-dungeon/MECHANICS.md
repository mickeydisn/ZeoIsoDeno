# Les mécaniques des jeux : étude et plan (2027-01-01)

La page « Documentation » (`web/js/docs/`) est la liste de ce que les jeux ont de particulier. Avant cette passe, elle ne
couvrait que 4 jeux sur 9 (Donjon, Mission, Incendie, Fête).

## 1. L'état des lieux

| Jeu | Lieux | Ce qui change d'un lieu à l'autre | Diagnostic |
|---|---|---|---|
| Donjon | 7 âges | 1 règle, 1 arme de départ, 1 protection, 2 armes trouvées, 3 monstres, 1 boss, des sceaux | Riche. Les sceaux se répètent : 4 sortes pour 7 donjons. |
| Mission | 8 peuples | 1 règle, 1 outil, 1 guetteur, 3 gardes, 1 butin | Le mieux fourni : tout est différent. |
| Incendie | 7 âges | 1 règle, des matières dangereuses, des cadeaux | 4 dangers au même effet (« explose après un compte à rebours »). Un même cadeau sous 3 noms fait 3 lignes. |
| Fête | 7 âges | 1 règle, 1 façon de chercher, 1 grognon, des cadeaux | Gâteau et Sablier dans 6 quartiers sur 7 : les cadeaux ne surprennent plus. Rien de commun avec les autres jeux. |
| Livraison | 7 âges | 1 obstacle ou bonus de carte | Varié, mais absent de la documentation. |
| Horde, Métro, Mauvais Coups, Fonderie | — | pouvoirs, aides, métiers, pièces | Variés, mais absents de la documentation. |

## 2. Ce qui ne va pas, et ce que l'on fait

### Fusionner (un seul effet = une seule ligne)
- Cadeaux de l'incendie : « Grande outre / Grande cuve / Double réservoir » deviennent une ligne avec son nom par âge ;
  de même pluie, manteau, aide, tonneau, seringue.
- Armes du donjon : une arme et ses formes (Marteau / Masse ardente, Foudre / Chaîne d'arcs…) sur une ligne.
- La catégorie « Missions » contenait en réalité ce que l'on vole : elle s'appelle « Butins ».

### Différencier (deux noms = deux effets)
- Coupole qui saute : elle sème des braises bien plus loin.
- Chaudière : elle te projette au loin.
- Huiles et fioles : elles laissent une flaque qui reprend feu.
- Réservoirs de la fusée : tout le quartier saute (déjà le cas, maintenant dit).

### Partager entre les jeux (on retrouve un outil connu ailleurs)
- Fête : le **Pétard** et le **Leurre** des Missions ; « Musique » devient les **Bottes légères** de l'Incendie (même effet, un seul nom).
- Donjon : le **Sceau du colis** (porter sans pouvoir esquiver, comme en Livraison).
- Documentation : un bouton « Dans plusieurs jeux » montre ces liens.

### Créer
- 2 sceaux : les **braseros** (à allumer tous avec des coups chargés) et le **colis**, placés pour que chaque âge ait un mélange à lui.
- 3 cadeaux de fête (Pétard, Leurre, **Cœur**), répartis pour que chaque quartier ait son mélange ; Gâteau et Sablier plus rares.
- 1 grognon : **à l’oreille fine**, les yeux fermés : il n’entend que la file qui marche (comme certains gardes des Missions).

### Compléter la documentation
Livraison, Horde, Métro, Mauvais Coups et Fonderie y entrent, lus dans les données des jeux.

## 3. Laissé tel quel, et pourquoi
- Les armes reprises d'un donjon à l'autre : c'est le partage voulu, et elles changent de forme.
- « Le vent tourne » (Incendie et Mission) : même idée, deux effets, une seule ligne.
- Les équilibres (points, vies, temps) : non jugés à la main ; à essayer au téléphone.

## 4. Deuxième revue : Mission, Livraison, Mauvais Coups

| Jeu | Diagnostic | Changement |
|---|---|---|
| Mission | Règle, outil, guetteur et gardes différents partout, mais rien à ramasser : ni bonus ni protection, le même déroulé 8 fois. | Des trouvailles à ramasser, un mélange par peuple : Bottes légères, Pas feutrés, Manteau gris, Seconde chance. |
| Livraison | Un obstacle par carte, mais le joueur ne fait que porter : aucun bonus, aucune protection, rien de commun avec les autres jeux. | Des trouvailles sur les rues, un mélange par carte : Sablier, Bottes légères, Dos solide, Cœur, Brouilleur. Elles reviennent après 20 s. |
| Mauvais Coups | 14 pouvoirs, 10 traqueurs : varié. Mais deux noms pour des choses connues ailleurs. | « Fumigènes » devient « Pot fumigène », « Bonnes jambes » devient « Bottes légères ». Un pouvoir de plus : le Leurre, que laisse le bond. |

Les mêmes noms font ainsi une seule ligne dans la documentation : Bottes légères (Fête, Incendie, Mission, Livraison,
Mauvais Coups), Cœur et Sablier (Fête, Livraison), Manteau gris, Pas feutrés et Seconde chance (Mission, Mauvais Coups), Dos solide
(Livraison, Mauvais Coups),
Brouilleur (Mission, Livraison), Leurre (Fête, Mission, Mauvais Coups).

## 5. Troisième revue : un seul nom, un seul effet, un seul dessin

| Avant | Maintenant |
|---|---|
| Bouclier (métro), Champ de force (donjon), Cœur | Cœur : encaisse un coup (le donjon en donne trois) |
| Azote liquide, Berceuse, Temps arrêté | Gel : ce qui menace s’arrête |
| Farandole, Manteau de cuir, le bouclier du bâtiment sauvé | Intouchable |
| Gâteau, Ville allumée | Points doubles |
| Clochette | retirée : c’est le Pétard |
| Poignée de sable | Pot fumigène |
| Pot de miel | Leurre |
| Pétard de la mission | Caillou (le Pétard reste à la Fête, il réveille les maisons) |
| Orage de l’Incendie (il pleut), Orage de la Horde (des éclairs) | Pluie et Orage : deux effets, deux noms |
| Œil sûr, Œil de chat | Main sûre et Œil de chat |

Les dessins communs sont dans `web/js/shared/signs.ts` : ajouter un nom là suffit pour qu’il ait partout le même.

## 6. Trois outils de mission neufs

Après les fusions, trois outils servaient deux fois. Chaque peuple a de nouveau le sien : 8 outils, 8 effets.

| Outil | Peuple | Ce qu’il fait, et que rien d’autre ne fait |
|---|---|---|
| Grappin | Mineurs (à la place du Caillou) | Déplace le joueur, par-dessus les murs. |
| Piment | Nomades (à la place du Pot fumigène) | Fait fuir les gardes du nuage, même en pleine poursuite. |
| Mur gonflable | Laboratoire (à la place du Leurre) | Ferme un passage 8 s : les gardes contournent. Dans la grande partie, le joueur le traverse. |

## 7. Chaque chose vient d’un bâtiment

Chaque bâtiment d’un deck porte au moins une chose de cette documentation ; posé dans une arène, il l’y apporte. La Grande Arène reprend les choses telles quelles. Dans Les Mauvais Coups et Sept âges, un bonus est la même chose ou une variante, ouverte par le bâtiment qui la porte. Le détail et les exceptions : `ARENAS.md`, partie 5.
