# display: speed, scrolling, light, effects

`D` = `deno run -A --no-lock --no-check --config deno.json agent-tools/display`, from the root. Method and lessons:
[measure-speed](../skills/measure-speed.md). `<save>`: a saved game, read only; `<out>`: a folder outside the repo;
`<port>`: a `shared/server.ts` already running; `<case>`: `look:effects:fps:zoom`.

## Speed
| Command | Does |
|---|---|
| `D/lag.ts <out> <save.json> <light\|extra\|empty> <walk\|still> [tag]` | late pictures of a save on its own land, and what ran in each (100 s) |
| `D/speedReport.ts <notes.md> [--lag=<folder>]` | **writes** the speed page `../notebook/speed/fluidite.html` |
| `D/scroll.ts <save.json> [--look=extra] [--zoom=1] [--go=run-side] [--keep=<file>] [--worker=<file>]` | is the scrolling even: px of each step, land and player (40 s a look) |
| `D/pixelShift.ts <save.json> [--look=] [--zoom=]` | do blocks shift by 1 px while walking (2 min); compares with `pixelShift.py` |
| `D/ticks.ts <save> [ticks]` | ms a tick of the rules, hash of the result; no browser |
| `D/lateCalls.ts [old drawLoop.ts]` | draw loops with late calls; no browser |
| `D/walk.ts <out> <case>...` | a walk with each view and picture logged; then `python3 agent-tools/display/stutter.py <out> <case>...` (late pictures, jolts) or `flicker.py` (`FLICK=1`) |
| `python3 agent-tools/display/profile.py <folder> <ticks>` | a `.cpuprofile` of the rules, summed by function |

## Pictures and proofs
| Command | Does |
|---|---|
| `D/kept.ts <port> <out> <save>...` | saves loaded by hand, compared with the file, pictured day, night, weather, near, far |
| `D/effects.ts <port> <out> shots\|stress\|same <save>...` | effects on and off, hour by hour; switched 20 times |
| `D/shaderText.ts`, `D/nightTables.ts` | a shader or night refactor changed nothing; no browser |
| `D/scene/measure.ts`, `D/scene/pictures.ts <out>`, `D/scene/effects.ts <out>` | the drawing alone, on a false town, without the game (1 min) |

In `scene/`: `server.ts` serves the trial page (`page.ts`, `worker.ts`), `browser.ts` opens it, `town.ts`, `village.ts` and
`testSheets.ts` make the false town.
