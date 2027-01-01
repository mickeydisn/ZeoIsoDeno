---
name: check-balance
description: Use to judge the rules - errors in the chains, what each goal asks, long waits, empty moments - and to write the reports.
---
# Check balance and make reports

Use after a rule change, or when the owner asks why an age drags.

## Read only, no game (about 1 s each)
| Command | Does |
|---|---|
| `deno task rules:analyze [folder] [--json] [--all]` | chains, goals, tutorial; exit 1 on error |
| `deno run -A --no-lock agent-tools/mayor/rules/objectivesReport.ts` | objectives against the composed buildings |
| `deno run -A --no-lock agent-tools/mayor/rules/needs.ts [--age=] [--people=] [--of=id] [--item=id] [--json]` | what each goal takes, pure sums |
| `deno run -A --no-lock apps/game-rules/tools/balance.ts` | raw cost and minutes per age |

## From games
Play first ([simulate-game](simulate-game.md), or a round of [update-mayor](update-mayor.md)). All start with
`deno run -A --no-check agent-tools/mayor/`.
| Script | Does |
|---|---|
| `read/waits.ts <folder> [--least=8]` | long waits and their cause |
| `read/stages.ts <folder>...` | game against graph, **writes** `etapes.md` |
| `play/gaps.ts [seed] [first] [last]` | longest moments with nothing new |
| `read/resources.ts <round folder> [--out=<report.md>]` | what real games used of each good, by level of recipe and age, what is thrown away or stays in stock |

The tools of the balance proposals (`agent-tools/mayor/balance/`) are listed in [the mayor README](../mayor/README.md).

## Traps
- Never change rules or balance from a drawing or wiring task: report the effect instead
  ([rules-and-balance](../memory/rules-and-balance.md)).
- New measures: `documents/maire-memoire.md` for the mayor, `agent-tools/mayor/rounds/` for a round, dated.
  `iso-game/.agent/BALANCE.md` is history (nine ages).
- Older measures of waits and transports: `agent-tools/archive/maire/structure-decembre-2026.md`.

## Hand back
The numbers with the command and date, what drags and why, a proposed change (not applied unless asked).
A report page for the owner only if asked, in `agent-tools/notebook/balance/rapport.html`, the only one: replace it ([notebook](../notebook/skill.md)).

## After an HTML page is written
Then update the [notebook](../notebook/skill.md): `deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts` (index up to date, older page to `archive/`).
