# La ville qui grandit toute seule

## L'idée

Le joueur fonde une ville, et la ville vit sa vie. Un **maire** la fait grandir : il trace les rues, choisit les quartiers, va chercher les ressources et prépare l'âge suivant.

Le joueur n'est plus obligé de poser chaque maison. Il donne une direction, il aide, il agit là où il veut. Le maire s'occupe du reste.

## Qui est le maire ?

Le joueur choisit, ville par ville, et peut changer quand il veut.

| Mode | Qui décide | Ce qui se passe |
|---|---|---|
| **Sans maire** | le joueur | Il trace, pose et agrandit tout lui-même. |
| **Conseil** | le joueur | Le maire dit quoi faire ensuite et pourquoi, va sur place et attend. Le joueur le fait, ou le lui demande (« Fais-le »). Il peut aussi lui demander d'étendre la ville, de créer un quartier ou de l'orienter. |
| **Automatique** | le maire | La ville grandit seule. Le joueur peut toujours l'orienter. |

Les ordres se débloquent avec les âges et les recherches : on ne peut demander que ce qu'on sait déjà bâtir.

## Le totem, cœur de la ville

- Le totem est la mairie. Poser un totem, c'est fonder une ville.
- La ville grandit autour de lui, et il change d'allure à chaque âge.
- On y dépose des ressources. C'est avec elles que le maire construit.
- S'il manque quelque chose, le chantier attend. Rien n'est gratuit.

## Le maire

Le maire est un habitant qu'on voit travailler dans la ville. Pour chaque projet :

1. il prend les ressources déposées au totem ;
2. il plante des piquets là où la rue va passer ;
3. il aplatit le terrain ;
4. il construit le chemin, puis le quartier au bord.

On peut donc lire ses projets sur la carte avant qu'ils soient finis.

## Ce que le maire décide

Il regarde ce dont la ville a besoin maintenant, dans l'âge où elle est.

| La ville a besoin de… | Le maire… |
|---|---|
| lits | bâtit ou agrandit un quartier de maisons |
| nourriture | bâtit de quoi cueillir, chasser ou cultiver |
| matières | trace une route jusqu'à une ressource et y pose un quartier |
| place pour stocker | bâtit ou agrandit une réserve |
| objets fabriqués | ouvre un atelier |
| savoir | bâtit un quartier de recherche et lance une recherche |
| changer d'âge | réunit ce que l'âge suivant demande |

Il dit toujours ce qu'il fait, pourquoi, et ce qu'il attend.

### Comment il choisit (robot des simulations)

Le maire ne suit pas une liste écrite d'avance. Il pèse les besoins du moment.

- Il regarde les habitants toute la journée. Toutes les 20 minutes de jeu, il compte ce qui leur a fait perdre le plus de temps : attendre une matière, attendre un porteur, marcher trop loin, manquer de confort.
- Les besoins et les objectifs de l'âge se mesurent pareil : en part du temps de tous. Le plus lourd passe d'abord. Un projet long à payer pèse moins.
- Quand une matière manque, il remonte la chaîne : qui la fabrique, ce que cet atelier attend, où est le gisement.
- Si des ateliers attendent des porteurs, il rapproche les réserves et les relais. S'il reste des places de porteurs vides, il attire plutôt des habitants.
- Il ne fonde pas une nouvelle réserve de porteurs tant que la précédente n'a pas son relais : la suivante va là où les premiers porteurs n'arrivent pas.
- Un porteur vide d'abord l'atelier plein le plus proche de lui ; à besoin égal, il prend le trajet le plus court.
- Une rue n'est tracée que si elle donne vraiment une place au quartier qui en cherche une. Avant de tracer, il essaie un terrain plus petit.
- Si aucun terrain n'est assez riche en une plante (le lin en montagne), il met un cueilleur dans le camp qui en a le plus autour, puis une pépinière qui en plante.
- Si les cueilleurs attendent la repousse, il ajoute des pépinières, jusqu'à trois pour deux postes.
- À partir de l'âge 3, si les récolteurs ou les mineurs marchent trop pour livrer, il ajoute un transporteur dans leur quartier.
- Il juge chaque réponse deux revues plus tard. Si elle n'a pas aidé, il en essaie une autre.
- S'il n'a pas de réponse, il écrit « je ne sais pas quoi faire », avec la cause.

## La forme de la ville

- Les rues partent du totem dans plusieurs directions. La ville n'est jamais un carré.
- Les grandes rues suivent le relief et restent à plat. Les petites rues qui les relient prennent la pente.
- Les quartiers s'installent le long des rues.
- Les récoltes vont là où il y a beaucoup à prendre, au plus près du centre. Les autres quartiers et elles laissent 8 cases libres autour des filons, pour la mine.
- Une mine se pose là où sa première galerie atteint vraiment le filon, si possible à portée de deux filons (robot).
- Seul, le maire du jeu fonde une mine pour chaque matière que ses recherches permettent d'extraire et que la ville ne creuse pas encore, jusqu'à 75 cases du totem. Il trace d'abord la rue s'il le faut, ouvre une galerie par filon à portée, puis celles que les recherches suivantes permettent.
- Quand une matière manque, les gens sans travail remplissent toutes les places de récolte ; si ça ne suffit pas, un autre camp s'ouvre (robot).
- Pour les chantiers des quartiers, il charge toutes les matières d'un coup et sert jusqu'à trois quartiers voisins par tournée (robot ; réglages dans `mayor/habits.ts`, essayés par le conseil municipal `apps/game-rules/tools/council.ts`).
- Il ne laisse partir un groupe vers un village que si les habitants qui restent suffisent encore pour toutes les étapes du monument (robot, `mayor/know/knowledge.ts`, `crowded`).
- Les carrefours sont proches : un îlot tient d'un à trois quartiers. S'il ne reste qu'un petit terrain, le maire trace d'abord une rue de plus, si elle reste aussi près du centre.
- Quand il n'a rien d'urgent, le maire automatique améliore le tronçon de chemin le plus fréquenté, avec le meilleur matériau que les réserves peuvent payer.
- Il équipe aussi les porteurs des réserves (jusqu'au palier du bâtiment).
- Une longue route vers une récolte ou un avant-poste est une vraie rue en terre : 2 cases de large, des virages qui suivent le terrain, et des nœuds d'où la ville peut continuer (robot).
- Une pépinière n'a plus de champ à elle : son habitant part avec une graine et plante dans les cases libres autour, jusqu'à 14 cases. Ces plants poussent deux fois plus vite. Pareil pour le blé, le lin, les fibres et les racines.
- Le maire pose une pépinière quand la matière manque, pour un poste de coupe sur deux environ, et sert d'abord en habitants celles qui manquent (robot).
- À chaque revue, il ajoute jusqu'à trois raccourcis entre des chemins proches à vol d'oiseau mais loin à pied (robot).
- Un raccourci ou une rue peut passer l'eau sur un pont, si la recherche est faite et le bois disponible (robot).
- Il reste toujours des rues ouvertes vers l'extérieur : une ville n'est jamais finie.
- Deux cartes différentes donnent deux villes différentes.

## Les ressources dessinent la ville

Chaque âge demande de nouvelles ressources, et elles sont dispersées sur la carte.

- Le maire choisit un gisement et trace une route jusqu'à lui, en plusieurs étapes si c'est loin.
- Un quartier de ressources naît au bout de la route.
- La ville s'étend ensuite le long de cette route.

Une ville près de l'argile ne ressemblera donc pas à une ville près du charbon.

## Ce que fait le joueur

Le joueur ne commande pas chaque bâtiment. Il fait des **actions ciblées**, et le maire s'adapte.

- **Orienter :** poser un grand pylône attire la ville de ce côté. Ce qui est déjà bâti ne bouge pas, seule la suite change.
- **Aider :** déposer des ressources au totem fait avancer les chantiers.
- **Bâtir soi-même :** poser un chemin ou un bâtiment à la main. Le maire le garde, s'y raccorde et continue à partir de là.
- **Donner des ordres :** étendre la ville ou demander un quartier précis.
- **Changer de mode :** reprendre la main, ou laisser faire le maire.
- **Tracer un chemin aplani :** le chemin s'affiche avant le clic, puis le terrain s'aplatit et le chemin se construit sous les yeux du joueur.

Règle simple : **le maire ne détruit jamais ce que le joueur a construit.**

## Reprendre un village existant

Un totem peut aussi réveiller un village déjà construit. Le maire repart des chemins qui existent, les élargit quand il y a la place, relie les bâtiments isolés, puis fait grandir la ville.

## Plus tard : relier les villes

Quand chaque ville sait grandir seule, le rôle du joueur change d'échelle. Il ne gère plus une ville, il fait vivre un **réseau de villes**.

- Chaque ville a ses ressources proches, donc ses forces et ses manques.
- Une ville seule finit par manquer de quelque chose.
- Relier deux villes leur permet d'échanger ce qui manque à l'une et déborde chez l'autre.
- Choisir où fonder, quoi relier et par quel transport devient la grande décision du jeu.

Le maire s'occupe de sa ville. **Les liens entre les villes, c'est le joueur.**

## Questions encore ouvertes

- Que coûtent les ordres donnés au maire ?
- Jusqu'à quelle taille une ville grandit-elle seule ?
- Le maire bâtit-il seul, ou a-t-il besoin d'habitants libres pour l'aider ?
- Combien de maires dans une grande ville ?
- Qu'est-ce qui limite la taille d'une ville : les ressources, la nourriture, l'âge ?
- Une ville continue-t-elle de grandir quand le joueur est loin ?
- Le maire peut-il passer d'âge seul, ou le joueur doit-il donner son accord ?
