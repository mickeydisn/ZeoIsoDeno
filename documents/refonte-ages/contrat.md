# Brancher la refonte : le contrat commun

Les règles du jeu (`iso-config/game-rules`) contiennent déjà la refonte, écrite par `documents/refonte-ages/outils/brancher.ts`.
Depuis, elles ont changé sans lui : **ne plus lancer `brancher.ts`**, il effacerait ces changements.
Pour l'équilibre (prix, vitesses, bonus), changer les valeurs de `documents/refonte-ages/outils/equilibre.ts` et le relancer. Un dossier en argument écrit les règles ailleurs, pour un essai.

- Types : `libs/engine/game/quarterTypes.ts` (lire en premier). Lecture : `libs/engine/game/rules/quarters.ts`.
- Sur un bloc (`GrowKind`) : `role`, `places`, `bonus`, `opens`, `branch`, `asks`, `accepts`, `near`, `most`. Sans `role` : bloc utile.
- Sur un quartier (`GrowsDef`) : `family`, `levels` (un par `sizes`). `tiers` n'existe plus dans les règles ; le code le garde pour les règles d'essai des tests.
- Sur un monument (`BuildDef`) : `stages[].people` (facultatif : demandés avant de payer l’étape ; les règles du jeu n’en mettent plus), `stages[].families` (arrivent quand elle est finie), `choice`.
- Sur une recherche : `stage` { build, n } : elle attend cette étape.
- Réglages : `rules.settings.quarters`. Absent : le jeu se comporte comme avant. C'est la condition de tout le nouveau code.
- `choices.ts` : `chosen(s, rules, "work")` donne la part gagnée. `monuments.ts` : `stagesDone(s, rules, build)`.

## Les règles d'un quartier
1. La taille (`sizes`) limite le total des blocs, comme avant. Les morceaux de chemin (`way`) ne comptent pas.
2. Blocs utiles permis : `levels[niveau].start` + la somme des `places` des cours posées ou commandées avant. Décor, repos, bonus, clés et monument ne prennent pas de place utile.
3. `most` : pas plus de tant de blocs de cette sorte.
4. Dès `from.branches` : pas plus de `branches` branches, et deux branches d'un quartier doivent être une paire de `neighbours[family]` (famille sans liste : toutes vont ensemble). Dès `from.keys`, dans la famille `craft`, la 2e branche demande un bloc `opens: "branch"`. Pas plus de `trades` métiers différents (`gives.work.build`).
5. `asks` : un des blocs cités doit être posé ou commandé avant.
6. Ce qui est déjà bâti n'est jamais jugé ni retiré.
7. Les bonus et les manques s'allument à `from.comfort`. Deux blocs identiques comptent pour un.

## Travailler ici
- Beaucoup de travail non enregistré dans git : ne jamais faire `git checkout`, `git stash`, `git restore`.
- Toucher seulement les fichiers de son lot. Code en anglais, textes du joueur en français simple. Petits modules clairs, pas de doublon.
- Pas de campagne de tests : `deno check` de ses fichiers, et un petit essai ciblé si besoin. Les tests sont faits à la fin par le chef.
- Rapport de 10 lignes au plus : ce qui est fait, ce qui manque, les noms utiles aux autres lots.

## Les mines et les gisements (demande du propriétaire)
- Un bloc `near: "ore"` (mine, carrière, glaisière) se pose SUR un gisement de son minerai, jamais ailleurs. C'est le gisement qui décide où il va.
- Les autres blocs du quartier (cour, abri, bonus, décor, chemins) se construisent AUTOUR : ils ne couvrent jamais une case de gisement.
- Le quartier se fonde donc au bord d'un gisement ; un autre gisement voisin à portée peut recevoir une autre mine.
- Une mine marche comme les bûcherons : chaque mine de plus dans le quartier ajoute une place et 3 cases de portée. Toutes les mines font 3 × 3.
- Pas de « Boisage » : le bois est l'affaire du camp de récolte. Les fenêtres disent toujours ce qui extrait et ce qui aide (bonus).

## Le style des dessins (demande du propriétaire)
- Un bloc prend le style de l'âge où il arrive (le chiffre de son nom), pas celui du quartier où il pousse : mêmes murs, toits, couleurs et outils que les maisons et ateliers de cet âge.
- Avant de dessiner, regarder les images de cet âge et reprendre ses palettes et ses pièces ; ne pas inventer une matière que l'âge n'a pas.

## Âge 7 : ne pas toucher (demande du propriétaire)
- Le propriétaire prépare ses propres kits pour l'âge 7. Ne modifier ni ses dessins (homes7.ts, store7.ts, today.ts…), ni ses règles, ni ses graphes. Une incohérence avec l'âge 7 se signale, sans la corriger.

## Les dessins de l'âge 7 (en cours)
- Suivi : `documents/refonte-ages/kits-age7.html` : chaque dessin, le bloc des règles qu'il remplace, ce qui reste, les noms pour brancher.
- Tout est branché (28 décembre) : `grow_home7`, `grow_store7`, `grow_craft7`, `grow_research7` (`quarters7Kinds.ts`, `kits/quarters7.ts`), et les blocs d'âge 7 de la récolte, des mines et de la ferme (kits `outdoor7_*`).
- Nouveau dans la pose des blocs : `alias` peut donner plusieurs dessins à un bloc (`drawingsOf`), `onto` pose un bloc sur un autre (la fusée sur le pas de tir).


## Les dessins de l'âge 6 refaits (branchés le 28 décembre)
- Suivi : `documents/refonte-ages/kits-age6.html`.
- 32 nouveaux dessins (`voxelBuilding/kits/kits6New.ts`). Règles, textes, prix et recettes ne bougent pas. Aucun bloc supprimé.
- 7 blocs ne sont plus seuls, ils finissent une aile : mill6, cannery6, ink6, crystal6 (hall6), tram6 (ring6), sky6, volt6 (lab6). wire6 du savoir tient à lab6, plus à study5.
- Savoir : un seul quartier pour les âges 5 et 6. Âge 5 en brique, ardoise et laiton ; âge 6 sur un pied de la même brique, puis ivoire, verre, cuivre et lumière cyan (`dress6New.ts`).

## Les dessins de l'âge 5 refaits (branchés le 28 décembre)
- Suivi : `documents/refonte-ages/kits-age5.html`.
- 20 nouveaux dessins (`voxelBuilding/kits/kits5New.ts`). Règles, textes, prix et recettes ne bougent pas. Aucun bloc supprimé.
- 6 blocs ne sont plus seuls, ils finissent une aile : pulley5, pot5, compass5, crate5 (hall5), relay5, load5 (dock5).
