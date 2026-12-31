---
name: read-game-report
description: Use when given a game report of the app "Parties et maire" (Markdown starting with "Pour lire ce rapport") - understand it, redo its tests, find the cause in the code and propose solutions.
---
# Read a game report

## When to use / not
- Use: the owner hands a report, or asks why a saved game or the mayor misbehaves.
- Do not change rules, balance or code unless asked: the answer is causes and proposals. Never write in `iso-saves/`
  and never read a save in full (`jq`).

## The report, section by section
| Section | What it says | Look in the code |
|---|---|---|
| La partie | state of the save: age, day, people, needs (100 % = fine), reserves | `apps/game-mayor/analysis/readGame.ts` |
| Erreurs, Alertes | the `why` of citizens and posts (their French text, count), orders refused, failed tests | search the French text in `iso-config/game-rules/` for its code, then the code in `libs/engine/game/` |
| Journal (extrait) | ages and buildings that appeared (the save keeps no full history) | |
| Le maire | the mayor (`libs/engine/game/mayor/`) put before a copy. It starts with an empty memory and plays only a short time | below |
| Tests lancés | last run of each, its command and last lines; `à regarder` = exit 1 with a verdict, not a crash | |
| Refaire | the commands, from the root | |

Mayor part: `lack` = what the first wish waits for; the table = what holds the age back (`know/forecast.ts`; causes are
those of `know/outlook.ts`); the wishes = `wish/*.ts` with their worth (`wish/worth.ts`); "Derniers choix" = arbiter
(`choose/arbiter.ts`, "PAS FAIT" with the lack, `choose/rules.ts` for what it forbids itself); actions in `lever/`
and `act/`; ground in `place/`. Read `documents/maire-structure.md` first (how it works), then `documents/maire-memoire.md` (what was tried).

## Redo
| Command | Does |
|---|---|
| `deno run -A --no-lock --no-check apps/game-mayor/tools/report.ts <save file> --observe` | the same report again |
| `deno run -A --no-lock --no-check apps/game-mayor/tools/observe.ts <save file> --minutes=20 --out=<scratch>/o.json` | the mayor plays on a copy |
| `deno run -A --no-check agent-tools/maire-equilibre/moments.ts` | 13 frozen cities: same play as before? (about 1 min) |
| `deno run -A --no-check agent-tools/maire-equilibre/history.ts <save file>` | what was made, used, stored, ordered and built over time (saves made since the history exists) |
| `deno task rules:analyze` | broken chains in the rules |

A heavy run at a time, `nice -n 15`. To try a mayor setting: `moments.ts --set=<habit>=<n>` (see [town-council](town-council.md)).

## Hand back
1. What is wrong (from the report, confirmed by a command). 2. The cause, with file and function. 3. One to three
proposals, each with its cost and the test that would show it works. Say which need a rule change. Nothing applied.
