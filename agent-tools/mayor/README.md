# Mayor and balance

The robot mayor playing without a page; the robot itself stays in `apps/game-rules/tools/`.
Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/<command>`.
Shared helpers: `common.ts` (flags, reading a save), `journals.ts` (journals of a long game).
State: run on 2026-12-31. "Reference games" are `apps/game-rules/tests/checkpoints/`, none today.

## Where to start

- Play a full round: `drawLands.ts` then `goalRound.ts`.
- Full report of a round: `goalRound.ts --read <folder>`, `roundTable.ts`, `diagnose.ts`.
- Balance of the goods over several games: `resources.ts <round folder> --out=...`.
- Rules alone, no game: `analyze.ts`, `objectives_report.ts`, `needs.ts`.

## Folders

- `parties/runs/`: games of the last round.
- `parties/tables/`: written reports.
- `parties/frozen/`: towns used by `frozen.ts`.

All of `parties/` is local, not in Git.

## Rules

| Path | Purpose | Command | State |
|---|---|---|---|
| `analyze.ts` | static analysis of the rules (`deno task rules:analyze`) | `analyze.ts` | works |
| `objectives_report.ts` | objectives against composed buildings | `objectives_report.ts` | works |

## Play

| Path | Purpose | Command | State |
|---|---|---|---|
| `goalRound.ts` | one game per land, how many reach age 7 (about 30 min of computing per land) | `goalRound.ts <lands.json> <folder> [at once] [--minutes=]` | works (2 lands, 5 min) |
| `drawLands.ts` | 12 new lands, 3 per sort | `drawLands.ts <out.json>` | works |
| `longGame.ts` | one long game with a journal | `longGame.ts <land> <folder>` | works |
| `age_run.ts` | one age; `keep` remakes the reference games, from age 1 up | `age_run.ts <age> [seconds] [keep]` | works (age 1) |
| `whole_game.ts` | one whole game to the rocket | `whole_game.ts [land] [iso] [last age]` | works (age 1) |
| `colony_run.ts` | colonies after the launch | `colony_run.ts <file of whole_game> [planet...]` | not tried |
| `council.ts` | town council: barrier to barrier | `council.ts <folder>` | works (2 days) |
| `city.ts` | the living city, 30 minutes per age, from a town of the last round | `city.ts [ages...] [--town=]` | works (ages 2, 4) |
| `gaps.ts` | long moments with nothing new; above age 1, a town of the last round | `gaps.ts [seed] [first] [last] [--town=]` | works (age 2) |
| `villages.ts` | jobless people before and after sending groups, one age of a town of the last round | `villages.ts <age> [alone] [--town=<round>/<town>]` | works (age 2, a few minutes; not age 1) |

A blocked or stopped town goes on from its save (`--minutes` and `--stuck` count in this run):
`longGame.ts <land> <new folder> --from=<folder>/fin.json --stuck=3 --minutes=600`

## Read a game

| Path | Purpose | Command | State |
|---|---|---|---|
| `goalRound.ts` | French table of a goal round, those short of age 7 first | `goalRound.ts --read <folder>` | works |
| `resources.ts` | are the goods used evenly? several games, by level of recipe (`agent-tools/mayor/read/resources/levels.ts`) and age, in French | `resources.ts <round or save>... [--age=] [--level=] [--out=<report.md>]` | works |
| `powerOf.ts` | machines without current, poles, dark quarters of a save | `powerOf.ts <save.json>` | works |
| `history.ts` | the history kept in a save: goods over time, stocks that rise, dips, built then removed | `history.ts <save.json> [--short\|--log\|--item=]` | works |
| `needs.ts` | what each research and monument takes (no save) | `needs.ts [--age=5]` | works |
| `waits.ts` | long waits of a long game | `waits.ts <folder>` | works |
| `roundTable.ts` | the report table of a full round | `roundTable.ts <round> [<last round>]` | works |
| `roundTrade.ts` | length of each age against another round, what the outposts brought, what stops a research (`echanges.jsonl`) | `roundTrade.ts <round> [<older round>] [--json=<file>]` | works |
| `villageWeights.ts` | how the mayor weighs each exchange in a saved town | `villageWeights.ts <land> <save.json>` | works |
| `diagnose.ts` | what blocks the rounds, short, in French (waits.ts blocks, anomalies; `--block=<n>`) | `diagnose.ts <round> [older rounds...]` | works |
| `stages.ts` | a `council.ts` game against its graph (writes etapes.md) | `stages.ts <folder>...` | works |
| `journal.ts` | remakes the report of a cut `council.ts` run | `journal.ts <folder>` | works |

## Check the mayor

| Path | Purpose | Command | State |
|---|---|---|---|
| `moments.ts` | the mayor in frozen cities | `moments.ts [--minutes=]` | works |
| `frozen.ts` | invariants asked on towns once blocked (`parties/frozen/`, `agent-tools/mayor/check/frozen/invariants.ts`) | `frozen.ts [--only=<town>]` | works (1 town) |
| `spots.ts` | where the robot would build, one JSON line in, one out (used by `browser-trials/newInAge.ts`) | `spots.ts` | works |

## Proposed balance (`propositions/`)

Rules worked out from rounds 15 and 16; nothing there touches the game unless `appliquer.ts --ecrire`. No game is played.
`proposer.ts` is in the game and must not be run again. Its order was: `proposer.ts`, `appliquer.ts` (both twice after a change of recipe), then the others, `rapport.ts` last.

| Path | Purpose | Command | State |
|---|---|---|---|
| `bilan.ts` | who took each good in the games of the round | `agent-tools/mayor/balance/goodsUsed.ts` | works |
| `usages.ts` | what each age takes on the graph, down to the basic goods | `agent-tools/mayor/balance/uses.ts [--regles=<folder>]` | works |
| `temps.ts` | time of each age, set on the real minutes | `agent-tools/mayor/balance/times.ts [--regles=<folder>] [--label=] [--ecarts]` | works |
| `proposer.ts` | writes `changements.json` from `proposer/` | `agent-tools/mayor/balance/propose.ts` | works |
| `appliquer.ts` | puts the changes on the rules of today, into `regles/` | `agent-tools/mayor/balance/apply.ts` | works |
| `comparer.ts` | the games of the round counted again with the new rules | `agent-tools/mayor/balance/compare.ts` | works |
| `echanges.ts` | the most each exchange can bring | `agent-tools/mayor/balance/trades.ts [--label=avant]` | works |
| `rangs.ts` | value and share of each exchange at every size, rank and choice of its village | `agent-tools/mayor/balance/ranks.ts` | works |
| `oeuvres.ts` | when the goods of each great work are ready, today and with the new stages | `agent-tools/mayor/balance/greatWorks.ts` | works |
| `durees.ts` | length of each age, from `comparer`, `oeuvres` and `temps` | `agent-tools/mayor/balance/ageLengths.ts` | works |
| `gains.ts` | length of each age with and without trade | `agent-tools/mayor/balance/tradeGains.ts` | works |
| `controle.ts` | goods reachable, used, no loop, researches payable, every price payable without trade | `agent-tools/mayor/balance/control.ts` | works |
| `rapport.ts` | writes `rapport-passe2.html` (first two passes) | `agent-tools/mayor/balance/report.ts` | works |
| `passe3.ts` | writes `changements3.json` from `passe3/`, the third pass, after round 16 | `agent-tools/mayor/balance/pass3.ts` | in the game |
| `recalage.ts` | length of the ages set right on round 16 | `agent-tools/mayor/balance/recalibrate.ts` | works |
| `pesee.ts` | the mayor's own count of each outpost in the recorded towns, no tick played | `agent-tools/mayor/balance/outpostWeights.ts [--regles] [--avant]` | works |
| `atteignable.ts` | proof that each age is reached from the one before; exit 1 on a circle | `agent-tools/mayor/balance/reachable.ts [--regles]` | works |
| `rapport3.ts` | writes `rapport.html`, the third pass | `agent-tools/mayor/balance/report3.ts` | works |

## Notes

- Skills: `../skills/update-mayor.md`, `../skills/check-balance.md`, `../skills/read-game-report.md`, `../skills/simulate-game.md`.
- Memory: `../memory/mayor.md`, `../memory/rules-and-balance.md`.
- Documents: `../../documents/maire-structure.md`, `../../documents/maire-memoire.md`.
