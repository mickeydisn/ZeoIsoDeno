---
name: town-council
description: Use to judge how the mayor's towns look and feel - play to a barrier, let small agents hold a council of inhabitants on pictures and reports, change, compare. To unblock or change the mayor, use update-mayor.
---
# Town council (the look of the towns)

## When to use / not
- Use when the owner asks to make the robot city better (compact, pretty, not blocked).
- Not to reach an age or solve a block ([update-mayor](update-mayor.md)), not for drawing or balance jobs.

## The loop (owner's way of working, 29/12/2026; ask if unsure it still holds)
1. Lead only decides and checks; a Sonnet agent plays; other Sonnet agents code; Haiku agents are the council.
2. Play 3 games on 3 lands (V-YC8FEY3H, V-QZPJASXJA, M-9DQQ3QGX), barrier every 5 game days.
3. About ten Haiku inhabitants, each with a trade, read `rapport.md`, `carte.png` and views: walks, beauty,
   compactness, empty ground, readability from far.
4. Finish all code changes (check and named tests only), join them, then **one** common run, back 3 days.
5. Keep what is better; report a short before/after table (what was said, what changed, better or not).

Limits: the mayor's changes decide, they do not change the engine (carriers, rules, stocks). A rule change
suggested by the council is named and measured. Age 7 untouched. A new drawing: one example, then wait.

Saves: test saves appear in the world save; delete those of the previous test, never the player's own; keep the
last 7 daily saves and one at each age end.

## Commands
| Command | Does | State |
|---|---|---|
| `deno run -A agent-tools/maire-equilibre/council.ts <folder> [--from=<save>] [--to=<day>] [--land=<code>] [--set=habit=n,..] [--against=<folder>] [--last=<age>] [--real=<minutes>] [--stuck] [--show] [--site=<name>]` | plays to the next barrier and writes the report | not tried (long) |
| `... council.ts <folder> --keep` | shows the barrier of the folder as player saves | not tried |
| `deno run -A --no-check agent-tools/maire-equilibre/moments.ts [--minutes=] [--only=] [--set=] [--out=] [--against=] [--keep]` | the mayor in 13 frozen cities | tried, 36 s |
| `deno run -A --no-lock --no-check agent-tools/browser-trials/councilViews.ts <port> <game.json> <land> <folder> [x,y,name ...]` | street views for the council | not tried |

`moments` on 30/12 said all 13 cities play differently from `empreintes.json` (exit 1): compare numbers, and
`--keep` only for a wanted change. One run is noise: compare at least 3 (`--set=know.review=1215`, 1245, 1260).

## Reads and writes
In `<folder>`: `jour-N.json`, `barriere.json`, `etapes.jsonl`, `rapport.md`, `carte.png`, `bilan.json`.
`--show` and `--keep` write saves in `iso-saves/iso2/` and remove the previous ones of the same site.
`moments --keep` rewrites `apps/game-rules/tests/moments/empreintes.json`.

## Memory
- Read first: `documents/maire-structure.md` (how the mayor works); findings go in `documents/maire-memoire.md`.
- Code: `libs/engine/game/mayor/` (`know/habits.ts`: settings). A new idea is a wish or a lever, never an exception.
- Owner's wishes and lessons: `../memory/mayor.md`.

## Hand back
The before/after table, the folders used, what was kept or dropped. Run folders stay outside the repo.
