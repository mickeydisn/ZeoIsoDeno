# Balance: the whole game, played by the robot

The robot (`apps/game-rules/tools/`, `deno task game:play`) plays on the real map (bois-vallee) with the
player's actions only. It walks and runs like the page's player (4.2 and 7.1 tiles/s), without a pause: a
person needs more time. Wanted: age 1 in 10-15 minutes, each later age in 20-40, the launch in 4 to 6 hours.

## The run, normal difficulty

@@TABLE@@

Each age starts from the game saved at the end of the one before; the rules and the robot were still being
corrected between some of them, so this is not one single run from the first minute to the last.

Hard: age 1 in 14, age 2 in 60, age 3 in 66 minutes (69 people). Expert: 15, 69, 66. No collapse.

## What was changed

Blocks a person would have met too (the game was fixed):

- No wild wheat on the real map: no bread, no cans, no rations, no launch. Eight kinds of it in the meadows (`items.json`).
- A full by-product heap stopped its workshop. The surplus is now lost.
- A by-product heap smaller than a carrier's load was never emptied (paper, age 4).
- What a workshop had made was locked in it when it was switched off (age 5).
- The seeds of the cut trees filled the reserves: they stop at 20 for the village (`bonus.most`).
- After a flight, the player could pick nothing for hours: the hour of the last gesture came from the other world's clock.

Numbers changed, because ages 2 and 3 were too long:

| What | Before | After |
|---|---|---|
| engraver, bark | 1 | 2 |
| scriptorium, scroll | 1 | 2 |
| outils_fer | 30 + 30 | 20 + 20 |
| toits_goudron | 25 + 25 | 15 + 15 |
| halle | 40 + 40 | 25 + 25 |
| beffroi | 80 x 3 | 45 x 3 |
| outils_cuivre | 50 | 30 |
| roue_eau, charrette | 40 | 25 |
| ecritoire | 50 | 35 |
| cuivre | 40 | 30 |

Only the robot's clumsiness (the robot was fixed): steam machines built out of reach of the engine (age 6);
full outposts left waiting while it picked stones by hand (age 7); reserves without a street; its walking pace.

## Still weak

@@WEAK@@
