# The game takes shape (12-21 to 12-24)

## 12-21: a first playable game (3D)
Camp game in three.js: walk, pick up, craft, build, link buildings with paths, citizens work. Game rules as a
pure reducer read from JSON, rules editor site, replay fingerprint test, age 2 with workshops, porters and
mines. Design page: `iso-game/.agent/GAME-DESIGN.md` (nine ages at that time).

## 12-22: nine ages
3D models and rules up to the launch, difficulty, weather, night, needs, research and machine screens, end
screen, autosaves. Game Feel: sounds, tools, a "to do" line. The robot player measures pace
(`iso-game/.agent/BALANCE.md`, old nine-age figures). The 3D code was isolated in its own folder.

## 12-23: the game goes 2D
- "Iso game 2" (`apps/game-iso2`): a 2D isometric game with its own world and storage, a full plan of its
  own, sprites drawn by code ("iso sheets"), animals, trains, boats, high rail lines, a viaduct.
- Why (inferred): the 2D view shares the editors' drawing and is lighter; the 3D code was then kept only for
  one editor view.
- Rules shared between both views moved to `libs/engine/game`.

## 12-24: tools around the game
Rules editor in forms; tech tree graph app (in the end read-only, linking to editors; horizontal ages);
rules analyzer for isolated items and reachability; saves in Git through Game World; ground tools; camera
turns of 90 degrees; alt key showing stocks and recipes.
