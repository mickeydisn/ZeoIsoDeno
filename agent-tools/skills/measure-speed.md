---
name: measure-speed
description: Use when the task is about smoothness, frame rate, stutter, flicker, blocks shifting by a px while walking, rules tick time or shaders.
---
# Measure speed

## When to use / not
- Only on a speed task. Measure before rewriting anything.

## Commands (from the root; details in [../display-speed/README.md](../display-speed/README.md))
| Command (`deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/...`) | Does |
|---|---|
| `lag.ts <out> <save.json> <light\|extra\|empty> <walk\|still> [tag]` | **display speed**: late pictures of a save and what ran in them, headless browser, about 100 s |
| `scroll.ts <save.json> [--look=] [--zoom=] [--go=]` | **scrolling that jumps** without lag: `uneven` must stay near 0; `--keep` then `--worker` compare before and after |
| `ticks.ts <save> [ticks]` | ms a rules tick, hash of the final state (seconds) |
| `lateCalls.ts [old drawLoop.ts]` | page and worker loops with late calls, no browser |
| `walk.ts <out> pixel:off:60:1 ...` | walk in the real page (opens a browser, only when asked) |
| `python3 agent-tools/display-speed/stutter.py <out> <case>...` | late pictures and jolts of that walk |
| `shaderText.ts`, `nightTables.ts` | a shader or night refactor changed nothing |

## Blocks shifting by 1 px while walking
Use after any change to the camera, the pixel snapping, the enlargement or a definition. Needs numpy and Pillow.

`deno run -A --no-lock --no-check --config deno.json agent-tools/checks/pixelShift.ts <save.json> [--look=extra,light] [--zoom=0.5,0.75,1] [--seconds=3] [--out=<folder>]`

Read one line a case: `OK`; `SHIFT ... by (dx,dy) px xN` (N blocks moved apart from the whole picture by that much,
exit code 1); `UNSURE` (the walker did not move or the picture mostly changes: look at the frames). A few blocks
"off" under an `OK` are movers or repeated textures. Looks: `extra` = "Pixel art", `light` = "Légère".

Traps met:
- Compare still blocks with the one move of the picture, never two frames as they are, nor by eye.
- Hiding the panels hides the canvas too unless it is set visible again; the small map moves on its own, hide it.
- The screen ratio of the capture must give one px of it for one of the canvas (`canvasRatio`), else it resamples.
- Effects off and reduced motion, or light and swaying trees drown the measure. The game is not paused: people move.
- The picture slides by parts of a px: blocks are placed to a part of a px, and a straight edge says nothing along itself.
- Finding each block's move by itself (on every third px) gave false alarms: take the move of the whole picture first.

## Lessons
1. Mean fps hides jerks: look at gaps between pictures (p95, count over 25 ms) and the change of step.
2. Measure page and worker apart: a worker on time still jerks if the page sends the camera late.
3. Figures move with machine load: repeat, compare before and after in the same minute.
4. A trial draws a save on the default land, not its own: compare with and without your change.
5. For speed work on rules, the hash of the final state must not change.
6. A cache keyed on an object remade each tick never hits: check that it hits.
7. Open (30/12): on an age 7 save about 1 picture in 20 was still late.

How the picture is built, and the looks wanted: [../memory/rendering.md](../memory/rendering.md).

## Reads and writes
`<save.json>`: any `.json` of `iso-saves/iso2/` (`ls` it, take the age asked; read only, do not open it). `<out>`: a
folder outside the repo. Reads configs too. Writes only in `<out>`: always outside the repo.

## Hand back
Before and after figures with the case, the save and the command.
