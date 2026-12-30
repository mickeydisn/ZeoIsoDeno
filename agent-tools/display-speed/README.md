# Display speed

Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/<command>`. Python files: `python3 agent-tools/display-speed/<file>`.
Method and lessons: [../skills/measure-speed.md](../skills/measure-speed.md). `<out>`: the folder `walk.ts` writes in; `<case>`: `look:effects:fps:zoom`.

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `walk.ts` | walks a save in the game, logs views and pictures (own server) | `walk.ts <out> <case>...` | keep | not tried |
| `stutter.py` | late pictures, back-and-forths, jolts of a walk | `stutter.py <out> <case>...` | keep | works |
| `flicker.py` | flicker between captures of `FLICK=1` | `flicker.py <out> <case>...` | keep | works |
| `dungeonWalk.ts` | the same walk in the dungeon demo (server running) | `dungeonWalk.ts <out> [url]` | keep | not tried |
| `lateCalls.ts` | draw loops with late calls, no browser | `lateCalls.ts [old drawLoop.ts]` | keep | works |
| `ticks.ts` | ms a rules tick on a save, hash of the result | `ticks.ts <save> [ticks]` | keep | works |
| `profile.py` | sums a `.cpuprofile` by function (rules stacks only) | `profile.py <folder> <ticks>` | keep | not tried |
| `shaderText.ts` | hash of every shader text, to prove a refactor | `shaderText.ts` | keep | works |
| `nightTables.ts` | night colour tables are whole and right | `nightTables.ts` | keep | works |
