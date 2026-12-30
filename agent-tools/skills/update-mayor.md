---
name: update-mayor
description: Use for any change to the city mayor (libs/engine/game/mayor, its configs in mayor.json) and for any report of a full test round - separates the coding from the test games, played in one fixed round and reported in one fixed table.
---
# Update the mayor

One mayor (`libs/engine/game/mayor/`, README there), several configs (`iso-config/game-rules/mayor.json`), the same
in the game and in simulations. **An agent does one phase, then hands back.**

| Phase | Who | Does | Never |
|---|---|---|---|
| 0. Circle check | the lead | the check below, before any change | skips it because the fix looks small |
| 1. Diagnose | one agent, reads only | from the last round, the costliest block and its cause; first question: why did the mayor not get out of it by himself? | plays, edits |
| 2. Code | one agent | one general rule, a wish, a lever or a setting; never an exception for one material, land or age | plays a full game |
| 3. Round | the lead, by command | plays the round below, once | edits the mayor, adds a game |
| 4. Report and decide | the lead | the table below, then keep, undo, or phase 1 again | |

## Phase 0: are we going round in circles?
The memory of the changes is `documents/maire-memoire.md`: one line per change of behaviour (theme, change and commit,
problem aimed at, effect seen, verdict). Before a change:
1. Read it. **Same theme there twice already: no third fix.** Look for the shared cause and correct that.
2. Search who else writes the same thing (places open, stop figure, priority, people, quarters). Two writers: first make
   one. A fix that adds "except when" to a rule, or undoes what another rule did, is the sign of a circle.
3. Follow the figure back: does it come from what the mayor himself caused (what was used, who works now, what is open)?
   That is a loop: take it from the goals instead. No brake and no exception on top of a loop.
4. Write the line, with the effect expected. After the round, write the effect seen and the verdict: gain, loss, mixed,
   unproven. A loss is undone, not patched.
5. A batch removes more lines than it adds, and leaves one writer for each setting.
6. **The champion**: the best game of each land (`documents/maire-plan-des-postes.md`). A batch that does not beat it is
   taken out. A gap smaller than between two games of the same code is luck, not progress.

Every 5 changes, or when the user asks: one agent reads the history, one reads the present code (who writes what, swings
counted in the journals, duplicates, time spent), both without editing; the lead crosses them.

## Phase 2: checks while coding
- **The frozen towns first**: `deno run -A --no-check agent-tools/simulations/frozen.ts` asks the invariants on towns that
  were once blocked, in under a minute. A broken invariant stops the commit.
- The coding agent plays no before/after games: it makes its change and stops. The next round and its history
  (below) judge it. At most one short round, by the lead, when a change is doubtful.
  **Time box, written in every brief: 15 minutes in all, 5 replayed game minutes at most, no trace after the cause is
  known.** Out of time: hand back the simplest rule, or the cause without a rule.
- Once, at the end, under 3 minutes in all: `deno task check`, `deno task configs:check`, the mayor tests named in the
  task, and `agent-tools/simulations/moments.ts` only if the choices must stay the same. A script may load a save and
  advance it a few minutes. The agent says what it did not verify.

## Phase 3: the round
Three lands in parallel, one folder per round: `V-E9YTBN4U` (vallee), `M-A9HSJVBS` (montagne), `B-7KMPR4TWX` (mer).

| Round | Options | For |
|---|---|---|
| short | `--from=<ageN.json> --minutes=24` to `48` (one or two days) | **one change at a time**: does the rule work, what else moves? |
| full | `--stuck=3 --lastAge=6`, from the start | **a batch**: all the changes that passed their short round, together |

One commit per change, so that a batch that goes wrong can
be taken apart: replay short rounds without each suspect.

`deno run -A --no-check agent-tools/simulations/longGame.ts <land> agent-tools/reports/games/runs/<round>/<name> --mayor=<config> --blocked=0 <options>`

- Commit first, and write the commit in `<round>/commit.txt`: code that changes meanwhile proves nothing.
- A full round is played **once**: a bad result is a result. If it does not answer the question, say so.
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
| Arrivée à chaque âge | minute, ages 2 to 7 |
| Habitants | at the end, of which without work |
| Bâtiments | standing at the end |
| Ressources de base collectées | total, then the five largest |
| Objets fabriqués | total |
| Actions du maire | total: orders, payments, works, things given back |
| Quêtes et recherches | done |
| Trains | lines, trains, goods carried |
| Plus longue attente | what for, how long |

A figure that is missing is written "–", never guessed. Complete the memory (phase 0), then, after the table, five lines at most: better or worse than the
last round, the blocks he did not solve by himself (`agent-tools/simulations/waits.ts <folder>`), what comes next.
Then delete the folders of older rounds; keep the last one.

## The history of a game
Each save holds what was made, used, stored and on the move by item, the actions (player `j`, mayor `m`) and the events
since it began. Use it before reading journals, in phase 1 and in phase 4:
`deno run -A --no-check agent-tools/simulations/history.ts <city>/fin.json [options]`
- no option: town, `made/used stock+moving` by item, stocks that only rise, dips in the longest waits, built then removed;
- `--item=a,b`: those items only; `--log`: every action and event;
- `--around=<action or building> --item=<id>`: pieces a minute before and after each such action.

In phase 4, add under the five lines at most 3 lines of history findings (`--short` prints the material, one per city).

## Pitfalls
- One game more "to be sure" is how a task lasts an hour.
- After each block solved, its town joins the frozen towns, with the invariant that would have shown it.
- Usual signs of a block: refused orders, idle people, stores full of one good, a workshop at 0 %.
- What was tried and dropped: `documents/maire-structure.md`.
