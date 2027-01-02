## dungeon
**Lu dans le code (résumé par l'IA)**

- But : briser les sceaux, puis battre le boss du donjon (7 donjons, un par âge).
- Départ : à la porte, avec l'arme de départ du lieu. Deux armes et des bonus se ramassent en chemin.
- Gestes : courir, frapper (appui long : coup chargé), esquiver au dernier moment.
- Pression : les monstres et la vie du héros ; le boss change de coups quand il enrage.
- Fin : perdu à zéro de vie, gagné quand le boss tombe. Récompense : étoiles, puis le lieu suivant.
- D'un âge à l'autre : monstres, boss, règle du lieu, armes, protection et sceaux.

**Jugement de l'IA** : la boucle la plus riche en contenu propre ; c'est aussi la seule à porter des armes, ce qui la distingue bien des autres.

## mission
**Lu dans le code (résumé par l'IA)**

- But : prendre le butin de l'avant-poste sans se faire repérer (8 peuples).
- Gestes : courir ou s'accroupir (lent, silencieux), lancer l'outil du lieu.
- Pression : les gardiens (vue, ouïe, odorat…), les tourelles ; à chaque objet pris, ils accélèrent.
- Fin : perdu quand les vies sont prises, gagné quand tout est pris.
- D'un lieu à l'autre : animaux, guetteur, règle du lieu, outil et choses à ramasser.

**Jugement de l'IA** : chaque lieu a sa règle et son outil, c'est un bon modèle pour les autres jeux. Les huit butins se décrivent avec la même phrase.

## fire
**Lu dans le code (résumé par l'IA)**

- But : éteindre le quartier et ramener les habitants (7 quartiers).
- Gestes : courir, arroser (le jet vise seul), remplir la cuve aux puits, couper le courant, mener à la porte.
- Pression : le feu s'étend, le vent tourne, la réserve d'eau se vide.
- Fin : perdu si la moitié des maisons brûle ou si trop d'habitants disparaissent.
- D'un quartier à l'autre : la règle du lieu, les matières dangereuses et les cadeaux.

**Jugement de l'IA** : pression lisible et continue ; les différences entre quartiers reposent surtout sur une règle et sur des matières.

## feast
**Lu dans le code (résumé par l'IA)**

- But : réveiller le quartier et mener la file des invités au feu de joie avant la fin du temps.
- Gestes : courir seulement ; une porte approchée lève la maison, la file suit.
- Pression : le chronomètre, sa propre file qu'il ne faut pas couper, les grincheux hors du niveau facile.
- Fin : gagné si la part d'invités demandée est ramenée à temps.
- D'un âge à l'autre : une règle ou une recherche, un grincheux, des cadeaux.

**Jugement de l'IA** : la boucle la plus simple à comprendre ; le risque est que deux âges se jouent pareil si la règle propre se voit peu.

## haul
**Lu dans le code (résumé par l'IA)**

- But : réussir le nombre de livraisons demandé avant que le temps tombe à zéro.
- Gestes : suivre les flèches, prendre et poser les colis (4 dans les bras).
- Pression : le chronomètre, que chaque livraison recharge ; les dangers de la carte.
- Fin : gagné au compte de livraisons, perdu à zéro seconde. La vitesse multiplie les points.
- D'une carte à l'autre : le danger, les sortes de commandes, les trouvailles.

**Jugement de l'IA** : rythme très régulier ; plusieurs lieux n'ont rien qui ne soit aussi ailleurs (voir les alertes).

## city
**Lu dans le code (résumé par l'IA)**

- But : rafler la ville, mettre la somme demandée à l'abri, puis filer.
- Gestes : un seul bouton (poches, fenêtres…), courir, sauter, choisir un pouvoir à chaque rang.
- Pression : les gendarmes, le poids du sac, le nombre d'arrestations permises.
- Fin : gagné avec la somme cachée, perdu à la dernière arrestation.
- Pas d'âges : la variété vient de la ville et des pouvoirs proposés.

**Jugement de l'IA** : sans rien faire on ne perd jamais (mesuré) : la pression ne commence qu'avec le premier délit.

## arena
**Lu dans le code (résumé par l'IA)**

- « Mes belles arènes » : choisir des paquets de bâtiments et composer son arène, qui sert ensuite à la Grande Arène et à d'autres jeux.
- Pas de combat ici : c'est un atelier.

**Jugement de l'IA** : absent de la Documentation du jeu, alors que c'est de là que vient tout ce qu'on trouve dans la Grande Arène.

## grand
**Lu dans le code (résumé par l'IA)**

- But : remplir les objectifs de la nuit dans une arène bâtie, dans l'ordre voulu.
- Gestes : un seul bouton (prendre, poser, arroser, frapper).
- Pression : la durée de la nuit, les monstres, les maisons en feu.
- Fin : perdu sans vie ou si la moitié des maisons brûle.
- La variété vient des blocs posés dans l'arène.

**Jugement de l'IA** : c'est le lien entre tous les jeux ; chaque mécanique y doit garder son allure d'origine pour être reconnue.

## horde
**Lu dans le code (résumé par l'IA)**

- But : défendre le cœur de sa ville, vague après vague, à travers les âges.
- Gestes : courir, frapper, poser et reprendre des tourelles ; les bonus viennent des bâtiments.
- Pression : les vagues (34 s, 12 s de calme).
- Fin : perdu si le héros ou le cœur tombe.

**Jugement de l'IA** : boucle à part, la plus proche d'un jeu de survie ; ses bonus se ramassent comme ailleurs.

## metro
**Lu dans le code (résumé par l'IA)**

- But : courir le plus loin possible sur la ligne, au rythme de la musique.
- Gestes : gauche, droite, sauter, glisser.
- Pression : le tempo, qui monte à chaque âge ; un choc fait trébucher, un second finit la course.
- Récompense : distance, parfaits, record.

**Jugement de l'IA** : trois bonus seulement, tous repris d'autres jeux (aimant, cœur, points doubles).

## foundry
**Lu dans le code (résumé par l'IA)**

- But : servir les commandes en posant des voies et des machines entre les bâtiments.
- Gestes : poser les pièces une à une ; aucun réflexe demandé.
- Pression : l'argent et ce que chaque porte exige ; pas de chronomètre.
- Fin : toutes les commandes servies. Récompense : la commande suivante et ses pièces.

**Jugement de l'IA** : le seul jeu de réflexion pure ; il ne partage aucune mécanique avec les autres.

## synthese
- **Annonce d'un bonus différente selon le jeu** (vu sur les images) : Mission affiche le signe et le nom en grand, Fête le nom avec « ! », Livraison surtout la phrase, Incendie une petite ligne en bas, Métro et Horde le nom seul, Mauvais Coups une carte. C'est l'écart le plus visible avec le but « une mécanique, une même allure ».
- **Incendie** : en prenant un bonus, la ligne du bas et la jauge du bonus se superposent (vu sur « Bottes légères »).
- **Documentation du jeu** : la Grande Arène et Mes arènes n'y sont pas.
- Les alertes « textes très différents » viennent d'une comparaison de mots : à relire à la main, beaucoup sont la même règle dite autrement.

## effets
- Les objets à ramasser en cubes (bottes, cœur, sablier, manteau…) se reconnaissent d'un jeu à l'autre en Fête, Mission, Incendie et Livraison. La Horde les montre en pastilles rondes, le Métro ne montre que le nom : deux jeux à part.
- En Mission, la nuit rend les animaux et plusieurs outils peu lisibles sur les images.
- Les scènes sont provoquées par script (objet posé à côté du héros, animal déplacé, bonus pris) : elles montrent l'allure de l'effet, pas la façon dont on y arrive en jouant. Pour les dangers à horloge (jets de vapeur, vent qui tourne), les images ne prouvent pas que l'effet est à l'écran.

## panneaux
- Pause et fin de partie se ressemblent dans les cinq jeux à parcours : un seul modèle, bien lisible.
- La fin de la Horde déborde de l'écran du téléphone.
- Non couverts : l'atelier « Bâtir une arène » et « Mes decks ».

## centre

Mesuré après les corrections du milieu de l’écran : dans les cinq jeux à lieux, Les Mauvais Coups et la Grande Arène, plus rien ne reste au milieu. Il n’y passe que des annonces de moins de 3 s (bonus pris ; en Métro, « Attention ! »). Ce qui reste est voulu : en Horde, des repères posés sur les choses du monde ; en Fonderie, les repères des portes et, téléphone debout, le panneau des commandes.
