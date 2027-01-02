## L'idée en une phrase

Avec tes **cartes**, tu montes des arènes qui **récoltent** (Rempart), **transforment** (Fonderie) ou **font vivre** (Foyers),
puis tu cherches sur la **Grande Carte** l'équilibre qui débloque toute la technologie.

[dessin:boucle]

## Le déroulé

1. **Gagner des cartes** dans les cinq jeux d'action (un deck par lieu).
2. **Choisir les cartes** d'une arène et son rôle.
3. **Jouer l'arène** : la défendre, y poser la transformation, ou y faire vivre des habitants.
4. **La Grande Carte** fait le calcul : ce qui manque, ce qui est en trop, la science, la prochaine étape.
5. **Rééquilibrer** en changeant des cartes, jusqu'au bout de l'arbre.

## Les cartes : le vrai casse-tête

Chaque carte a **trois faces**. La même carte récolte, transforme ou nourrit selon l'arène où on la met.

[dessin:carte3]

Les règles :

- **Les faces se combinent comme on veut** : une même carte peut servir plusieurs fois, dans autant d'arènes qu'on veut.
- **Une arène, un rôle, une ou deux faces.**
- **Les nombres sont fixés par la carte.**
- **Les étoiles donnent un petit bonus** quand l'arène est bien exécutée. Je propose : à 2 étoiles elle prend 1 de moins, à 3 étoiles elle rend aussi 1 de plus.
- **Des accords** : deux cartes précises dans la même arène donnent un petit plus.
- **Le nombre de secteurs est compté** : c'est lui qui oblige à choisir.

### L'âge 1 (4 cartes, 12 faces)

Le Cœur donne au départ 1 bois, 1 pierre et 1 fibre. Les quantités sont calculées depuis les règles du jeu ISO (plus bas).

[dessin:faces]

## Les sept âges

Chaque âge a ses cartes (les decks de cet âge dans les cinq jeux d'action) et ses biens, **pris aux règles du jeu ISO** : ses
récoltes pour les Remparts, ses fabrications pour la Fonderie, sa fiole de science et son repas pour les Foyers.

### Le fond commun aux trois jeux

- **Un seul stock**, une seule liste de biens, comptés en parts.
- **Une même charpente à tous les âges** : 4 biens récoltés, 1 bien des champs, 2 armes, 1 fiole, 1 repas. Qui prend quoi
  ne change pas ; les biens et les nombres viennent des règles de l'âge.
- **Le Cœur** donne 1 de chacun des trois premiers biens de chaque âge atteint.
- **La science d'un âge ne fait avancer que cet âge.** Les secteurs des âges passés restent et continuent de tourner.
- **Les secteurs** : à chaque âge 5 de plus, et un sixième quand sa science atteint le premier palier.

### D'où vient chaque nombre

Les règles du jeu du donjon sont **déduites des règles du jeu ISO**, qui ne sont que lues. `deno task linked:rules` les
refait toutes (40 secondes) et écrit le fichier que les trois jeux lisent ; un test échoue tant qu'il n'est pas à jour.

| Déduit tout seul | D'où |
|---|---|
| Les âges et leur nom | les règles de l'âge |
| Les cartes de chaque âge, leur place dans la charpente | les decks des cinq jeux d'action, par âge et par jeu |
| Récolte d'un Rempart | réglage « récolte » ÷ temps ISO du bien |
| Armes usées | réglage « armes » ÷ temps ISO de l'arme |
| Ce qu'une Fonderie rend | réglage « fabrication » ÷ temps ISO du produit |
| Ce qu'elle prend | les minutes des entrées de la recette ISO × « part de la recette », partagées comme elles, ÷ temps de chaque bien |
| Ce qu'un Foyer consomme et cultive | réglage « maison » ÷ temps du bien |
| Science | temps des choses consommées par la maison ÷ 6 secondes |
| Accords | « fabrication » ÷ 6 en pièces ; en science, un quart d'un usage de maison |
| Les cinq réglages de chaque âge | le générateur les cherche pour que les conditions tiennent avec les plus petits nombres |
| Les paliers de science | un secteur de plus : la meilleure science avec 5 secteurs ; âge suivant : 9/10 de la meilleure avec 6 |

| Choisi à la main (une seule table, `linkedTable.ts`) | Pourquoi |
|---|---|
| Quel objet ISO tient chaque place (4 récoltes, champs, 2 armes, fiole, repas), et son mot | les règles ne disent pas ce qu'est une arme ou un repas du donjon |
| La charpente : qui prend quoi, et le poids d'une face à côté des autres | c'est le puzzle |
| Les accords : quels jeux s'aident, et sur quoi | idem |
| Les arrondis : pièces entières, 1 au moins ; un bien gratuit compte 6 s ; 1 pièce au Cœur | lisibles sur le téléphone |
| La grille des cinq réglages et le nom court des cartes | |

Les étoiles (1 pièce) et les 5 secteurs par âge sont fixés dans le jeu. **Les paliers ne viennent pas du coût des
recherches ISO** : le jeu du donjon n'a pas de temps, ils viennent de ce que les cartes peuvent donner.

### Les bonus selon les cartes

Chaque carte vient d'un des cinq jeux d'action. Deux cartes dans la même arène s'accordent selon leurs jeux :

| Arène | Les deux cartes | Bonus |
|---|---|---|
| Rempart | Donjon + Colis | des armes en moins |
| Rempart | Mission + Colis | plus de récolte |
| Fonderie | Feu + Fête | moins de matière |
| Fonderie | Donjon + Mission | plus d'armes |
| Foyers | Feu + Fête | plus de science |
| Foyers | Mission + Fête | moins de repas |

### Ce que le calcul vérifie

Toutes les Grandes Cartes de 5 et 6 secteurs sont essayées, sans étoiles. À chaque âge : au moins une atteint le palier
suivant, aucune carte seule n'y arrive, et chaque carte sert dans au moins une solution qui ne tiendrait pas sans elle.

[dessin:ages]

## La Grande Carte et son bilan

[dessin:carte]

- **Le Cœur** est au milieu ; on conquiert les secteurs voisins, plus durs quand on s'éloigne.
- **Un stock commun**, aucune ligne à tirer : une Fonderie se sert de ce qu'une autre a fait.
- **Aucune simulation** : ni temps, ni stock, ni production en cours, que le jeu soit ouvert ou fermé. Chaque arène vaut des nombres, la carte fait l'addition.

[dessin:bilan]

- **La science** est la somme des Foyers (ceux à moitié en donnent moitié). Elle ne s'accumule pas : on atteint un palier ou non. Une technologie débloquée reste acquise.
- **Les étapes** suivantes sont affichées avec ce qu'il manque.

## Quand il manque : à moitié

[dessin:cascade]

- Un secteur à qui il manque quelque chose **tourne à moitié** : il prend moitié et rend moitié. Jamais moins.
- Cela peut en mettre d'autres à moitié, mais la carte ne s'effondre pas.
- **Resservi, il repart à plein.** Rien n'est perdu, rien n'est à rejouer.
- Tous ceux qui prennent la chose qui manque sont touchés : pas de priorité à régler.
- Avant de retirer une carte, le jeu montre qui passera à moitié.

| Sur la carte | Le secteur | Au toucher |
|---|---|---|
| Plein, bord vert | à plein | ce qu'il prend, ce qu'il rend, ses étoiles |
| À moitié rempli, bord orange en pointillés, « ½ » | à moitié | ce qui lui manque, et qui pourrait le faire |
| Sombre | à conquérir | la force des vagues |

## 2. Le Rempart (défense, ambiance donjon)

À la Mindustry : un lieu de récolte au milieu, des vagues qui viennent le prendre.

[dessin:rempart]

- **Tu fais** : poser des tourelles, leur choisir une arme, tirer les voies qui les approvisionnent.
- **Le casse-tête** : une tourelle sans wagon se tait ; le nombre de wagons, la longueur des voies, la place.
- **Les wagonnets-bombes** : un wagon d'explosifs lancé dans la horde.
- **Conquérir** : tenir les vagues du secteur, une fois. Ensuite il compte dans le bilan (à moitié s'il n'est pas servi).
- **Ça consomme** des armes et munitions ; **ça produit** la ressource de ses cartes.
- **Repris** : monstres et armes du Donjon, gardes des Missions, tourelles de Sept âges, voies de la Fonderie.

## 3. La Fonderie (fabrication, ambiance bleu nuit)

La Fonderie actuelle, avec ses entrées et ses sorties.

[dessin:fonderie]

- **Toutes ses machines restent** : laveuse, déballeuse, emballeuse, assembleuse, peinture, tampon, ruban, et les ateliers.
- **Ses pièces de voie aussi** : rails, chutes, loopings, lanceur, frein.
- **Ça consomme** des ressources, et aussi les produits d'autres Fonderies ; **ça produit** armes, vivres et objets.
- **Neuf** : l'entrée et la sortie reliées au stock commun, et « copier ce bout de ligne ».
- **Les modèles de voie** : des morceaux de voie tout faits (montée et chute, demi-tour, nœud, nœud croisé, croisement), et ceux que le joueur copie sur la carte ; les mêmes dans les Remparts et les Foyers.

## 4. Les Foyers (le manège, ambiance claire)

Pas d'histoires ni de personnages à gérer : des habitants qui **cultivent**, ont besoin de produits et d'**amusement**, et qui font de la science.

[dessin:foyers]

La voie est ici un **grand manège qui fait le tour du quartier**. Les habitants le prennent pour aller d'une maison à la cantine et à la salle d'étude.

- **Tu fais** : dessiner **une boucle fermée** qui passe devant les bâtiments, avec ses figures (bosses, vrilles, loopings).
- **Le casse-tête** : trop sage, on s'ennuie ; trop fort, on a mal au cœur ; un bâtiment oublié ne sert à rien.
- **Les exigences** : chaque bâtiment demande quelque chose au train qui passe dans sa zone (vitesse, force, hauteur, ou une figure), selon son deck. Presque toutes remplies, avec assez de toits : la deuxième étoile.
- **Les champs** : les habitants sèment et récoltent eux-mêmes ; c'est une autre production, à côté des Remparts.
- **L'aller-retour** : la récolte part à la Fonderie et revient en nourriture plus élaborée.
- **Les deux apports** : le wagon de queue dépose les produits à chaque arrêt, et un beau tour ajoute de la science.
- **Ça ne ressemble pas à la Fonderie** : une seule boucle, des passagers, aucune machine ; on vise un beau tour, pas un débit.
- **Repris** : la mesure d'un tour qui existe déjà (frissons, force, mal au cœur), les fêtards, les bâtiments d'habitation.
- **Ça consomme** la nourriture et les produits des Fonderies ; **ça produit** des récoltes et de la science.


## Dans quel ordre le construire

1. **La Grande Carte et son bilan, sans les arènes** : des cartes qu'on pose, les nombres de l'âge 1, les paliers. C'est le puzzle : on sait vite s'il est bon.
2. **La Fonderie reliée** : jouer l'arène fixe ce qu'elle rend.
3. **Le Rempart**.
4. **Les Foyers**.
