# Demo Dungeon

A demonstrator of the seven dungeons: choose the ground (flat, uneven, very uneven), the size, the dungeon and the
difficulty, see it appear, and fight in it against its monsters and its boss.

## Run

- On this computer: `deno task start`, then open http://localhost:8090/demo-dungeon/
- Alone, also for a phone of the same wifi: `deno task demo-dungeon` (port 8097)

Each creation throws another seed. « Démarrer », in the middle, puts the player before the south gate; « Reset »,
at the bottom, puts it back there and the beasts at home. It runs as fast as the player of Iso game 2 does.
Keys: arrows or ZQSD; or hold a finger (or the mouse) and pull. Space, J, a short touch or the round button: strike.
Wheel or two fingers: zoom. Another ground, size or difficulty is chosen in the menu, where « Configuration » sets how
fine the pictures are, by the definitions of the game (`iso-game/page/definition.ts`).

## Files

- `web/js/pack.ts`: a dungeon of `libs/engine` made into one mesh and the grid one walks on (in `packWorker.ts`, seconds).
- `web/js/walk.ts`: what stops a walker.
- `web/js/scene.ts`: the picture, by the graphics card (the dungeons are in no sheet of the game), the appearing, what is
  seen through before the player.
- `web/js/player.ts`: the player of the game, from the Voxel Rigger. `web/js/controls.ts`: keys and fingers.
- `web/js/beasts/`: the beasts. `catalog.ts` who lives where, their attack animations, emojis and colours; `field.ts` the
  distances to the player from every tile, spread once for all of them; `minds.ts` when and
  how each fights, `moves.ts` the library of what they do, `tools.ts` what both share; `arena.ts` where
  they are, shots, raised ground, blows; `hero.ts` the player in
  the fight, and the numbers of it (life, harm, difficulty, boosts); `figure.ts` and `effects.ts` what is drawn; `herd.ts` ties them to the scene.
- `web/img/`: the pictures of the home panel, written by `tools/pictures.ts`.

## The beasts

Each dungeon has its own fight, put together in `catalog.ts` (`FOLK`) from a library:
- a stance (`minds.ts`): `pack` turns round the player and strikes one at a time, `stalk` comes straight at it, `keep` stays
  away and shoots, `hover` flies out of reach;
- moves (`moves.ts`), each with an animation of the rigger. Any beast can have any of them; a boss makes them larger. Each
  marks the ground before it strikes;
- traits: `shield` (blows from before do next to nothing), `trail` (bad ground behind it), `life`, `ring`.

To change a fight, change its line in `FOLK`. To add a move, add it to `moves.ts`: the tests play it by a monster and a boss.
With half its life gone (`RAGE`) a boss roars and takes its second list of moves; after three or four moves it is out of
breath.

Each gives up when the player is too far by the way, goes home and mends there. A beast that is stunned or out of breath
loses half as much life again at each blow. It is won when the boss and all the others have fallen; the last three are
pointed at by an arrow at the feet of the player. How many beasts there are goes by the size:
8, 13 or 20 with the boss (`GROUPS` in `catalog.ts`).

## Decorations and boosts

`libs/engine/generator/voxelBuilding/dungeonDressing.ts` lays small pieces of its age over a dungeon, for this demo only
(`kits/dungeonsProps.ts`), and little courts with a boost in the middle: speed, damage, armour, life,
and two weapons. One court of each
in a small dungeon, two in a medium one, three in a large one, far from each other. A boost is taken from beside its
court's middle and is back after 14 to 20 seconds (`BACK`); a ring closes on the court just before.

The weapons (`WEAPONS` in `hero.ts`): the sword, always there, and nine others, two in each dungeon (`arms` in `FOLK`), held
15 seconds, one at a time: lance, staff, hammer (stuns, breaks shields), boomerang, knives, dagger (gives life back),
lightning (goes from one to the next), bombs, frost (slows).

The sizes (and the grounds: `reliefs`) are in `libs/engine/generator/building/grow/dungeons/_layout.json` (`sizes`).
