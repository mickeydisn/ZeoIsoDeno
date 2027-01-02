# Mayor and balance

The robot mayor playing without a page, the reading of its games, and the balance of the rules. The robot itself stays in `apps/game-rules/tools/`.

From the root of the repo:
`deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/<folder>/<script> [arguments]`

## Where to start

- Play a full round: `play/drawLands.ts`, then `play/goalRound.ts`.
- Report of a round: `play/goalRound.ts --read`, `read/roundTable.ts`, `read/compareRounds.ts`, `read/diagnose.ts`.
- Balance of the goods over several games: `read/resources.ts`.
- Rules alone, no game: `rules/`.

## Folders

| Folder | Content |
|---|---|
| `planner/` | small model of an age, without map: predicts its minutes, looks for the best order of works |
| `perf/` | full performance pass of a tree: simulation bench, the 15 mayor tests and the other engine tests timed, one `moments` run (`perf/timeAll.ts <tree>`); hot spots of a CPU profile (`perf/hot.ts <file.cpuprofile>`) |
| `play/` | plays games |
| `read/` | reads games |
| `rules/` | sums on the rules, no game |
| `check/` | checks the mayor |
| `plan/` | plan of a whole city before any game, as a page (`plan/README.md`) |
| `balance/` | proposed balance of the rules |
| `outposts/` | outposts on the map and their windows |
| `games/` | local games, not in Git: `runs/` (rounds), `frozen/` (towns of `frozen.ts`), `archive/` (tables and reports of removed rounds) |

Shared helpers: `common.ts` (flags, saves, town folders, mean, median, markdown table), `journals.ts` (journals of a long game, names).

## planner/

| Script | What it does |
|---|---|
| `fit.ts <round>... [--rows] [--show=<town>/<age>]` | the minutes of each age: played against the small model; `--show`: work by work |
| `search.ts <round>... [--tries=3000] [--age=]` | the best order of works the model finds, against the plain one |
| `model.ts` | the model itself (imported) |

## play/

| Script and arguments | What it does |
|---|---|
| `drawLands.ts <out.json>` | draws 12 new lands, 3 of each sort |
| `goalRound.ts <lands.json> <folder> [at once] [--minutes=1000]` | one game per land, how many reach age 7 (about 30 min of computing per land); at once: cores less 4 by default, no more than the lands |
| `goalRound.ts --read <folder>` | French table of a played round, no game |
| `longGame.ts <land> <folder> [--from=] [--stuck=] [--minutes=] [--resume]` | one long game with its journals (`longGame/trade.ts`: the outposts); a stopped town goes on with `--from=<folder>/fin.json` |
| `slices.ts <folder> <round>... [--n=6] [--days=2] [--against=]` | **first try of a change, in about a minute**: 1–2 game days replayed from saves taken at random in played rounds; milestones reached sooner |
| `ageWindows.ts <round> <folder> [--ages=] [--against=]` | short trial of a change: each age of a played round replayed alone from its save, all at once; minutes gained (`--read` to reread) |
| `ageRun.ts <age> [seconds] [keep]` | one age from its reference game; `keep` writes the next one |
| `wholeGame.ts [land] [iso] [last age]` | one whole game to the rocket |
| `colonyRun.ts <file of wholeGame.ts> [planet...]` | colonies after the launch (not tried) |
| `council.ts <folder>` | town council, barrier to barrier |
| `journal.ts <folder>` | remakes the report of a cut `council.ts` run |
| `city.ts [ages...] [--town=]` | the living city, 30 minutes per age |
| `gaps.ts [seed] [first] [last] [--town=]` | long moments with nothing new |
| `villages.ts <age> [alone] [--town=]` | jobless people before and after sending groups |

## read/

| Script and arguments | What it does |
|---|---|
| `neededWorks.ts <days> <witness> <trial>...` | slices of `slices.ts` compared on the only works the monument needs: **the fair measure of a change of order** |
| `shopDelays.ts <round>...` | first workshops the monument needs: minutes waited before the order, and why (hands, no room, lacks) |
| `roundReport.ts <round> [<last round>] [--notes=<file.md>]` | **writes** the report page of a round in `../notebook/rounds/` (run by `goalRound.ts`) |
| `councilReport.ts <folder> [--against=] [--notes=]` | **writes** the page of a town council in `../notebook/council/` (run by `council.ts`) |
| `roundTable.ts <round> [<last round>]` | report table of a full round, one column a city |
| `compareRounds.ts <round> <older round> [--at=120,240,360,480]` | two rounds: minute each age is reached; people, buildings, age at some minutes |
| `roundTrade.ts <round> [<older round>] [--json=]` | length of each age, what the outposts brought, what stops a research |
| `diagnose.ts <round> [older rounds...] [--block=<n>]` | what blocks the rounds, short |
| `monumentWaits.ts <round or town>... [--age=]` | what each monument stage waited for last, and when its workshop came (research, order, price, walls, first piece) |
| `workOf.ts <save.json>...` | rules with `ageWork` (`REGLES=<folder>`): places held or empty by age, beds and idle people by age of home, carriers by band, goods nobody carries |
| `waits.ts <folder> [--least=8]` | long waits of one game and their cause |
| `buildTimes.ts <town or round>... [--json]` | time of each construction, order to end, by sort and distance; what it waited for (`longGame/builds.ts`) |
| `resources.ts <round or save>... [--age=] [--level=] [--out=]` | are the goods used evenly (levels: `resources/levels.ts`) |
| `history.ts <save.json> [--short] [--log] [--item=]` | history kept in a save |
| `chainDistances.ts <round>... [--items] [--since=]` | tiles from each workshop to what makes its inputs, and what swapping blocks between quarters would give |
| `minesOf.ts <round> [--save=fin.json] [--json]` | the quarters of mines of saved towns |
| `powerOf.ts <save.json>...` | current: quarters fed or not and why, given and needed of each network, generators and fuel |
| `villageWeights.ts <land> <save.json>` | how the mayor weighs each exchange in a saved town |
| `stages.ts <folder>...` | a `council.ts` game against its graph (writes `etapes.md`) |
| `councilViews.ts <port of shared/server.ts> <game.json> <land code> <folder> [x,y,name ...] [--night]` | pictures of a town for the council, in a browser: the town, a home, a work place, a harvest |

`diagnose/` is the parts of `diagnose.ts`.

## rules/ and check/

| Script and arguments | What it does |
|---|---|
| `rules/analyze.ts [folder] [--all]` | static analysis of the rules (`deno task rules:analyze`) |
| `rules/needs.ts [--age=] [--of=] [--then=]` | what each research, quest and monument takes |
| `rules/objectivesReport.ts` | objectives against composed buildings |
| `check/moments.ts [--minutes=] [--only=]` | the mayor in frozen cities: same orders as before or not |
| `check/frozen.ts [--only=<town>]` | invariants asked of towns once blocked (`check/frozen/invariants.ts`) |

## balance/

Rules worked out from rounds 15 and 16 (since removed). The sums now read the reference round (`--round=` for another). Nothing touches the game except `apply.ts --ecrire`. No game is played. Memory of the work, in French: `balance/notes.md`.

`propose.ts` is in the game and is not to be run again (it refuses without `--again`). Order of the first two passes: `propose.ts`, `apply.ts` (both twice after a change of recipe), then the sums.

| Script and arguments | What it does |
|---|---|
| `propose.ts --again` | writes `changements.json` from `propose/` |
| `apply.ts [--force] [--ecrire] [--liste=]` | puts the changes on the rules of today, into `regles/` |
| `pass3.ts` | writes `changements3.json` from `pass3/`, the third pass (in the game) |
| `goodsUsed.ts` | who took each good in the reference round (`donnees/bilan.json`) |
| `uses.ts [--regles=]` | what each age takes, down to the basic goods |
| `times.ts [--regles=] [--ecarts]` | time of each age, set on the real minutes |
| `compare.ts [--regles=]` | the same games counted with the new rules |
| `greatWorks.ts [--regles=]` | when the goods of each great work are ready |
| `ageLengths.ts` | length of each age, from the three sums above |
| `trades.ts [--label=avant]` | the most each exchange can bring |
| `ranks.ts` | each exchange at every size and rank of its village |
| `tradeGains.ts` | length of each age with and without trade |
| `outpostWeights.ts [--regles]` | the mayor's count of each outpost in recorded towns |
| `reachable.ts [--regles]` | proof that each age is reached from the one before; exit 1 on a circle |
| `control.ts [--write]` | goods reachable and used, no loop, prices payable without trade; `--write` saves `donnees/controle.json` |
| `report3.ts` | writes `../notebook/balance/rapport.html` (third pass) |

Imported only: `lib/` (rules, graph, towns, replay, values, bonus, reach, recipes, spending) and `report/`.

## outposts/

| Script and arguments | What it does |
|---|---|
| `placement.ts` | where every outpost stands on the real map, and whether one can walk to it |
| `windows.ts <port> <out folder> [village] [kept game]` | pictures of the windows of the trade routes (needs `shared/server.ts`) |

Report: `../notebook/outposts/rapport.html`, pictures in `../notebook/outposts/images/`, notes in `outposts/notes.md`.

## Notes

- Skills: `../skills/update-mayor.md`, `../skills/check-balance.md`, `../skills/read-game-report.md`, `../skills/simulate-game.md`, `../skills/town-council.md`.
- Memory: `../memory/mayor.md`, `../memory/rules-and-balance.md`.
- Documents: `../../documents/maire-structure.md`, `../../documents/maire-memoire.md`.
