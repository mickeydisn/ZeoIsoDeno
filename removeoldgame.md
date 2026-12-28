# Supprimer les anciens jeux : Game ISO (v1) et Game 3D

Branche : `noel-2026`. Copie de secours avant la suppression : `save-2026` (commit `c23a7b06`).

**But.** Il ne reste qu'un jeu, `apps/game-iso2/`. Il marche comme avant, avec son mode **Create**, les anciens
mondes, et toutes les apps d'édition.

Méthode : graphe de tous les imports du projet (pages, workers, styles compris), plus une recherche des adresses et des
chemins écrits en dur. « Exclusif » veut dire : plus rien ne s'en sert une fois les deux jeux partis.

## 1. À garder absolument

| Quoi | Pourquoi |
| --- | --- |
| `iso-game/` sauf la partie 3D | C'est le moteur du mode Create et du dessin de Game ISO 2 |
| `apps/game-iso2/web/create.html` et `web/js/` | Le mode Create. Il utilise les images **actuelles**, pas celles de la v1 |
| `libs/web/saves/`, `libs/engine/saves/`, `iso-saves/iso1/` | `iso1` est le format des mondes du mode Create, pas seulement de l'ancien jeu |
| `libs/engine/game/`, `libs/web/gameUi/` | Les règles et les fenêtres de Game ISO 2 |
| `iso-config/batiments-posables/`, `building-config/`, `asset-*`, `generator-*`, `game-rules/`, `game-sounds/` | Lus par Game ISO 2 ou par les éditeurs |
| `libs/3d/` : `character/` (hors `people/` et `animals/`), `buildingView.ts`, `movingParts.ts`, `voxelEnvThree.ts`, `look/` (cloth, fire, glowPool, light) | Aperçus 3D des éditeurs, et personnages voxel de Game ISO 2 (`isoCast.ts`) |
| `iso-game/3d/` : `buildings`, `groundPack`, `night`, `placeable`, `singleBuildings`, `texturePack`, `topview`, `wallFx`, `wallFxPack`, `wallFxWorks` | L'app Voxel Building s'en sert ; elle fabrique les images des bâtiments de Game ISO 2 |
| `iso-config/3d-rig/` | L'app Voxel Rigger |

## 2. À déplacer avant de supprimer

Ces fichiers sont dans `apps/game-3d/`, mais ils servent à Game ISO 2.

| De `apps/game-3d/` | Vers | Rôle |
| --- | --- | --- |
| `tools/isoLife/` | `apps/game-iso2/tools/isoLife/` | Fabrique les images des gens, animaux, véhicules, ponts, icônes |
| `tools/writeConfigs.ts` | `apps/game-iso2/tools/` | Écrit `iso-config/batiments-posables/` |
| `tools/cut-icons.py`, `tools/sound-recipes.py` | `apps/game-iso2/tools/` | Icônes des objets, recettes des sons |
| Tests qui ne parlent que du code gardé | `apps/game-iso2/tests/` ou `iso-game/3d/tests/` | Règles, menus, sauvegardes, tutoriel, bâtiments |

**Les sons.** Game ISO 2 les demande à l'adresse `/game-3d/api/sounds`. Les routes de
`libs/server/sound/soundRoutes.ts` passent sous `/game-iso2/api/`, servies par `apps/game-iso2/serve.ts`.

## 3. À supprimer

### Pages et serveur

- `apps/game-iso/`, le jeu v1.
- `apps/game-3d/`, après les déplacements.
- `apps/game-world3d/` (« 3D Render ») : elle ne règle que l'aspect de Game 3D.
- `serve3d.ts`, les routes des trois apps dans `webServer.ts`, le menu 3D de `libs/web/appNav.ts`.
- Les boutons des deux jeux sur la page d'accueil, et leurs liens dans World Save.
- Dans `deno.json` : la tâche `build:player` et l'alias `@iso-web/`.

### Moteur

- `iso-game/3d/` : tout sauf la liste de la section 1 (scène, terrain, joueur, météo, véhicules...).
- `iso-game/core/walker.ts`, `iso-game/world/entity/walker.ts`.
- Le contenu « v1 » : `iso-game/generators/v1Content.ts`, `GAME1_OPTIONS`, l'option `content`.
- `libs/3d/character/people/`, `libs/3d/character/animals/`, `libs/3d/renderConf.ts`,
  `libs/3d/look/` (daylight, grass, leaves, season, sky, thinned).
- `libs/engine/game/pathShape.ts` ; dans `libs/engine/generator/voxelBuilding/kits/` : `armParts`, `beltParts`,
  `outings`, `trainLine`.
- `libs/web/gameUi/` : `game.css`, `day/day.css`, `dock/windows.css` (Game ISO 2 a ses propres styles).
- `libs/server/animals/`, `libs/server/people/`, la route `building-edits`.
- Les tests de ces fichiers.

### Configs et images

- `iso-config/v1/` et `img/asset-opti/v1/` (16 Mo) : la copie figée du jeu v1, avec ses routes `/api/v1/...`.
- `iso-config/3d-people/`, `3d-animals/`, `3d-render/`, `3d-worlds/`.

## 4. À adapter dans les éditeurs

- **Le filtre par jeu** (Asset Manager, Voxel Building, Voxel Environment, Voxel Rigger) : il ne reste que Game ISO 2.
- **Voxel Rigger** : retirer la vue des gens et animaux de Game 3D et celle des figures figées de la v1.
- **Voxel Building** : retirer la liste des bâtiments figés de la v1.
- **Asset Manager** : retirer la recherche dans les images v1.
- **Mondes sauvegardés** : un monde `iso1` s'ouvre toujours dans `/game-iso2/create.html?world=...`, le monde
  `default` compris (avant, il ouvrait l'ancien jeu).
- **Gardes de structure** : `.agent/cleaner/check-deps.ts`, `libs/tests/no_3d_test.ts`, les tests de Game ISO 2 qui
  vérifiaient que la v1 n'avait pas changé.
- **Documentation** : `README.md`, `AGENT.md`, `apps/home/web/docs/catalog.ts`, le guide des apps, les commentaires
  qui citent un chemin déplacé. Les vieux plans et revues (`apps/home/.agent/`, `Review_*.md`) restent tels quels :
  c'est de l'historique.

## 5. Ordre

1. Déplacer les outils, les sons et les tests partagés. Vérifier.
2. Supprimer les trois apps, leurs routes, leurs liens. Vérifier.
3. Retirer la v1 (configs, images, options, vues des éditeurs). Vérifier.
4. Supprimer le moteur 3D exclusif, ses configs et ses tests. Vérifier.
5. Refaire le graphe : rien de nouveau ne doit être orphelin, aucun import cassé.

## 6. Vérification

- `deno task check` et `deno task test` : pas d'échec de plus qu'avant la suppression.
- Le serveur démarre ; chaque app du menu, `/game-iso2/`, `create.html` et les sons répondent ; `/game-iso/`,
  `/game-3d/` et `/game-world3d/` ne répondent plus.
- `git status img` : aucune image de Game ISO 2 modifiée.

## 7. Hors de ce plan

- `apps/other-tools/` et `img/save/` (1,2 Go, hors git).
- Les fichiers déjà orphelins avant ce travail.
- Les images de `img/` dont l'usage ne dépend pas des deux jeux.
