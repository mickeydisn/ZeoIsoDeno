# Browser trials

Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/browser-trials/<command>`.
The browser is an installed Chrome or Edge (`EDGE_PATH` wins). `<port>`: a `serveur.ts` already running; `<shots>`: a folder for pictures; `<kept>`: a kept game `.json.gz`.

## Shared

| Path | Purpose | Command | State |
|---|---|---|---|
| `browser.ts` | finds and launches Chrome or Edge | imported | works |
| `serveur.ts` | server of game and editors (`startServer`) | `serveur.ts <tree> [port]` | works |
| `outils.ts` | pages, checks, errors (desktop and phone) | imported | works |
| `player.ts` | a player with the real mouse and keys | imported | not tried |
| `chores.ts` | gather, craft, build (used by several trials) | imported | not tried |
| `canalSite.ts` | river where the water trials play | imported | not tried |
| `viaductSite.ts` | place of the viaduct | imported | not tried |
| `menuServer.ts` | server of the interface trial page `ui-trial/` | `menuServer.ts [8129]` | not tried |
| `pageSteps.ts` | any page: named scripts, pictures, errors, overflows | `pageSteps.ts <url> <shots> name=js...` | not tried |
| `scene/` | drawing alone on a false town: server, measure, pictures, effects | `scene/measure.ts` | not tried |

## Game, menus, sound

| Path | Purpose | Command | State |
|---|---|---|---|
| `debut.ts` | title, walk, gather, save, load | `debut.ts <port> <shots>` | not tried |
| `menus.ts` | every menu, desktop and touch (port 8105) | `menus.ts desktop` | not tried |
| `sounds.ts` | every sound the page asks for | `sounds.ts <port> <shots> <kept>` | needs reference games |
| `petiteCarte.ts` | small map that follows the player | `petiteCarte.ts <port> <shots> start` | not tried |
| `newInAge.ts` | does what each age brings | `newInAge.ts <port> <shots> <age>` | needs reference games |
| `colony.ts` | a colony after the launch | `colony.ts <port> <shots> <kept>` | needs reference games |
| `found.ts` | founds a second town | `found.ts <port> <shots> [kept]` | needs reference games |
| `launch.ts` | rocket take-off | `launch.ts <port> <shots> <kept>` | needs reference games |
| `endScreen.ts` | end screen on small windows | `endScreen.ts <port> <shots> <kept>` | needs reference games |
| `age1.ts` | plays age 1 with the mouse | `age1.ts <port> <shots> <profile>` | not tried |
| `age2.ts` | plays age 2 to 3 with the mouse | `age2.ts <port> <shots> <profile>` | not tried |

## Land, buildings, drawing

| Path | Purpose | Command | State |
|---|---|---|---|
| `kept.ts` | pictures of each kept game | `kept.ts <port> <shots> <kept>...` | needs reference games |
| `keptSpeed.ts` | drawing speed of kept games | `keptSpeed.ts <port> <shots> <kept>...` | needs reference games |
| `effects.ts` | visual effects in the real page | `effects.ts <port> <shots> shots <age...>` | needs reference games |
| `councilViews.ts` | pictures of a robot town for the council | `councilViews.ts <port> <game.json> <land> <shots>` | not tried |
| `towns.ts` | towns on relief and on the shore | `towns.ts <port> <shots>` | not tried |
| `chemins.ts` | paths drawn with the mouse | `chemins.ts <port> <shots>` | not tried |
| `canal.ts` | canals and high bridges | `canal.ts <port> <shots> <kept age7>` | needs reference games |
| `canalUndo.ts` | undo and redo of canals | `canalUndo.ts <port> <shots> <kept age7>` | needs reference games |
| `viaduct.ts` | great viaduct | `viaduct.ts <port> <shots> <kept age7>` | needs reference games |
| `ouvrages.ts` | works on the water | `ouvrages.ts <part> <port> <shots>` | needs reference games |
| `city.ts` | a city grown on 3 maps (own server) | `city.ts [port] [shots]` | not tried |
| `relief.ts` | buildings and paths on relief | `relief.ts <port> <shots>` | not tried |
| `batiments.ts` | buildings of later ages, day and night | `batiments.ts <port> <shots>` | not tried |
