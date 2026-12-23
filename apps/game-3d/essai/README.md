# Browser trials

Scripts that drive the real game in a browser and check what the player sees.

## Run them
All of them, three at a time (starts and stops its own light server):

    deno run -A --no-lock apps/game-3d/essai/all.ts [port] [shots folder]

One by one: start `serveur.ts "<repository>" <port>`, then
`deno run -A --no-lock apps/game-3d/essai/<trial>.ts <port> <folder>`.

| Kind | Files |
|---|---|
| Checks | `jouer`, `gestes`, `machines`, `collisions`, `menus`, `capsule`, `tuto`, `son` (offline, no server), `commandes` (part of `menus`), `ecrans` (the player's screens), `construire` (partly out of date) |
| Picture boards | `sheet` (contact sheet of any buildings, no server needed: `sheet.ts <port> <out.png> <id[@fill],...|all>`), `planche` (one building), `chemin`, `cycle` (day and seasons), `portee`, `monde` (weather, lights, vehicles, fog, sky, launch) |
| Speed | `chargement` (start of a new game: times, freezes, slow shaders), `shader` (compile time of the slow shaders alone, `lourd.sh feuille`), `fps`, `mesure`, `conso`, `fluidite`, `foule` (1000 citizens), `memoire` (fixed scenes and crowds) |
| Played as a player | `debut` (first minutes), `ville-joueur`, `tapis-joueur`, `usine-joueur`, `train-joueur`, `city`, `geste`, `sorties`, `bateau-bord`, `outils`, `pose`, `partage`, `joueur` (player build), `preuves`, `grosse-partie`, `grande-ville` (with `probe`) |
| Looks | `ages`, `allure`, `premiers`, `paris`, `town`, `villes-rangs`, `usines`, `trains`, `train-dessin`, `flotte`, `mobiles`, `survivorShots` (`survivorPage`, `survivorGame`), `peopleGame`, `peopleSheets`, `peopleMatter`, `ecransCommun` (shared by the screen trials), `sheetPage`, `sonPage` |
| Shared | `lib.ts`, `serveur.ts`, `atelier.html` (page that shows the boards) |

`serveur.ts` adds `globalThis.__w3d` and `globalThis.__jeu` to the page so a
trial can look inside; the game code is not changed. The boards folder is set by
the `ZEO_PLANCHES` environment variable.

People: `peoplePerf.ts <port> <folder>` (frame time with 0, 300, 1000 citizens); `peopleShots.ts <port> <folder>` (boards and a village; the server with `ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts`).
