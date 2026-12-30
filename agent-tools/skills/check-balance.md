---
name: check-balance
description: Use to judge the rules - errors in the chains, what each goal asks, long waits, empty moments - and to write the reports.
---
# Check balance and make reports

## When to use / not
- Use after a rule change, or when the owner asks why an age drags.
- Do not change rules or balance from a drawing or wiring task: report the effect instead.

## Quick, read only
| Command | Does | State |
|---|---|---|
| `deno task rules:analyze [folder] [--json] [--all]` | chains, goals, tutorial; exit 1 on error | tried, 1 s |
| `deno run -A --no-lock agent-tools/reports/objectives_report.ts` | objectives against the composed buildings | tried, 1 s |
| `deno run -A --no-lock agent-tools/simulations/needs.ts [--age=] [--people=] [--of=id] [--item=id] [--json]` | what each goal takes, pure sums | tried, 1 s |
| `deno run -A --no-lock apps/game-rules/tools/balance.ts` | raw cost and minutes per age | not tried |

## From a long game
| Command | Does | State |
|---|---|---|
| `deno run -A --no-check agent-tools/simulations/longGame.ts <land> <folder> [--from=] [--lastAge=] [--minutes=] [--resume] [--set=]` | one long game with journals; a file `stop` in the folder stops it | not tried (hours) |
| `... simulations/waits.ts <folder> [--least=8]` | long waits and their first cause | tried, 0 s |
| `... simulations/stages.ts <folder>...` | game against graph; **writes** `etapes.md` in each folder | not tried |
| `... simulations/journal.ts <folder>` | rebuilds `suivi.md` of a cut run | not tried |

## Played by the robot (need the kept games, see simulate-game)
`gaps.ts [seed] [first] [last]`, `boredom.ts <age> [minutes]`, `city.ts [ages]` (`MINUTES=`),
`villages.ts <age> [alone]`, all in `agent-tools/simulations/`, with `deno run -A --no-lock`. Not tried.

## Reads and writes
Reads `iso-config/game-rules/`. `longGame` writes its folder and `canal.log` beside it.

## Memory
- `iso-game/.agent/BALANCE.md`: past measures (add yours there, dated).
- `documents/maire-structure.md`: measured waits and transports.
- Old long games: `agent-tools/to-sort/dist-parties/` (not in git; good to try `waits.ts`).
- Balance settings of 29/12: `agent-tools/refonte-ages/equilibre.ts`.

## Hand back
The numbers with the command and date, what drags and why, a proposed change (not applied unless asked).
A report for the owner goes in `documents/` only if asked.
