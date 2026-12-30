---
name: measure-speed
description: Use when the task is about smoothness, frame rate, stutter, flicker, rules tick time or shaders.
---
# Measure speed

## When to use / not
- Only on a speed task. Measure before rewriting anything.

## Commands (from the root; details in [../display-speed/README.md](../display-speed/README.md))
| Command (`deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/...`) | Does |
|---|---|
| `lag.ts <out> <save.json> <light\|extra\|empty> <walk\|still> [tag]` | **display speed**: late pictures of a save and what ran in them, headless browser, about 100 s |
| `ticks.ts <save> [ticks]` | ms a rules tick, hash of the final state (seconds) |
| `lateCalls.ts [old drawLoop.ts]` | page and worker loops with late calls, no browser |
| `walk.ts <out> pixel:off:60:1 ...` | walk in the real page (opens a browser, only when asked) |
| `python3 agent-tools/display-speed/stutter.py <out> <case>...` | late pictures and jolts of that walk |
| `shaderText.ts`, `nightTables.ts` | a shader or night refactor changed nothing |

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
