# Simulations

The robot mayor playing without a page; the robot itself stays in `apps/game-rules/tools/`.
Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/simulations/<command>`.

## Games

| Path | Purpose | Command | State |
|---|---|---|---|
| `age_run.ts` | one age from its kept game; `keep` remakes kept games | `age_run.ts <age> [seconds] [keep]` | needs reference games |
| `longGame.ts` | one long game with a journal | `longGame.ts <land> <folder>` | not tried |
| `council.ts` | town council: barrier to barrier | `council.ts <folder>` | not tried |
| `moments.ts` | the mayor in frozen cities | `moments.ts` | works |
| `frozen.ts` | invariants asked on towns once blocked (`reports/games/frozen/`, `frozen/invariants.ts`) | `frozen.ts [--only=<town>]` | works |
| `whole_game.ts` | one whole game to the rocket | `whole_game.ts [land] [iso] [last age]` | not tried |
| `colony_run.ts` | colonies after the launch | `colony_run.ts <file of whole_game> [planet...]` | not tried |
| `spots.ts` | where the robot would build (used by newInAge) | `spots.ts` | not tried |

## Reading a game

| Path | Purpose | Command | State |
|---|---|---|---|
| `needs.ts` | what each research and monument takes | `needs.ts [--age=5]` | works |
| `history.ts` | the history kept in a save: goods over time, stocks that rise, dips, built then removed | `history.ts <save.json> [--short|--log|--item=]` | works |
| `waits.ts` | long waits of a long game | `waits.ts <folder>` | works |
| `roundTable.ts` | the report table of a full round | `roundTable.ts <round> [<last round>]` | works |
| `diagnose.ts` | what blocks the rounds, short, in French (waits.ts blocks, anomalies; `--block=<n>`) | `diagnose.ts <round> [older rounds...]` | works |
| `stages.ts` | a game against its graph (writes etapes.md) | `stages.ts <folder>...` | not tried |
| `journal.ts` | remakes the report of a cut run | `journal.ts <folder>` | not tried |
| `gaps.ts` | long moments with nothing new | `gaps.ts [seed] [first] [last]` | needs reference games |
| `city.ts` | the living city, 30 minutes per age | `city.ts [ages...]` | needs reference games |
| `villages.ts` | jobless people before and after sending groups | `villages.ts <age> [alone]` | needs reference games |
