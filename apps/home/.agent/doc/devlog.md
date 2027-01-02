# ZeoIso devlog

Short entries, one per milestone, taken from the git history. Newest first.

## 2026-12-22: nine ages, life systems, screens
The 3D game now goes on past the first ages: 3D models up to age 9 (the signal, the launch pad in five stages
and the rocket), difficulty, weather, night, needs, builders and plans, and screens for research, machines and
the launch with its end screen. Saves rotate every 2 minutes in three slots and can be exported and imported.
A player build (`deno task build:player`) packs the game without the editors.

## 2026-12-21: the first game plays
The camp game in 3D: walk, pick up, craft, build, link buildings with paths, and watch citizens work. Age 1 was
rewritten, age 2 added workshops, porters, planks and mines. The player became a hand-drawn astronaut, the huts
and tools got their own models, and a replay test now guards the first game against surprises.

## 2026-12-20: the big plan
The whole backlog was written down as a dashboard (the "big plan" page), split by area with dependencies.

## 2026-12-18 to 2026-12-19: a 3D world and its buildings
A 3D world with rigged characters and a city, voxel vegetation, and rule-based building recipes that compile to
configs.

## 2026-12-10 to 2026-12-17: engine apart from the game
The map and generator code moved into `libs/engine`, without DOM or Deno. Server code left the engine, and apps
stopped importing each other.

## 2026-07 to 2026-08: editors grow
Refactoring of state and stage, a rebuilt building menu with a config editor, a pixel studio, entity moves.

## 2026-03-28: map tools
Tool registry and menu for the 2D map: terrain, colour, eyedropper and asset pickers, then building tools.

## 2026-02-06: the project starts
First commits of the isometric tile game and its editors (Deno, TypeScript).
