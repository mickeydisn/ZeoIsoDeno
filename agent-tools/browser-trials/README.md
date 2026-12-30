# Browser trials

Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/browser-trials/<command>`.
The browser is an installed Chrome or Edge (`EDGE_PATH` wins). `<port>`: a `serveur.ts` already running; `<shots>`: a folder for pictures; `<kept>`: a kept game `.json.gz`.

## Shared

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `browser.ts` | finds and launches Chrome or Edge | imported | keep | works |
| `serveur.ts` | server of game and editors (`startServer`) | `serveur.ts <tree> [port]` | keep | works |
| `outils.ts` | pages, checks, errors (desktop and phone) | imported | keep | works |
| `player.ts` | a player with the real mouse and keys | imported | keep | not tried |
| `chores.ts` | gather, craft, build (used by several trials) | imported | keep | not tried |
| `canalSite.ts` | river where the water trials play | imported | keep | not tried |
| `viaductSite.ts` | place of the viaduct | imported | keep | not tried |
| `menuServer.ts` | server of the interface trial page `ui-trial/` | `menuServer.ts [8129]` | keep | not tried |
| `pageSteps.ts` | any page: named scripts, pictures, errors, overflows | `pageSteps.ts <url> <shots> name=js...` | keep | not tried |
| `scene/` | drawing alone on a false town: server, measure, pictures, effects | `scene/measure.ts` | keep | not tried |

## Game, menus, sound

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `debut.ts` | title, walk, gather, save, load | `debut.ts <port> <shots>` | keep | not tried |
| `menus.ts` | every menu, desktop and touch (port 8105) | `menus.ts desktop` | keep | not tried |
| `sounds.ts` | every sound the page asks for | `sounds.ts <port> <shots> <kept>` | keep | needs reference games |
| `petiteCarte.ts` | small map that follows the player | `petiteCarte.ts <port> <shots> start` | keep | not tried |
| `newInAge.ts` | does what each age brings | `newInAge.ts <port> <shots> <age>` | keep | needs reference games |
| `colony.ts` | a colony after the launch | `colony.ts <port> <shots> <kept>` | keep | needs reference games |
| `found.ts` | founds a second town | `found.ts <port> <shots> [kept]` | keep | needs reference games |
| `launch.ts` | rocket take-off | `launch.ts <port> <shots> <kept>` | keep | needs reference games |
| `endScreen.ts` | end screen on small windows | `endScreen.ts <port> <shots> <kept>` | keep | needs reference games |
| `hands.ts` | holding the button on a workshop | `hands.ts <port> <shots> <kept>` | probably useless | needs reference games |
| `age1.ts` | plays age 1 with the mouse | `age1.ts <port> <shots> <profile>` | probably useless | not tried |
| `age2.ts` | plays age 2 to 3 with the mouse | `age2.ts <port> <shots> <profile>` | probably useless | not tried |
| `boite.ts` | a box of items placed and taken (writes data) | `boite.ts desktop` | probably useless | not tried |
| `sauvegarde.ts` | saved tiles come back after reload (writes data) | `sauvegarde.ts` | probably useless | not tried |
| `viser.ts` | aiming at a tree or a rock | `viser.ts <port> <shots>` | probably useless | not tried |

## Land, buildings, drawing

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `kept.ts` | pictures of each kept game | `kept.ts <port> <shots> <kept>...` | keep | needs reference games |
| `keptSpeed.ts` | drawing speed of kept games | `keptSpeed.ts <port> <shots> <kept>...` | keep | needs reference games |
| `effects.ts` | visual effects in the real page | `effects.ts <port> <shots> shots <age...>` | keep | needs reference games |
| `councilViews.ts` | pictures of a robot town for the council | `councilViews.ts <port> <game.json> <land> <shots>` | keep | not tried |
| `towns.ts` | towns on relief and on the shore | `towns.ts <port> <shots>` | keep | not tried |
| `chemins.ts` | paths drawn with the mouse | `chemins.ts <port> <shots>` | keep | not tried |
| `canal.ts` | canals and high bridges | `canal.ts <port> <shots> <kept age7>` | keep | needs reference games |
| `canalUndo.ts` | undo and redo of canals | `canalUndo.ts <port> <shots> <kept age7>` | keep | needs reference games |
| `viaduct.ts` | great viaduct | `viaduct.ts <port> <shots> <kept age7>` | keep | needs reference games |
| `ouvrages.ts` | works on the water | `ouvrages.ts <part> <port> <shots>` | keep | needs reference games |
| `ville.ts` | City editor preview and replay | `ville.ts` | probably useless | not tried |
| `city.ts` | a city grown on 3 maps (own server) | `city.ts [port] [shots]` | probably useless | not tried |
| `climbTrial.ts` | paths going up steps | `climbTrial.ts <port> <shots>` | probably useless | not tried |
| `relief.ts` | buildings and paths on relief | `relief.ts <port> <shots>` | probably useless | not tried |
| `pont.ts` | road bridge and poles | `pont.ts <port> <shots>` | probably useless | not tried |
| `batiments.ts` | buildings of later ages, day and night | `batiments.ts <port> <shots>` | probably useless | not tried |
