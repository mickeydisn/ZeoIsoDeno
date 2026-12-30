# How the game was built (2026, history only)

Source: git log (about 2,000 commits to 2026-12-30) and agent sessions from 12-12. Nothing here is a rule today.

| Period | Step | Why / what was dropped |
|---|---|---|
| Feb to Aug | isometric tile game, map in a web worker, first building editor | |
| 12-12 to 12-15 | old HTML tools rebuilt as Deno editor apps, shared library | one shared component and look, no copies |
| 12-16 | folders renamed; one config store and pipeline | per-tool config handling did not scale |
| 12-17 | one shared map for game and editors (`iso-game/.agent/builder/STORY_001.md`); city buildings off | editors did not run on the game's tiles |
| 12-18 to 12-20 | 3D world, building recipes, voxel plants, big plan page | |
| 12-21, 12-22 | first playable game in 3D, rules as a pure reducer, nine ages | |
| 12-23, 12-24 | the game goes 2D ("Iso game 2"): trains, boats, sprites; rules editor, rules analysis | lighter, shares the editors' drawing |
| 12-25 | growing buildings, places per trade, research families | a player specialises buildings, not a common pool |
| 12-26 | old games and 3D game removed; seven ages; research panels | |
| 12-27 | homes built tile by tile; mobile quarter demo | villages all looked alike |
| 12-28 | ages 5 to 7 redrawn, monument bonus choices, trade, automatic mayor | story simplified: no mystery, no capsule parts |
| 12-29 | monorail replaces trains; dungeon games replace the quarter demo; mayor rebuilt in floors; dungeons grow with the quarter engine | |
| 12-30 | pixel interface, smooth walking, night light; dead code removed; scripts gathered in `agent-tools/` | |

Also replaced: nine ages by seven; workers as a total per building (+25 % speed a unit) by places per trade;
mayor loop of 7 days and one change a run by 5 days and several changes with one common run; "high cuts are
fine" by walls only between quarters or along a street, 3 levels at most; rounded interface by the pixel kit.
