---
name: audit
description: Use to study the dungeon games (apps/demo-dungeon) - mechanics, links between games, game loops, effects on screen, their panels - or to bring that audit up to date after a change.
---
# Audit the dungeon games

Not for the panels of the main game ([check-panels](check-panels.md)); that one never reads `apps/demo-dungeon`.
It opens a headless browser with its own server on a free port (port 8098 is left alone). Run from the root, with `nice -n 15`.
`R` = `deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/audit/run.ts`.

## Commands, in order
| Command | Does |
|---|---|
| `R --code-only` | mechanics, links, loops, alerts; pictures kept (1 min when a game changed, else seconds) |
| `R` | the same, then photographs only what changed (a few things: fine; everything: about 20 min, go game by game) |
| `R --only=<ids or games>` | these scenes and panels again, changed or not (`--only=fire,haul-sablier`) |
| `R --all` | everything again: do it game by game with `--only`, no run over 5 minutes |
| `deno test -A --no-check agent-tools/dungeon/audit/changed_test.ts` | the change tracking |

Games for `--only`: `dungeon mission fire feast haul city grand arena horde metro foundry bigmap rempart foyers menu`.
`--only=centre` or `--only=centre:<game>`: only the middle of the screen (below).

## What is redone
Each scene and panel has its source files (`sources.ts`; `shared/`, `scene.ts`, `ui.ts` and the styles count for all).
`state.json` keeps date and hash: redone when a file is newer **and** its content differs, when its catalog entry changed or
a picture is missing. A failed capture is not retried until then. After changing the capture scripts themselves, use `--only`.

## The linked games (from « La Grande Carte »)
`linkedTrial.ts` opens Rempart, Fonderie and Foyers from their hexagon at ages 1 to 7 (`--view=debout` upright), forces the end
and reads the stars back; `linkedPlay.ts` plays their rules headless on real arenas: can each be won; `../linkedBalance.ts`
holds the numbers of the map. Their faults go to the session that wrote the game, then run again.

## The references (the owner's)
- A **game** is judged on « La Fonderie » (`js/foundry/`): its screen while played, its gestures, its folding panel, its buttons.
- **Panels common to all games** (pause, end, settings, help, choices, start) are judged on those of « La Grande Arène ».
A difference is reported, sent to the author of the game to correct, then checked again.

## Nothing in the middle while one plays
Asked by the owner: during play the middle 50 % × 50 % of the screen stays free (`centre.ts`, `ZONE`). Phone lying and
upright, computer, 2D and 3D. « Reste » = 3 s or more in a row; pauses, end cards and choices that stop the game do not count.
Only the first seconds of play are seen: something said later is missed. What is drawn in the scene (life bars, emoji) is read
from the code (`DRAWN`), not measured: add a line there for a new one. The check reports, it fixes nothing in the game.

## Add to the audit
- A **mechanic**: nothing, it is read from `web/js/docs/book.ts`. A game missing there is missing from the audit.
- A **scene**: one line of `scenes.json` (`id`, `game`, `place`, `mechanic` = its name in the book, `kind`, `how`, `arg`).
  A new `how`: `scenes.ts` (moments) and `inpage.js` (what is done in the page). Read the three pictures after.
- A **panel**: one entry of `audit/catalog/panels.json` (format of the panels audit); see `panels.ts`.
- A **loop figure**: `loops.ts`, imported from the game's modules, never retyped.
- What cannot be reached without a hook in the game stays out, listed « non capturé » with its reason.

## Read the pictures
A scene is provoked by script (a pickup laid beside the player, an animal moved): it shows how the effect looks, not how one
gets it. Dangers on a clock (steam jets, wind) may not be on screen when photographed. Night missions are dark.
A game error seen during a capture is an alert of the report: check first that the script did not cause it.

## The analysis
Your words go in `agent-tools/dungeon/audit/notes.md` only, one `## id` section each: `synthese`, a game id, `effets`,
`panneaux`, `centre`. The report frames them in violet. Start a game's part with « Lu dans le code », then « Jugement de l'IA ».
Say only what you read or saw in a picture; no figure of your own. Then `R --code-only`.

The report: `agent-tools/notebook/dungeons/audit.html` (local, not in Git; [notebook](../notebook/skill.md)).
