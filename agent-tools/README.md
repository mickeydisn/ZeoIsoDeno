# agent-tools : les outils des agents

Scripts, fiches et notes pour travailler sur le jeu sans en faire partie. Rien dans le jeu ni les éditeurs ne les importe.
Tout se lance depuis la racine du dépôt. Pour un agent : commencer par [skills/main.md](skills/main.md).

## Je veux…
`D` = `deno run -A --no-lock --no-check --config deno.json`

| Je veux… | Commande |
|---|---|
| voir tous les panneaux du jeu et ce qui y cloche | `D agent-tools/panels/run.ts` (5 min ; `--code-only` : 1 s) |
| étudier les jeux du donjon (mécaniques, boucles, effets, panneaux) | `D agent-tools/dungeon/audit/run.ts` (`--code-only` : sans photos) |
| mettre le donjon sur le téléphone (Wi-Fi) | `bash agent-tools/dungeon/dungeonWifi.sh` |
| savoir si le défilement est régulier | `D agent-tools/display/scroll.ts <partie.json>` (40 s) |
| trouver ce qui ralentit une ville | `D agent-tools/display/lag.ts <dossier> <partie.json> light walk` (100 s) |
| vérifier les règles | `deno task rules:analyze` (1 s) |
| faire jouer le maire sur 12 cartes neuves | [la fiche du maire](skills/update-mayor.md) d'abord |
| lire le résultat d'une tournée | `D agent-tools/mayor/play/goalRound.ts --read agent-tools/mayor/games/runs/metiers-6cartes-2027-01-02` |
| comparer deux tournées | `D agent-tools/mayor/read/compareRounds.ts <tournée> <ancienne>` |
| savoir combien de temps prennent les constructions, et ce qu’elles attendent | `D agent-tools/mayor/read/buildTimes.ts <ville ou tournée> [--json]` |
| savoir ce qui bloque les villes | `D agent-tools/mayor/read/diagnose.ts <tournée>` |
| l'image d'un bâtiment | `D agent-tools/pictures/building.ts <id> <sortie.png>` |
| voir tous les rapports au même endroit | `D agent-tools/notebook/build.ts`, puis ouvrir `agent-tools/notebook/index.html` |
| ranger les images d'essai | `python3 agent-tools/pictures/archivePictures.py`, puis ouvrir `agent-tools/notebook/picture-archive/index.html` |
| prouver qu'un refactor ne change aucun dessin | `D agent-tools/checks/fingerprint.ts --save <fichier>`, puis `--compare <fichier>` |
| vérifier qu'`agent-tools` est en ordre | `D agent-tools/checks/agentTools.ts` (1 s) |

## Les dossiers

| Dossier | Contenu |
|---|---|
| [skills/](skills/main.md) | les fiches : une par travail, avec ses commandes et ses pièges |
| [memory/](memory/README.md) | ce que le propriétaire veut et où en est chaque sujet |
| [shared/](shared/README.md) | le navigateur, le serveur d'essai et le joueur à la souris, utilisés par tous les autres |
| [display/](display/README.md) | affichage : vitesse, défilement, lumière, effets |
| [mayor/](mayor/README.md) | le maire et les règles : jouer, lire, vérifier, équilibrer, avant-postes. `mayor/games/` : parties, hors Git |
| [panels/](panels/README.md) | les panneaux : audit, page d'essai, sons |
| [dungeon/](dungeon/README.md) | les jeux de donjon : Wi-Fi, images, vitesse |
| [pictures/](pictures/README.md) | dessiner des planches, archiver les images |
| [notebook/](notebook/README.md) | le carnet : toutes les pages HTML de rapport et leur sommaire `index.html`. `notebook/picture-archive/` : les images des sessions (0,6 Go, hors Git) |
| [checks/](checks/README.md) | contrôles du code, des configs et de ce dossier |
| [archive/](archive/README.md) | travaux finis, à ne pas relancer |

## Ajouter un outil
1. Le mettre dans le dossier de son sujet. Noms en anglais : `kebab-case/` pour un dossier, `camelCase.ts` pour un script. Les rapports
   pour le propriétaire et leurs données restent en français.
2. En-tête de 3 lignes : but, commande, sortie. Un navigateur s'ouvre toujours par `launchBrowser` de `shared/browser.ts`.
3. Une ligne dans le `README.md` du dossier.
4. `D agent-tools/checks/agentTools.ts` : il dit ce qui manque. Pour déplacer des fichiers : `checks/moveFiles.ts`, qui corrige les chemins.
