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
| `deno run -A --no-lock agent-tools/maire-equilibre/objectives_report.ts` | objectives against the composed buildings | tried, 1 s |
| `deno run -A --no-lock agent-tools/maire-equilibre/needs.ts [--age=] [--people=] [--of=id] [--item=id] [--json]` | what each goal takes, pure sums | tried, 1 s |
| `deno run -A --no-lock apps/game-rules/tools/balance.ts` | raw cost and minutes per age | not tried |

## From a game
Play it first (see [simulate-game](simulate-game.md)), then on its folder, in `agent-tools/maire-equilibre/`:
`waits.ts <folder> [--least=8]` (long waits and their cause), `stages.ts <folder>...` (game against graph,
**writes** `etapes.md`). `gaps.ts [seed] [first] [last]` (longest moments with nothing new, needs kept games).

## Reads and writes
Reads `iso-config/game-rules/`.

## Memory
- `iso-game/.agent/BALANCE.md`: past measures (add yours there, dated).
- `deno run -A --no-check agent-tools/maire-equilibre/resources.ts <round folder> [--out=<report.md>]`: what 12 real games used of each
  good, compared inside its level of recipe and by age, what is thrown away or stays in stock (1 s, no game played).
- `agent-tools/archive/maire/structure-decembre-2026.md`: measured waits and transports.
- Balance settings of 29/12: `agent-tools/archive/scripts/equilibre.ts` (do not rerun).

## Hand back
The numbers with the command and date, what drags and why, a proposed change (not applied unless asked).
A report for the owner goes in `documents/` only if asked.
