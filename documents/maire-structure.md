# Le code du maire : comment il marche aujourd'hui

Un seul maire, dans le jeu comme dans les parties d'essai. Dossier : `libs/engine/game/mayor/` (son README dit où ajouter
une idée, un moyen, un travail ou un réglage). Ce fichier dit ce qui est en place. Ce qui a été essayé, gagné ou retiré :
`maire-memoire.md`. Le récit complet de décembre 2026 : `agent-tools/archive/maire/`.

## Les étages

| Dossier | Rôle |
|---|---|
| `see/` | ce qui est : la ville, son index, la carte connue |
| `know/` | ce qu'il sait : prévision, plan des postes, mémoire des échecs, réglages |
| `wish/` | ce qu'il veut, un fichier par sujet |
| `lever/` | ce qu'il peut faire, un fichier par moyen |
| `choose/` | l'arbitre, la bourse, les refus |
| `act/` | les mains : construire, porter, creuser, se débloquer |
| `place/` | où : terrain, rues, quartiers, courant |

## Comment il choisit

1. Chaque souhait dit ce qu'il vaut, sur une seule échelle : la part du temps de la ville (`wish/worth.ts`).
2. L'arbitre prend le plus fort, moins ce que son prix enlève à l'âge et l'attente pour le payer.
3. Ce qui manque pour le payer devient un souhait à son tour ; la bourse met de côté pour les premiers.
4. Un quart de jour plus tard, il regarde si l'action a aidé, et y croit un peu plus ou un peu moins (`know/lessons.ts`).
5. Aucune décision ne lit un libellé : elle lit des champs.

## Les gens et les stocks

- **Plan des postes** (`know/posts.ts`) : un tableau, tiré des buts, jamais de ce que la ville fait à l'instant. Refait au
  bilan ou sur un événement. Ordre : faim, bien attendu, repas, buts, réserve.
- **Un seul écrivain** : `act/crews.ts` applique le plan et n'envoie que ce qui change.
- **Habitants voulus** (`know/demand.ts`) : les gens du plan si tous les postes utiles étaient pourvus, plus 10.
- **Chiffre à garder** (`know/keep.ts`) : un seul, lu par tous. Un bien fabriqué n'est gardé que si un but le prend encore.
- **Prochaine étape** (`know/stage.ts`) : ce que le monument ou un chantier attend n'est plus pris par les autres ateliers,
  sauf la faim.
- **Sous-produit** : il manque dès qu'il passe sous le chiffre à garder ; son atelier reste ouvert pour lui.
- **La façon la moins chère** (`know/ways.ts`) d'abord, comparée en matière de base ; les autres si elle ne suffit pas.

## Les quartiers

- **Suite de métiers** (`place/quarters/fit.ts`) : un quartier garde ses dernières places pour ce qui est attendu.
- **Terrain vérifié** avec le générateur avant de commander. Un bloc refusé faute de sol n'est plus candidat.
- **Sans place** : bloc suivant, autre quartier, puis un quartier de plus, fondé plus petit s'il le faut.
- **À l'étroit** (`cramped`, `scrap`) : un quartier vide sans terrain pour l'attendu est démonté et refait ailleurs.
- **Cercle** (`place/quarters/circle.ts`) : une voie dont le prix attend la chose voulue n'en est pas une.

## Le courant

- La vapeur reste dans son quartier. Le courant passe de poteau en poteau ; un poteau porte à 7 cases, mesurées depuis le
  centre du bâtiment, comme dans le jeu (`place/currents.ts`). Un quartier n'a qu'un poteau.
- Pour un quartier sans courant (`lever/power.ts`) : une centrale et son poteau à côté, le drapeau du joueur les fait pousser
  du bon côté. S'il manque encore quelques cases, c'est le quartier sombre qui pousse vers le poteau.
- Un quartier qu'on ne peut plus éclairer ne compte plus : les autres sont essayés, puis un neuf.
- Une centrale se juge pour son quartier, pas pour la ville entière.

## Les transports

- **Porteurs** : leur nombre vient du plan. Les charretiers comptent comme les autres postes.
- **Monorail** (`lever/trains.ts`) dès l'âge 4 : une mine lointaine vers les ateliers qui mangent son minerai, puis vers une
  réserve ; des navettes entre quartiers, jugées en débit × distance. Lignes réglées à nouveau toutes les 4 minutes.
- **Hameau** (`act/hamlets.ts`) : quand aucun gisement utile n'est à portée des rues, il en fonde un au loin.
- Ce qui dort dans une réserve que rien ne joint ne compte pas : le maire va le chercher.

## Les postes d'échange

- **Connus dès le départ** (`know/trades.ts`) : place, distance, âge, ce que chacun donne et demande. Rien n'est utilisé avant son âge.
- **Une source de plus** (`lever/villages.ts`) : quand un bien manque, l'avant-poste est pesé contre la réponse de la ville, en
  minutes de travail par pièce : trajet, travail dans ce qu'on donne, prix restant partagé entre les pièces voulues, attente.
  Le moins cher gagne. Étapes : route, taille, comptoir, échange allumé.
- **Débit et limites** (`act/villages.ts`, seul écrivain) : les marchands suivent ce qui manque, montent tout de suite, baissent
  au bilan. « Garder au moins » et « recevoir jusqu'à » viennent du chiffre à garder. Ce qui est donné entre au plan des postes.
- **Train** (`lever/trains/routes.ts`) : quand la route occuperait autant de marchands qu'il faut pour une navette, une ligne va
  d'une réserve au village ; ses wagons suivent la quantité. Un seul train par ligne : la voie est unique.
  La réserve de départ doit accepter ce qu'on donne et ce qu'on reçoit ; sinon pas de ligne, les marchands continuent.
- **Échec** (route coupée, voie introuvable) : réessayé quand le terrain a changé. Un réglage fait à la main n'est jamais touché.
- Seul le maire complet échange ; l'aide de ville ne le fait plus.

## Se débloquer seul (`act/unstick.ts`, `act/scarce.ts`)

Rien n'avance depuis 4 minutes : il descend la chaîne jusqu'à la chose rare, puis essaie de la libérer, d'en faire plus,
d'aller la chercher plus loin, de changer de but. Une marche ratée n'est refaite que si ce dont elle dépend a changé
(`know/memory.ts`, `know/aside.ts`). Si tout échoue, le journal dit ce qui manque et pourquoi chaque marche a raté.

## Encore ouvert

- Des villes bloquées perdent des habitants : pas encore étudié.
- Les trains partent peu remplis.
- Postes d'échange : jamais joués, à confirmer par une tournée.
- La recherche d'un départ près d'un poteau (`place/land/search.ts`) a pris jusqu'à 38 s sur une ville.
- « Pas de terrain » est retenu à trois endroits (deux dans `place/quarters/fit.ts`, un dans la mémoire des échecs).
