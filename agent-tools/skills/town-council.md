---
name: town-council
description: Use to judge how the mayor's towns look and feel - play to a barrier, let small agents hold a council of inhabitants on pictures and reports, change, compare. To unblock or change the mayor, use update-mayor.
---
# Town council (the look of the towns)

Use when the owner asks to make the robot city better (compact, pretty, not blocked). This loop is about how
towns look (3 games); reaching age 7 is the 12-game loop of [update-mayor](update-mayor.md). Not for drawing or
balance jobs.

## The loop (owner's way of working, 29/12/2026; ask if unsure it still holds)
1. The lead only decides and checks; a Sonnet agent plays; other Sonnet agents code; Haiku agents are the council.
2. Play 3 games on 3 lands (V-YC8FEY3H, V-QZPJASXJA, M-9DQQ3QGX), barrier every 5 game days.
3. About ten Haiku inhabitants, each with a trade, read `rapport.md`, `carte.png` and views: walks, beauty,
   compactness, empty ground, readability from far.
4. Finish all code changes (check and named tests only), join them, then **one** common run, back 3 days.
5. Keep what is better; report a short before/after table (what was said, what changed, better or not).

## Commands
| Command | Does |
|---|---|
| `deno run -A agent-tools/mayor/play/council.ts <folder> [--from=<save>] [--to=<day>] [--land=<code>] [--set=habit=n,..] [--against=<folder>] [--last=<age>] [--real=<minutes>] [--stuck] [--show] [--site=<name>]` | plays to the next barrier and writes the report (long) |
| `deno run -A agent-tools/mayor/play/council.ts <folder> --keep` | shows the barrier of the folder as player saves |
| `deno run -A --no-check agent-tools/mayor/check/moments.ts [--minutes=] [--only=] [--set=] [--out=] [--against=] [--keep]` | the mayor in 13 frozen cities (36 s) |
| `deno run -A --no-lock --no-check agent-tools/mayor/read/councilViews.ts <port> <game.json> <land> <folder> [x,y,name ...]` | street views for the council |

In `<folder>`: `jour-N.json`, `barriere.json`, `etapes.jsonl`, `rapport.md`, `carte.png`, `bilan.json`.

## Traps
- `moments` differed from `empreintes.json` in all 13 cities on 30/12 (exit 1): compare numbers. `--keep` rewrites
  `apps/game-rules/tests/moments/empreintes.json`: only for a wanted change.
- One run is noise: compare at least 3 (`--set=know.review=1215`, 1245, 1260).
- `--show` and `--keep` of `council.ts` write saves in `iso-saves/iso2/` and remove the previous ones of the same
  site. Delete only test saves, never the player's; keep the last 7 daily saves and one at each age end.
- Limits of what the council may change: [mayor](../memory/mayor.md). Age 7 untouched; a new drawing: one
  example, then wait.

## See also
How the mayor works: `documents/maire-structure.md`; findings go in `documents/maire-memoire.md`. Code:
`libs/engine/game/mayor/` (`know/habits.ts`: settings).

## Hand back
The page with your notes, the folders used, what was kept or dropped. Run folders stay outside the repo.

## The report page
Each barrier writes `council/conseil.html` and renews the index. To add your before/after words:
`deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/councilReport.ts <folder> [--against=<folder>] --notes=<file.md>`.
Rules of every report (one page, older one archived, the words of the agent in the violet frame): [notebook](../notebook/skill.md).
