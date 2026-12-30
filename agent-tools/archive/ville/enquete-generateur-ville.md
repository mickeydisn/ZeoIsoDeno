# Enquête : le générateur de ville dans le jeu

Rien n'a été modifié. Chemins sans préfixe : `libs/engine/`.

## 1. Ce que c'est

Il y a **deux générateurs différents**.

**Le générateur de ville** (`generator/city/`) trace des routes en toile depuis un point, puis pose des bâtiments au bord.
- Entrées : une carte, une case de départ, des réglages (nombre de routes et de bâtiments, couleurs, liste de bâtiments, quartiers à thème) (`conf.ts`).
- Sortie : des actions de sol (aplanir, peindre) et des bâtiments posés (`plan.ts:60`).
- Même carte, même ville : aucun `Math.random` dans le calcul.
- Il connaît les cases bloquées et les pentes (2 niveaux au plus). Il ne connaît **ni les âges, ni les règles, ni les coûts, ni les chemins du jeu**. L'eau n'est traitée à part que pour le camp.
- Durée mesurée (carte « bois-vallee », bâtiments factices) : 0,4 s pour 10 bâtiments, 0,7 s pour 30, 1,4 s pour 58.
- Ses routes sont de la **peinture** (`sim/city.ts:33`), pas des chemins du jeu : les porteurs ne les verraient pas. Ses bâtiments vont sur la carte, pas dans la partie : ni lits, ni ouvriers.
- Ses bâtiments par défaut sont d'un autre style (fermes, maisons de ville, dépôt de fret).
- Dans la simulation, **aucun bâtiment n'a reçu son chemin** (58 sur 58) : le chemin vise une case que le bâtiment occupe (`sim/city.ts:365`, `sim/path.ts:78`). Avec les vrais bâtiments : non vérifié.

**Le générateur de quartiers** (`generator/building/grow/`) fait grandir un quartier. **Le jeu l'utilise déjà.**

| Déjà dans le jeu | Pas dans le jeu |
|---|---|
| La clairière de départ, seul reste du générateur de ville (`generator/map/land.ts:97`, `camp` avec 0 hutte) | Les routes et bâtiments du générateur de ville |
| Les quartiers qui grandissent | Les actions `placeCity` (`iso-game/features/worldView/worldView.handlers.ts:417`) et `gridClick` (`iso-game/handlers/game/handler/handlersInteraction.ts:27`) : aucun bouton ne les envoie, seul un script d'essai (`apps/game-iso2/essai/city.ts`) |

L'éditeur `apps/generator-city` sert à régler le générateur. Les apps démo et inventaire ne l'utilisent pas.

## 2. Comment le jeu construit une ville aujourd'hui

- Le joueur pose un quartier (`game/state/build.ts`, `place`), puis le fait grandir par commandes payées (`game/growing.ts:544`). Aucun quartier ni emplacement n'est choisi tout seul.
- **Déjà automatique** : une maison monte en grade (`game/growth.ts:53`) ; un chemin relie un bâtiment posé au village (`libs/web/gameUi/build/extend.ts:43`) ; si l'endroit est refusé, on propose « à côté » (`game/freeSpot.ts:25`).
- **Les seconds villages existent déjà** : le joueur choisit le lieu (`game/towns.ts:28`), le plan est dessiné tout seul et terrassé (`game/townPlan.ts`, `game/plot.ts`). C'est un autre code, plus adapté.
- **Un « maire » existe déjà pour les tests** : le robot réserve à chaque quartier la place de grandir, choisit un terrain assez plat et trace le chemin (`apps/game-rules/tools/robot/land.ts:126`). `robot/city.ts` sait aussi ce que demande le rang suivant.

## 3. Ce qui gênerait

- **Règles** : une ville générée saute coûts, recherches, population, ouvriers et réserves.
- **Sauvegarde** : un quartier grandi pèse environ 18 Ko de texte (144 quartiers = 2,6 Mo sur les 7,8 Mo de `documents/ville-1500-age2.json`, avant tassement).
- **Performance** : la ville de 1 500 habitants à ×8 vient d'être réglée. Tout ajout automatique d'habitants ou de chemins la menace.
- **Imports** (`AGENT.md`) : `libs/engine` n'importe jamais le jeu. Un maire irait dans `libs/engine/game/`, sous forme de fonctions pures.
- **Chemins** : un chemin du joueur bloque la croissance d'un quartier. Toute route proposée doit rester hors de la place réservée.

## 4. Pourquoi, et comment

| Usage | Ce que ça apporte | Comment, effort, risques | Avis |
|---|---|---|---|
| (a) Villages voisins tout faits | Rien de plus : ils le sont déjà | Avec le générateur de ville : grand, moins bien que l'actuel | **Non** |
| (b) Maire qui propose quartier et place | Aide à choisir, évite les quartiers coincés ; le joueur décide | Reprendre la logique du robot. Moyen. Pas besoin du générateur de ville | **Oui** |
| (c) Croissance automatique le long des rues | Ville vivante, mais on retire au joueur le plaisir de placer et on dépense ses biens | Grand. Équilibre, performance et sauvegardes à revoir | **Non** |
| (d) Ruines ou vieux village au départ | Envie d'explorer, carte moins vide | Décor seul, calculé depuis la graine comme la clairière (rien à sauvegarder). Petit à moyen. Demande des modèles de ruines. Vieilles parties : un décor peut tomber sous leurs bâtiments, à réserver aux nouvelles | **Plus tard** |
| (e) Tests et grosses parties | Mesurer la performance | Le robot le fait déjà, avec les vraies règles | **Rien à faire** |
| (f) Ajout : voir la place que prendra le quartier | Le joueur ne le coince plus | Cadre réservé montré quand le quartier est en main. Petit | **Oui, avec (b)** |

Effet sur le jeu : (b) et (f) ne changent ni l'économie ni l'équilibre. (c) les casserait. Intégrer le générateur de ville tel quel n'apporte ni plaisir ni économie.

**Détail de (b)**
- Fichiers : un nouveau `game/placeAdviceQuarter.ts` (tiré de `robot/land.ts`), `libs/web/gameUi/build/` pour le bouton et l'aperçu.
- Calcul à la demande seulement, jamais à chaque pas du jeu. Temps à mesurer : un essai de pose copie toute la partie (`game/freeSpot.ts:30`).
- Les places réservées du robot sont mesurées à la deuxième taille, âges 1 à 4 (21 × 17 cases pour les maisons d'âge 1). Âges 5 et 6 et grande taille : à mesurer.
- Vieilles parties : rien n'est enregistré, donc aucun risque.

**Lien avec l'enquête des chemins** (`agent-tools/archive/ville/enquete-chemins-quartiers.md`) : le maire peut démarrer avec le raccord actuel (`joinTiles`). Son raccord automatique (A) rendrait la route proposée vraiment reliée aux allées. Ses entrées gardées (C) permettraient de proposer aussi le côté d'entrée.

## 5. Recommandation

**Premier petit pas** : pour le seul quartier de maisons d'âge 1, un bouton « Où le mettre ? » montre **un** emplacement, avec le cadre de la place réservée et le chemin. Le joueur accepte ou choisit ailleurs.

**Ça marche si** : le joueur accepte la proposition au moins une fois sur deux ; les quartiers ainsi posés atteignent leur grande taille sans blocage ; la réponse vient en moins d'un quart de seconde sur une grande ville.

**Risque principal** : une proposition jugée bête (loin, mal tournée) est pire que pas d'aide. D'où un seul quartier d'abord.

## 6. Tes décisions

1. Le joueur garde-t-il toujours le choix de la place ? *Conseil : oui, proposition seulement.*
2. Le maire est-il là dès le début ou débloqué ? *Conseil : dès le début, l'aide sert surtout alors.*
3. Les seconds villages restent-ils un décor, sans vrais quartiers ? *Conseil : oui.*
4. Veux-tu un jour des ruines ou un vieux village dans les nouvelles cartes ? *Conseil : oui, après les chemins.*
5. Que faire du générateur de ville ? *Conseil : garder l'éditeur et la clairière, retirer plus tard les deux actions sans bouton.*
