---
name: simulate-game
description: Use to let the robot play the game without a page - prove an age can be finished, play a whole game, or make the kept reference games again.
---
# Simulate the game

Use when a rule or engine change may block an age, or you need a save at a given age. Not for drawing or
interface work, nor to check a small change (its test file, [check-code](check-code.md)). For the 12-land
round of the mayor: [update-mayor](update-mayor.md).

## Commands (bracketed arguments are optional)
| Command | Does |
|---|---|
| `deno run -A --no-lock agent-tools/mayor/play/ageRun.ts <age 1-9> [seconds] [keep]` | one age, in pieces of `seconds` (60); run again while exit code is 3 (0 reached, 1 stuck) |
| `deno run -A --no-lock agent-tools/mayor/play/wholeGame.ts [land code] [iso] [last age]` | one game from wreck to rocket, replayed at the end (about 20 min) |
| `deno run -A --no-check agent-tools/mayor/play/longGame.ts <land> <folder> [--from=] [--lastAge=] [--minutes=] [--resume] [--set=]` | one long game of the mayor with journals (hours); a file `stop` in the folder stops it |
| `deno run -A --no-lock --no-check agent-tools/mayor/play/journal.ts <folder>` | rebuilds the report of a cut run |
| `deno run -A --no-lock agent-tools/mayor/play/colonyRun.ts <file of wholeGame> [planet...]` | colonies after the launch |
| `deno task game:play [difficulty] [last] [first] [keep] [--saves]` | the older full run (`apps/game-rules/tools/playthrough.ts`), long |
| `deno run -A apps/game-rules/tools/robot_saves.ts` | kept games become player saves |

Env: `ROBOT_SAVES=<folder>` (default `$TEMP` or `/tmp`, then `zeoiso-robot`), `REGLES=<folder of rules>`
(try a change on a copy of the rules), `PIECE=900` and `GAME_FILE=` (wholeGame in pieces), `ROBOT_MINUTES=`.

## Kept reference games (none today, removed 30/12)
Make them again with `ageRun.ts 1 1500 keep`, then `2 1500 keep`, and so on; they go in `checkpoints/` of
`apps/game-rules/tests/` (committed data). Until then, what calls `recall()` for an age with no file in
`ROBOT_SAVES` fails: `ageRun` above age 1, `robot_saves`, the browser trials that load a kept game.
`play/city.ts`, `play/villages.ts` and `play/gaps.ts` start from a town of the last round (`--town=`).

## Traps
- `--saves` and `robot_saves.ts` change `iso-saves/iso2/`; `--saves` first **removes** saves named `Robot - ...`.
  Never touch the player's own saves.
- A kept game stops loading when a building, research or item id disappears: `recall()` says which.
- The robot is not a player: a pass does not prove the game is pleasant.

## See also
Robot code: `libs/server/play/` (`playRules.ts`: rules and land `V-YC8FEY3H`), `apps/game-rules/tools/robot/`.
Rules notes: `libs/engine/game/RULES.md`, `libs/engine/game/CITY.md`. Where findings go:
[check-balance](check-balance.md).

## Hand back
Age reached or stuck, game minutes, what it waited for, the command and the rules used. No saves in the repo
unless the task asks.
