---
name: simulate-game
description: Use to let the robot play the game without a page - prove an age can be finished, play a whole game, or make the kept reference games again.
---
# Simulate the game

## When to use / not
- Use: a rule or engine change may block an age; you need a save at a given age.
- Not for drawing or interface work, nor to "check" a small change (use its test file, see check-code).

## Commands
All arguments in brackets are optional (`whole_game.ts` alone plays the default land).
| Command | Does | Time | State |
|---|---|---|---|
| `deno run -A --no-lock agent-tools/maire-equilibre/age_run.ts <age 1-9> [seconds] [keep]` | one age, in pieces; run again while exit code is 3 (0 reached, 1 stuck) | pieces of `seconds` (default 60) | not tried |
| `deno run -A --no-lock agent-tools/maire-equilibre/whole_game.ts [land code] [iso] [last age]` | one game from wreck to rocket, replayed at the end | about 20 min (file header) | not tried |
| `deno run -A --no-check agent-tools/maire-equilibre/longGame.ts <land> <folder> [--from=] [--lastAge=] [--minutes=] [--resume] [--set=]` | one long game of the mayor with journals; a file `stop` in the folder stops it | hours | not tried |
| `deno run -A --no-lock --no-check agent-tools/maire-equilibre/journal.ts <folder>` | rebuilds the report of a cut run | short | not tried |
| `deno task game:play [difficulty] [last] [first] [keep] [--saves]` | the older full run (`apps/game-rules/tools/playthrough.ts`) | long | not tried |
| `deno run -A --no-lock agent-tools/maire-equilibre/colony_run.ts <file of whole_game> [planet...]` | colonies after the launch | long | not tried |
| `deno run -A apps/game-rules/tools/robot_saves.ts` | kept games become player saves | short | not tried |

Env: `ROBOT_SAVES=<folder>` (default `$TEMP` or `/tmp`, then `zeoiso-robot`), `REGLES=<folder of rules>`,
`PIECE=900` and `GAME_FILE=` (whole_game in pieces), `ROBOT_MINUTES=`.

## Kept reference games (none today)
`apps/game-rules/tests/checkpoints/age*.json.gz` do not exist (removed 30/12).
`age_run.ts` is the way to make them again, one age after the other, from age 1:
`age_run.ts 1 1500 keep`, then `2 1500 keep`, and so on. `city`, `villages` and `gaps` do without: they start from a town of
the last round (`--town=` for another). Until then, anything that calls `recall()` for an age
with no file in `ROBOT_SAVES` fails: age_run above age 1, `robot_saves`, and the browser trials that load a kept game.

## Reads and writes
- Reads `iso-config/game-rules/`, the map configs.
- Writes temp saves; with `keep`, files in `checkpoints/` of `apps/game-rules/tests/` (made then, committed data).
- `--saves` and `robot_saves.ts` change `iso-saves/iso2/`; `--saves` first **removes** saves named `Robot - ...`.
  Never touch the player's own saves.

## Memory
- Robot code: `libs/server/play/` (the game played, `playRules.ts`: rules and land `V-YC8FEY3H`) and `apps/game-rules/tools/robot/`.
- Past results: `iso-game/.agent/BALANCE.md` (add new whole-game findings there, with the date).
- Rules notes: `libs/engine/game/RULES.md`, `libs/engine/game/CITY.md`.

## Pitfalls
- A kept game stops loading when a building, research or item id disappears: `recall()` says which.
- The robot is not a player: a pass does not prove the game is pleasant.

## Hand back
Age reached or stuck, game minutes, what it waited for, the command and the rules used. No saves in the repo
unless the task asks.
