# Browser trials and servers

- `outils.ts` (check, pages) and `player.ts` (mouse and keys) are two ways to drive the page: move `menus`, `boite`, `sauvegarde`, `ville` onto `player.ts`, or keep both.
- Eleven trials each define their own `check()`: one shared `check`/`finish` (the one of `outils.ts`) would do.
- `kept`, `keptSpeed`, `found` unzip and import a kept game their own way: use `Player.importGame`.
- `kept`, `keptSpeed`, `sounds`, `councilViews` each search for a day or night in clear weather: one helper.
- `scene/server.ts` and `menuServer.ts` serve other pages than `serveur.ts`: left as they are.
- `age1`, `age2`, `boite`, `sauvegarde`, `viser`, `climbTrial`, `relief`, `pont`, `batiments`, `city`, `ville`: delete or move to `to-sort/`?
