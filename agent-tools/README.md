# agent-tools

Scripts, trial pages and tools that are not part of the game or its editors: mostly written by AI agents to test,
simulate, take pictures or make reports. Gathered here on 2026-12-30 so that the owner can sort them.

**How to use these tools: [skills/](skills/README.md)**, one file per job, with commands and memory.

**Nothing in the game or the editors may import from `agent-tools/`** (checked by `.agent/cleaner/check-deps.ts`,
run by `libs/tests/structure_test.ts`). The scripts here may read anything.

New trial, simulation, picture and report scripts go in one of these folders, with a line here. Run them from the root
of the repo. "Last git change" is the last commit before the move. "Opinion" is a first guess: nothing was deleted, and
the moved scripts were only type-checked, not run.

## browser-trials/

Trials of the 2D page in a headless browser (Edge, puppeteer).

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `outils.ts` | shared helpers: browser, checks, page errors | the trials below | 2026-12-26 | keep |
| `player.ts` | a player with the real mouse and keys | the trials below | 2026-12-30 | keep |
| `chores.ts` | what a player does again and again (gather, craft, build) | age1.ts, age2.ts | 2026-12-24 | keep |
| `serveur.ts` | light server of the game and editors for the trials | most trials; lightServer.ts serves only city.ts | 2026-12-26 | keep |
| `lightServer.ts` | smaller server of the 2D page | city.ts | 2026-12-24 | keep |
| `menuServer.ts` | server of the interface trial page (ui-trial/) | a person or agent, by hand | 2026-12-30 | keep |
| `ui-trial/` | trial page of the interface: real rules, small fake land | menuServer.ts | 2026-12-30 | keep |
| `scene/` | trial and measure of the drawing (false town, pictures, effects) | a person or agent, by hand | 2026-12-23 | keep |
| `newInAge.ts` | does what each age brings, from the robot's kept game; asks ../simulations/spots.ts | a person or agent, by hand | 2026-12-30 | keep |
| `age1.ts` | plays age 1 with the mouse | a person or agent, by hand | 2026-12-26 | probably useless |
| `age2.ts` | plays age 2 to 3 with the mouse | a person or agent, by hand | 2026-12-25 | probably useless |
| `colony.ts` | a colony after the launch, with the mouse | a person or agent, by hand | 2026-12-30 | keep |
| `kept.ts` | loads each kept game of the robot and takes pictures | a person or agent, by hand | 2026-12-30 | keep |
| `keptSpeed.ts` | drawing speed of the kept games | a person or agent, by hand | 2026-12-30 | keep |
| `effects.ts` | visual effects in the real page | a person or agent, by hand | 2026-12-30 | keep |
| `sounds.ts` | lists every sound the page asks for | a person or agent, by hand | 2026-12-30 | keep |
| `councilViews.ts` | pictures of a robot town for the town council | a person or agent, by hand | 2026-12-30 | keep |
| `menus.ts` | opens every menu on desktop and touch screen | a person or agent, by hand | 2026-12-23 | keep |
| `debut.ts` | start of the game: title, walk, gather, save, load | a person or agent, by hand | 2026-12-24 | keep |
| `sauvegarde.ts` | saved tiles come back after reload | a person or agent, by hand | 2026-12-23 | probably useless |
| `ville.ts` | City editor preview and replay | a person or agent, by hand | 2026-12-23 | probably useless |
| `city.ts` | a city grown on 3 maps | a person or agent, by hand | 2026-12-23 | probably useless |
| `towns.ts` | towns on relief and on the shore | a person or agent, by hand | 2026-12-23 | keep |
| `found.ts` | founds a second town from the Map window | a person or agent, by hand | 2026-12-30 | keep |
| `canal.ts` | canals and high bridges with the mouse | a person or agent, by hand | 2026-12-30 | keep |
| `canalUndo.ts` | undo and redo of canals | a person or agent, by hand | 2026-12-30 | keep |
| `canalSite.ts` | finds the river where canal trials play | canal*.ts, ouvrages.ts, viaductSite.ts | 2026-12-24 | keep |
| `viaduct.ts` | great viaduct with the mouse | a person or agent, by hand | 2026-12-30 | keep |
| `viaductSite.ts` | finds the viaduct place | viaduct.ts | 2026-12-24 | keep |
| `ouvrages.ts` | works on the water | a person or agent, by hand | 2026-12-29 | keep |
| `chemins.ts` | paths drawn with the mouse | a person or agent, by hand | 2026-12-23 | keep |
| `climbTrial.ts` | paths going up steps | a person or agent, by hand | 2026-12-23 | probably useless |
| `relief.ts` | buildings and paths on relief | a person or agent, by hand | 2026-12-23 | probably useless |
| `pont.ts` | road bridge and poles, state set by script | a person or agent, by hand | 2026-12-23 | probably useless |
| `boite.ts` | a box of items placed and taken | a person or agent, by hand | 2026-12-23 | probably useless |
| `batiments.ts` | buildings of later ages by day and night | a person or agent, by hand | 2026-12-23 | probably useless |
| `endScreen.ts` | end screen on small windows | a person or agent, by hand | 2026-12-30 | keep |
| `launch.ts` | rocket take-off | a person or agent, by hand | 2026-12-30 | keep |
| `hands.ts` | holding the button on a workshop | a person or agent, by hand | 2026-12-24 | probably useless |
| `petiteCarte.ts` | small map that follows the player | a person or agent, by hand | 2026-12-30 | keep |
| `viser.ts` | aiming at a tree or a rock | a person or agent, by hand | 2026-12-23 | probably useless |

## simulations/

The robot mayor playing without a page. The robot itself stays in `apps/game-rules/tools/`.

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `age_run.ts` | one age from its kept game; `keep` remakes the kept games | test data (`apps/game-rules/tests/checkpoints/`), by hand | 2026-12-27 | keep |
| `longGame.ts` | one long game with a journal (`etapes.jsonl`) | by hand | 2026-12-30 | keep |
| `council.ts` | town council: a game that goes on barrier to barrier | by hand | 2026-12-30 | keep |
| `moments.ts` | the mayor in frozen cities (`apps/game-rules/tests/moments/`) | by hand | 2026-12-30 | keep |
| `whole_game.ts` | one whole game to the rocket | by hand | 2026-12-29 | keep |
| `colony_run.ts` | colonies after the launch | `browser-trials/colony.ts` reads its saves | 2026-12-28 | keep |
| `spots.ts` | where the robot would build, one JSON line in and out | `browser-trials/newInAge.ts` | 2026-12-24 | keep |
| `needs.ts` | what each research and monument takes | by hand | 2026-12-30 | keep |
| `stages.ts` | a game against its graph, stage by stage | by hand | 2026-12-30 | keep |
| `waits.ts` | long waits of a long game | by hand | 2026-12-30 | keep |
| `journal.ts` | remakes the report of a cut run | by hand | 2026-12-29 | keep |
| `gaps.ts` | long moments with nothing new | by hand | 2026-12-23 | probably useless |
| `boredom.ts` | longest empty moment | by hand | 2026-12-28 | probably useless |
| `city.ts` | the living city, 30 minutes per age | by hand (`libs/engine/game/CITY.md`) | 2026-12-26 | probably useless |
| `villages.ts` | jobless people before and after sending groups | by hand (`CITY.md`) | 2026-12-30 | probably useless |

## pictures/

Makers of pictures and comparison boards.

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `dungeons.ts` | the dungeons one under the other | by hand | 2026-12-29 | probably useless |
| `dungeonCity.ts` | the seven dungeons as one city | made `apps/quarter-inventory/web/donjons-cite.png` | 2026-12-29 | keep |
| `outposts.ts` | the outposts of every people | by hand | 2026-12-29 | keep |
| `stepBoard.ts` | board of the paths on slopes | by hand | 2026-12-23 | probably useless |
| `demo-dungeon.ts` | pictures of the places of the five demo games | writes `apps/demo-dungeon/web/img/` | 2026-12-30 | keep |
| `voxel-env/exports.ts` | writes the configs that carry Voxel Environment sheets to the game | by hand; named by `apps/asset-voxel-env/tests/configs_test.ts` | 2026-12-22 | keep |
| `voxel-env/format.ts` | rewrites the Voxel Environment configs in stable format | by hand; named by the same test | 2026-12-22 | keep |
| `voxel-env/mapSwitch.ts` | switches a map to the voxel assets | by hand | 2026-12-22 | probably useless |
| `voxel-env/compare.ts` | old asset against new, side by side | by hand | 2026-12-19 | probably useless |
| `voxel-env/preview.ts` | control picture of the engine | by hand | 2026-12-19 | probably useless |
| `building-config/` | looks of buildings on a sheet (`looks.ts`, `sheet.ts`) | by hand | 2026-12-22 | probably useless |
| `banana3/` | contact sheets and row silhouettes of the banana3 tiles | by hand | 2026-12-22 | probably useless |

## reports/

Text reports on the rules.

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `analyze.ts` | static analysis of the rules | `deno task rules:analyze` | 2026-12-26 | keep |
| `objectives_report.ts` | objectives against the composed buildings | by hand | 2026-12-26 | probably useless |

## checks/

Compare or rewrite configs from the code.

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `quarters.ts` | graphs of the growing quarters: what differs, `--write` writes | by hand, after a quarter changes | 2026-12-29 | keep |
| `quarterLooks.ts` | pictures and kits of the growing quarters (writes iso-config) | by hand, after a quarter changes | 2026-12-29 | keep |

## one-shot/

Writers run once for one job.

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `generator-map/formatMap.ts` | puts a map's files back in stable format | by hand; `apps/generator-map/tests/map_app_test.ts` checks the format | 2026-12-22 | keep |
| `generator-map/biome-plants.py` | plants of each biome of bois-vallee | by hand (`libs/engine/generator/map/RULES.md`) | 2026-12-21 | keep |
| `cut-icons.py` | cuts a sheet of icons into `libs/web/itemIconsData.json` | by hand, for new icons | 2026-12-26 | keep |
| `sound-recipes.py` | writes sound recipes | nobody | 2026-12-26 | probably useless |

## refonte-ages/

Design tools of the seven-age rework. Their pages and data stay in `documents/refonte-ages/`. Some write `iso-config/game-rules/`: read the header first.

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `modifier.ts` | applies the rework to a copy of the rules (`documents/refonte-ages/regles/`) | by hand | 2026-12-28 | keep |
| `generer.ts` | remakes the pages of `documents/refonte-ages/` | by hand | 2026-12-28 | keep |
| `brancher.ts` | writes the rework into the game rules | done once; `documents/refonte-ages/contrat.md` | 2026-12-30 | probably useless |
| `equilibre.ts` | balance settings written into the game rules | by hand (`contrat.md`) | 2026-12-30 | keep |
| `mecaniques.ts` | what each quarter block brings (source of the pages) | generer.ts, brancher.ts | 2026-12-28 | keep |
| `regles.ts` | reads a rules folder | generer.ts, brancher.ts | 2026-12-28 | keep |
| `simuler.ts` | plays a whole game in 10 s steps | generer.ts | 2026-12-28 | keep |
| `gisements.ts` | what a deposit holds | generer.ts | 2026-12-28 | keep |
| `modele.js, textes.json, robot.json, images.json` | model and data of generer.ts (`images.json` is empty) | generer.ts | 2026-12-28 | keep |

## to-sort/

Data or code nobody seems to use.

| Path | Purpose | Still used by | Last git change | Opinion |
|---|---|---|---|---|
| `batiments-posables/` | 759 JSON copies of `placeableData.ts`; the route now reads the code | nobody | 2026-12-30 | probably useless |
| `writeConfigs.ts` | writes `batiments-posables/` from the code | nobody | 2026-12-26 | probably useless |
| `removeoldgame.md` | plan for removing the old games (its paths are the old ones) | the owner | 2026-12-28 | keep |
| `dist-parties/` | logs of games played by agents (46 MB, ignored by git) | nobody; `simulations/stages.ts` and `waits.ts` can read them | not in git | probably useless |
| `kits/` | three 3D kit drawings no config uses (`campDessin.ts`, `storeWays.ts`, `warehouseTops.ts`) | nobody | 2026-12-30 | probably useless |
| `img-fixers/` | old HTML tools to fix images and palettes (were in `img/save/`, ignored by git) | nobody | not in git | probably useless |

## Stays in place (not moved)

| Path | Why |
|---|---|
| `apps/home/tools/checkApps.ts` | `deno task check`, CI |
| `apps/home/essai/pages.ts` | `deno task pages`, CI |
| `apps/game-iso2/tools/lightMasks.ts`, `iso-game/tools/plantVolumes.ts`, `iso-game/tools/pixelPalette.ts` | `deno task lights`, generated code |
| `apps/game-iso2/tools/quarterThumbs.ts` | run by `apps/quarter-inventory/serve.ts` |
| `apps/game-iso2/tools/isoLife/` | bakes sheets used by the asset editors and tests |
| `apps/generator-building-graph/tools/recipes.ts`, `matrix.ts` | `deno task building:*` |
| `apps/asset-voxel-building/tools/bakeSheets.ts` | bakes the sheets the tests check |
| `apps/game-rules/tools/playthrough.ts`, `balance.ts`, `startWalk.ts`, `robot/` | imported by tests (`deno task game:play`) |
| `apps/game-rules/tools/robot_saves.ts` | imported by `robot/`, which the tests use |
| `.agent/cleaner/check-deps.ts` | imported by `libs/tests/structure_test.ts` |
