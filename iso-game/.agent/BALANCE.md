# Balance: the whole game, played by the robot

The robot (`apps/game-rules/tools/`, `deno task game:play`) plays on the real map (bois-vallee) with the
player's actions only. It walks and runs like the page's player (4.2 and 7.1 tiles/s), without a pause: a
person needs more time. Wanted: age 1 in 10-15 minutes, each later age in 20-40, the launch in 4 to 6 hours.

## The run, normal difficulty

| Age | Minutes | People at the end | Buildings | What waited most |
|---|---|---|---|---|
| 1 | 13.4 | 6 | 16 | stone and fibre by hand |
| 2 | 49.9 | 33 | 74 | clay and planks (grinder, engraver, loom) |
| 3 | 53.3 | 60 | 119 | clay and planks (scriptorium, copper smelter) |
| 4 | 37.0 | 66 | 143 | bricks (glassworks), cut stone |
| 5 | 32.1 | 72 | 154 | beams (compass maker, cartographer) |
| 6 | 82.4 | 84 | 205 | steel for the steam engine; far coal and iron |
| 7 | 48.0 | 102 | 228 | glass (telegraph) |
| 8 | 114.3 | 117 | 288 | power: machines out of reach of a pole for 40 minutes; bricks |
| 9 | not finished: 157 played | 162 | 365 | coal |

**The launch is not reached yet.** Ages 1 to 8 take 7 h 10, more than the 4 to 6 hours wanted for the whole game.
After 157 minutes of age 9 seven researches are left and the village lacks coal (about 1,000 to 2,000 to deliver,
0 in the reserves): the vein near the camp is dug out (`plants_gone`), the new mines had given nothing when the
player came, and he digs 520 by hand in 7 minutes.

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
- A power plant burns 12 coal a minute and kept 10: it went out between two carriers. `fuelCap` 10 -> 36.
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
poles piled up in one place (age 8); full outposts left waiting while it picked stones by hand (age 7); reserves without a street; its walking pace.

## Still weak

- Age 9 and the launch: see above. The robot now leaves a vein that is dug out for the next one; not seen to be enough.
- The colony is played only from a village given its cargo (not a proof): ten minutes and more at home, the quarry
  (first goal) 0.4 minute after the landing, the second flag after 7.7 minutes. Its code is `robot/colony.ts`.
- Too long: ages 2 and 3 (50), 6 (82), 8 (114). Age 6 was played before the robot emptied its outposts first, and
  age 8 before it measured the poles from the middle of a building: both should be played again.
- 40 to 60 % of the people have no job from age 2 on.
- Easy was never played. Hard and expert stop at the end of age 3.
