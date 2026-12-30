---
name: update-mayor
description: Use for any change to the city mayor (libs/engine/game/mayor, its configs in mayor.json) and for any report of a full test round - separates the coding from the test games, played in one fixed round and reported in one fixed table.
---
# Update the mayor

One mayor (`libs/engine/game/mayor/`, README there), several configs (`iso-config/game-rules/mayor.json`), the same
in the game and in simulations. **An agent does one phase, then hands back.**

| Phase | Who | Does | Never |
|---|---|---|---|
| 1. Diagnose | one agent, reads only | from the last round, the costliest block and its cause; first question: why did the mayor not get out of it by himself? | plays, edits |
| 2. Code | one agent | one general rule, a wish, a lever or a setting; never an exception for one material, land or age | plays a full game |
| 3. Round | the lead, by command | plays the round below, once | edits the mayor, adds a game |
| 4. Report and decide | the lead | the table below, then keep, undo, or phase 1 again | |

## Phase 2: checks while coding
Once, at the end, under 3 minutes in all: `deno task check`, `deno task configs:check`, the mayor tests named in the
task, and `agent-tools/simulations/moments.ts` only if the choices must stay the same. A script may load a save and
advance it a few minutes. The agent says what it did not verify. Several code tasks may be gathered before one round.

## Phase 3: the round
Three lands in parallel, one folder per round: `V-E9YTBN4U` (vallee), `M-A9HSJVBS` (montagne), `B-7KMPR4TWX` (mer).

| Round | Options | For |
|---|---|---|
| short | `--from=<ageN.json> --minutes=60` | one fix: does the block go? |
| full | `--stuck=3 --lastAge=6` | which age is reached, how fast |

`deno run -A --no-check agent-tools/simulations/longGame.ts <land> agent-tools/reports/games/runs/<round>/<name> --mayor=<config> --blocked=0 <options>`

- Commit first, and write the commit in `<round>/commit.txt`: code that changes meanwhile proves nothing.
- Played **once**: a bad result is a result. If it does not answer the question, say so.
- No save made under older rules: take a new full round.
- Two configs in competition: same round, same lands, one folder per config.

## Phase 4: the report of a full round
**Every full round is reported to the user with this table, in French, always the same rows in the same order**, one
column per city, the last round in brackets. It is printed ready to paste:

`deno run -A --no-check agent-tools/simulations/roundTable.ts <round folder> [<last round folder>]`

| Row | What |
|---|---|
| Âge atteint | and why the game ended |
| Jours de jeu | days of 24 minutes, and minutes |
| Temps réel | computing of the whole game, of which the mayor's thinking |
| Arrivée à chaque âge | minute, ages 2 to 6 |
| Habitants | at the end, of which without work |
| Bâtiments | standing at the end |
| Ressources de base collectées | total, then the five largest |
| Objets fabriqués | total |
| Actions du maire | total: orders, payments, works, things given back |
| Quêtes et recherches | done |
| Trains | lines, trains, goods carried |
| Plus longue attente | what for, how long |

A figure that is missing is written "–", never guessed. After the table, five lines at most: better or worse than the
last round, the blocks he did not solve by himself (`agent-tools/simulations/waits.ts <folder>`), what comes next.
Then delete the folders of older rounds; keep the last one.

## Pitfalls
- One game more "to be sure" is how a task lasts an hour.
- Usual signs of a block: refused orders, idle people, stores full of one good, a workshop at 0 %.
- What was tried and dropped: `documents/maire-structure.md`.
