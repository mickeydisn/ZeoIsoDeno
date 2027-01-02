---
name: measure-speed
description: Use when the task is about smoothness, frame rate, stutter, flicker, blocks shifting by a px while walking, rules tick time or shaders.
---
# Measure speed

Use only on a speed task, and measure before rewriting anything. Its scripts open a headless Chrome: allowed
without asking when the task is about speed. Every script uses `launchBrowser` of
`agent-tools/shared/browser.ts`, which closes Chrome by itself.

## Commands (details in [the display README](../display/README.md))
| Command (`deno run -A --no-lock --no-check --config deno.json agent-tools/display/...`) | Does |
|---|---|
| `lag.ts <out> <save.json> <light\|extra\|empty> <walk\|still> [tag]` | late pictures of a save and what ran in them, about 100 s |
| `scroll.ts <save.json> [--look=] [--zoom=] [--go=] [--mood={snow:1}]` | scrolling that jumps: `uneven` must stay near 0; `--keep` then `--worker` compare before and after; `--mood` forces a sky |
| `ticks.ts <save> [ticks]` | ms a rules tick, hash of the final state (seconds) |
| `lateCalls.ts [old drawLoop.ts]` | page and worker loops with late calls, no browser |
| `walk.ts <out> pixel:off:60:1 ...` | walk in the real page (only when asked) |
| `python3 agent-tools/display/stutter.py <out> <case>...` | late pictures and jolts of that walk |
| `shaderText.ts`, `nightTables.ts` | a shader or night refactor changed nothing |

`<save.json>`: a `.json` of `iso-saves/iso2/` (`ls`, take the age asked; read only, do not open it). Empty on
31/12/2026: take `<round>/<town>/age<n>.json` of `agent-tools/mayor/games/runs/` and give it its land, code in `<round>/cartes.json`:
`jq --arg w "bois-vallee-<code>" '.save |= ((if type=="string" then fromjson else . end) | .world.id=$w)' age3.json > <scratchpad>/age3.json`. `<out>`:
always a folder outside the repo.

## Blocks shifting by 1 px while walking
After any change to the camera, pixel snapping, enlargement or a definition (needs numpy and Pillow):
`deno run -A --no-lock --no-check --config deno.json agent-tools/display/pixelShift.ts <save.json> [--look=extra,light] [--zoom=0.5,0.75,1] [--seconds=3] [--out=<folder>]` (about 2 min)

One line a case: `OK`; `SHIFT ... by (dx,dy) px xN` (N blocks moved apart from the picture, exit 1); `UNSURE`
(the walker did not move or the picture mostly changes: look at the frames). A few blocks "off" under an `OK`
are movers or repeated textures. Looks: `extra` = "Pixel art", `light` = "Légère".

## Traps of a capture
- Compare still blocks with the one move of the whole picture, taken first: not two frames as they are, not by
  eye, not each block's own move (false alarms).
- Hiding the panels hides the canvas too unless it is set visible again; hide the small map (it moves on its own).
- The screen ratio of the capture must give one px for one px of the canvas (`canvasRatio`), else it resamples.
- Effects off and reduced motion, or light and swaying trees drown the measure. People move: the game is not paused.
- The picture slides by parts of a px, and a straight edge says nothing along itself.

## Lessons
1. Mean fps hides jerks: look at gaps between pictures (p95, count over 25 ms) and the change of step.
2. Measure page and worker apart: a worker on time still jerks if the page sends the camera late.
3. Figures move with machine load: repeat, compare before and after in the same minute.
4. A trial draws a save on the default land, not its own: compare with and without your change.
5. Speed work on the rules must not change the final state: hash of saved games (`ticks.ts`) and of a mayor game.

How the picture is built, traps of big towns, looks wanted: [rendering](../memory/rendering.md).

## Hand back
Before and after figures with the case, the save and the command.

## The report page
Write the words and the before/after tables in a `.md` (French), then
`deno run -A --no-lock --no-check --config deno.json agent-tools/display/speedReport.ts <notes.md> [--lag=<folder of lag.ts>]`
writes `speed/fluidite.html` and renews the index. Your `.md` is the violet frame; the figures of a run go through `--lag`.
Rules of every report (one page, older one archived, the words of the agent in the violet frame): [notebook](../notebook/skill.md).
