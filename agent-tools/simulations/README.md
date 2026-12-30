# Simulations

The robot mayor playing without a page; the robot itself stays in `apps/game-rules/tools/`.
Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/simulations/<command>`.

## Games

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `age_run.ts` | one age from its kept game; `keep` remakes kept games | `age_run.ts <age> [seconds] [keep]` | keep | needs reference games |
| `longGame.ts` | one long game with a journal | `longGame.ts <land> <folder>` | keep | not tried |
| `council.ts` | town council: barrier to barrier | `council.ts <folder>` | keep | not tried |
| `moments.ts` | the mayor in frozen cities | `moments.ts` | keep | works |
| `whole_game.ts` | one whole game to the rocket | `whole_game.ts [land] [iso] [last age]` | keep | not tried |
| `colony_run.ts` | colonies after the launch | `colony_run.ts <file of whole_game> [planet...]` | keep | not tried |
| `spots.ts` | where the robot would build (used by newInAge) | `spots.ts` | keep | not tried |

## Reading a game

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `needs.ts` | what each research and monument takes | `needs.ts [--age=5]` | keep | works |
| `waits.ts` | long waits of a long game | `waits.ts <folder>` | keep | works |
| `stages.ts` | a game against its graph (writes etapes.md) | `stages.ts <folder>...` | keep | not tried |
| `journal.ts` | remakes the report of a cut run | `journal.ts <folder>` | keep | not tried |
| `gaps.ts` | long moments with nothing new | `gaps.ts [seed] [first] [last]` | probably useless | needs reference games |
| `boredom.ts` | longest empty moment | `boredom.ts <age> [minutes]` | probably useless | needs reference games |
| `city.ts` | the living city, 30 minutes per age | `city.ts [ages...]` | probably useless | needs reference games |
| `villages.ts` | jobless people before and after sending groups | `villages.ts <age> [alone]` | probably useless | needs reference games |
