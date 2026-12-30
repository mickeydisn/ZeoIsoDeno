---
name: update-mayor
description: Use for any change to the city mayor (libs/engine/game/mayor, its configs in mayor.json) - separates the coding from the test games, which are played in one fixed round of their own.
---
# Update the mayor

One mayor (`libs/engine/game/mayor/`, README there), several configs (`iso-config/game-rules/mayor.json`), the same
in the game and in simulations. Work goes in four phases, in this order. **An agent does one phase, then hands back.**

| Phase | Who | Does | Never |
|---|---|---|---|
| 1. Diagnose | one agent, reads only | reads the journals of the last round (`waits.ts`), names the costliest block, its cause in the code | plays a game, edits |
| 2. Code | one agent | changes one thing: a wish, a lever or a setting, never an exception for one material, land or age | plays a test game |
| 3. Test round | another agent, or the lead by command | plays the fixed round below, once, on code nobody is editing | edits the mayor, adds a game |
| 4. Decide | the lead | compares with the last round: keep, undo, or go back to phase 1 with the next block | |

## Phase 2: the only checks allowed while coding
Once, at the end, under 3 minutes in all:
- `deno task check`
- the mayor's tests: `deno test -A --no-check --reporter=dot <files named in the task>`
- `deno run -A --no-check agent-tools/simulations/moments.ts` (40 s) only if the choices must stay the same.

The agent hands back with the code written and says "not tried in a game". It lists what the round should look at.
Several code tasks may be gathered before one round.

## Phase 3: the round
- The three lands: `V-E9YTBN4U` (valley), `M-A9HSJVBS` (mountain), `B-7KMPR4TWX` (seaside), in parallel, one folder per round.
- Two sizes, chosen by the lead before it starts:

| Round | From | Length | For |
|---|---|---|---|
| short | the save of the blocked age (`--from=<ageN.json>`) | `--minutes=60` | one fix: does the block go? |
| long | an empty land | `--lastAge=<n>`, `--stuck=3` (days of 24 minutes with nothing new) | after several fixes: which age is reached, how fast |

`deno run -A --no-check agent-tools/simulations/longGame.ts <land> agent-tools/reports/games/runs/<round>/<land name> --mayor=<config> --blocked=0 ...`

- Commit first, or note the commit: a round on code that changes meanwhile proves nothing.
- A round is played **once**. A bad result is a result: it goes to phase 4, the test agent does not fix and replay.
- Saves made under older rules or with ids that are gone are not used: take a new long round.
- Two configs in competition: same round, same lands, one folder per config.

## Hand back of a round
One table, one line per land: age reached and at what minute, people and idle people, what it waited for longest
(`deno run -A --no-check agent-tools/simulations/waits.ts <folder>`), seconds of thinking. Beside it, the last round.
Then the three costliest blocks. Delete the folders of older rounds once compared; keep only the last one.

## Pitfalls
- One game more "to be sure" is how a task lasts an hour. If the round does not answer, say so.
- Refused orders, idle people and a cause that says "enough" while the next workshop stands empty are the usual signs.
- What was tried and dropped: `documents/maire-structure.md`.
