# Simulations

The robot mayor playing without a page; the robot itself stays in `apps/game-rules/tools/`.
Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/simulations/<command>`.
Shared helpers: `common.ts` (flags, reading a save), `journals.ts` (journals of a long game).
State: run on 2026-12-31. "Reference games" are `apps/game-rules/tests/checkpoints/`, none today.

## Play

| Path | Purpose | Command | State |
|---|---|---|---|
| `goalRound.ts` | one game per land, how many reach age 7 (about 30 min of computing per land) | `goalRound.ts <lands.json> <folder> [at once] [--minutes=]` | works (2 lands, 5 min) |
| `drawLands.ts` | 12 new lands, 3 per sort | `drawLands.ts <out.json>` | works |
| `longGame.ts` | one long game with a journal | `longGame.ts <land> <folder>` | works |
| `age_run.ts` | one age; `keep` remakes the reference games, from age 1 up | `age_run.ts <age> [seconds] [keep]` | works (age 1) |
| `whole_game.ts` | one whole game to the rocket | `whole_game.ts [land] [iso] [last age]` | not tried |
| `colony_run.ts` | colonies after the launch | `colony_run.ts <file of whole_game> [planet...]` | not tried |
| `council.ts` | town council: barrier to barrier | `council.ts <folder>` | not tried |
| `city.ts` | the living city, 30 minutes per age; above age 1 needs reference games | `city.ts [ages...]` | works (age 1) |
| `gaps.ts` | long moments with nothing new; a first age above 1 needs reference games | `gaps.ts [seed] [first] [last]` | works (age 1) |
| `villages.ts` | jobless people before and after sending groups; needs reference games | `villages.ts <age> [alone]` | not tried: no reference game |

A blocked or stopped town goes on from its save (`--minutes` and `--stuck` count in this run):
`longGame.ts <land> <new folder> --from=<folder>/fin.json --stuck=3 --minutes=600`

## Read a game

| Path | Purpose | Command | State |
|---|---|---|---|
| `goalRound.ts` | French table of a goal round, those short of age 7 first | `goalRound.ts --read <folder>` | works |
| `powerOf.ts` | machines without current, poles, dark quarters of a save | `powerOf.ts <save.json>` | works |
| `history.ts` | the history kept in a save: goods over time, stocks that rise, dips, built then removed | `history.ts <save.json> [--short\|--log\|--item=]` | works |
| `needs.ts` | what each research and monument takes (no save) | `needs.ts [--age=5]` | works |
| `waits.ts` | long waits of a long game | `waits.ts <folder>` | works |
| `roundTable.ts` | the report table of a full round | `roundTable.ts <round> [<last round>]` | works |
| `diagnose.ts` | what blocks the rounds, short, in French (waits.ts blocks, anomalies; `--block=<n>`) | `diagnose.ts <round> [older rounds...]` | works |
| `stages.ts` | a `council.ts` game against its graph (writes etapes.md) | `stages.ts <folder>...` | not tried |
| `journal.ts` | remakes the report of a cut `council.ts` run | `journal.ts <folder>` | not tried |

## Check the mayor

| Path | Purpose | Command | State |
|---|---|---|---|
| `moments.ts` | the mayor in frozen cities | `moments.ts [--minutes=]` | works |
| `frozen.ts` | invariants asked on towns once blocked (`reports/games/frozen/`, `frozen/invariants.ts`) | `frozen.ts [--only=<town>]` | works (1 town) |
| `spots.ts` | where the robot would build, one JSON line in, one out (used by `browser-trials/newInAge.ts`) | `spots.ts` | not tried |
