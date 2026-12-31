# Display speed

Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/<command>`. Python files: `python3 agent-tools/display-speed/<file>`.
Method and lessons: [../skills/measure-speed.md](../skills/measure-speed.md). `<out>`: the folder `walk.ts` writes in; `<case>`: `look:effects:fps:zoom`.

| Path | Purpose | Command | State |
|---|---|---|---|
| `lag.ts` | late pictures of a save on its own land, and what ran in each (one run about 100 s) | `lag.ts <out> <save.json> <light\|extra\|empty> <walk\|still> [tag]` | not tried |
| `walk.ts` | walks a save in the game, logs views and pictures (own server) | `walk.ts <out> <case>...` | not tried |
| `stutter.py` | late pictures, back-and-forths, jolts of a walk | `stutter.py <out> <case>...` | works |
| `flicker.py` | flicker between captures of `FLICK=1` | `flicker.py <out> <case>...` | works |
| `dungeonWalk.ts` | the same walk in the dungeon demo (server running) | `dungeonWalk.ts <out> [url]` | not tried |
| `scroll.ts` | is the scrolling even: px of each step, land and player, walking and running (about 40 s a look) | `scroll.ts <save.json> [--look=extra,fine] [--zoom=1] [--go=run-side] [--keep=<file>] [--worker=<file>] [--mood={snow:1}]` | works |
| `lateCalls.ts` | draw loops with late calls, no browser | `lateCalls.ts [old drawLoop.ts]` | works |
| `ticks.ts` | ms a rules tick on a save, hash of the result | `ticks.ts <save> [ticks]` | works |
| `profile.py` | sums a `.cpuprofile` by function (rules stacks only) | `profile.py <folder> <ticks>` | not tried |
| `shaderText.ts` | hash of every shader text, to prove a refactor | `shaderText.ts` | works |
| `nightTables.ts` | night colour tables are whole and right | `nightTables.ts` | works |
