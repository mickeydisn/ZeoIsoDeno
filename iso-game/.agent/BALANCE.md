# Balance: the whole game, played by the robot

The robot (`apps/game-rules/tools/`, `deno task game:play`) plays on the real map (bois-vallee) with the
player's actions only. It walks and runs like the page's player (4.2 and 7.1 tiles/s), without a pause: a
person needs more time. Wanted: age 1 in 10-15 minutes, each later age in 20-40, the launch in 4 to 6 hours.

## The run, normal difficulty

| Age | Minutes | People at the end | Buildings | What waited most |
|---|---|---|---|---|
| 1 | 13.4 | 6 | 62.4 | 78 | 176 | the last gears: 26 minutes, the robot's fault (see below) |
| 7 | 49.8 | 99 | 205 | glass (telegraph) |
| 8 | 70.1 | 114 | 252 | sand and stone (crystals), bricks |
| 9 | left after 26 | 123 | 261 | 10 researches of 13 to do; 773 coal in the reserves |

**Launched: no, not tried to the end.** The long run was stopped on purpose in age 9 (boats and transport come first).
Ages 1 to 8 take 6 h 08. The rocket is meant to stay far away: do not shorten the ages below these numbers.
To go on: `deno task game:play normal 9 now keep` (from `tests/checkpoints/resume.json.gz`), always in `lourd.sh`, by parts of 9 minutes.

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

## Coal, and every ore

Measured before the change, at minute 590: the coal seams near the camp held 15,700 pieces, the village had burnt 14,700
and nothing was left; the next big seam is 130 to 150 tiles away. New mines stood on a dead seam, so they gave nothing.
A careful player would have been stuck too. Now (`extractor.restPerMin`, libs/engine/game/RULES.md):

- a worked-out seam still gives 10 pieces a minute a mine, a quarter of a full crew, for ever (coal, iron, copper, clay, stone);
- the player is told 5 minutes before (`seam_low`) and after (`seam_slow`: go to a farther seam, it gives much more);
- far seams were already richer (about 300 to 400 pieces a tile near the camp, 800 at 150 tiles): not changed;
- less coal burnt: steel 1 -> 2 a batch, bricks 2 -> 3 a batch, power plant 12 -> 8 coal a minute.

At the same point of age 9 the village has burnt 5,600 coal instead of 14,700 at minute 590, and has some in reserve.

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

Ages 6, 8 and 9, lighter (the content is the same):

| What | Before | After |
|---|---|---|
| blueprints: grande_forge, rail_mine, fonderie, maisons_brique, machines_outils | 40, 30, 25, 20, 20 | 25, 20, 15, 12, 15 |
| great forge: brick, steel, gear, rail, machine_part | 100, 60, 60, 60, 40 | 80, 40, 40, 40, 24 |
| tapes: antenne, rail_electrique, batteries | 40, 30, 25 | 25, 20, 20 |
| antenna: steel, wire, battery, bulb, radio, crystal | 120, 120, 100, 120, 100, 100 | 80, 80, 50, 60, 50, 50 |
| power plant, brick | 80 | 50 |
| chips: pas_de_tir, coque, moteurs, rations | 40, 30, 30, 30 | 25, 18, 18, 15 |
| chips: robots, avion, immeubles, tapis, solaire | 25, 25, 20, 15, 15 | 15, 15, 12, 10, 10 |
| launch pad: cutstone, steel, alloy, wire, circuit, plastic | 100, 80, 60, 80, 50, 60 | 60, 50, 45, 50, 32, 40 |
| launch: hull, rocket_fuel, ration, chip | 40, 60, 40, 20 | 25, 40, 24, 10 |

Only the robot's clumsiness (the robot was fixed): steam machines built out of reach of the engine (age 6);
77 gears forgotten in two reserves a little far from the middle (age 6: fixed since, not played again); poles piled up in one place (age 8); full outposts left waiting while it picked stones by hand (age 7); reserves without a street; its walking pace.

## Still weak

- The colony with a cargo sent by a robot that made it all itself: never played. With its cargo given it is played by the rules and by mouse (24 December, below). The colony alone works from a
  village given its cargo (not a proof): the quarry 0.4 minute after the landing, the second flag after 7.7 minutes.
- The slow yield is proved by its own test (`libs/engine/game/tests/filons_test.ts`), not seen in a long run: with less coal
  burnt, no seam was worked out by minute 390.
- Ages 6 and 8 are still over the 35 to 45 minutes wanted; half of age 6 is the robot's wait above.
- 40 to 70 % of the people have no job from age 2 on.
- Easy was never played. Hard and expert stop at the end of age 3, before these changes.

## 24 December: one game from age 1 to the launch

One single game of the real robot (`agent-tools/maire-equilibre/age_run.ts`, pieces of a minute, each age starts from the game kept at the
end of the one before): ages 2 to 9 at 12, 60, 124, 168, 223, 277, 336 and 384 minutes, **launch at 462 minutes** (7 h 42).
It is the first launch ever reached, and longer than the 4 to 6 hours wanted. Nothing to do for more than 2 minutes: once (age 1,
2.3 min). Nothing new to place or find for more than 4 minutes: age 7 (cut stone for the row houses), age 8 (7.7), age 9 (9.3, alloy).
From age 6 on, about 65 to 70 % of the people have no work.

## 24 December, Iso game 2 only: a town that works, a shorter game

Rules of `lively.ts` and `pace.ts`, set by `isoRules.ts`; the 3D keeps the table above. Same robot, same kept games, one run of each age
(another run of the same age differs by a few minutes). Minutes, and share of the people with nothing to do:

| Age | Before | After | Idle before | Idle after |
|---|---|---|---|---|
| 1 | 12 | 12 | - | - |
| 2 | 48 | 47 | - | 4 % |
| 3 | 64 | 48 | - | 4 % |
| 4 | 44 | 29 | - | 3 % |
| 5 | 55 | 34 | 22 % | 3 % |
| 6 | 54 | 40 | 64 % | 17 % |
| 7 | 59 | 29 | 62 % | 23 % |
| 8 | 60 | 35 | 53 % | 32 % |
| 9 | 65 | 54 | 52 % | 21 % |

Together 5 h 28 instead of 7 h 41 (sum of the ages played apart, not one single game). "Before" of ages 1 to 4 is the single game above.
Ages 2 to 6 were measured with workshops at 0.7 of their time, ages 7 to 9 at 0.5, the value kept. Most of the idle people of the robot came from
the robot: it switches off what it does not need (59 buildings of 73 at age 7).
Still over 4 minutes without anything new: age 8 (steel of the power plant 7.4, last stage of the antenna 6.8) and age 9 (steel of the launch pad 7.3, against 6.4 at worst before; one of 5.8).
The colony on the moon, cargo given: quarry after 0.4 minute, second flag after 5.4; nothing is left to do there afterwards.
The early run stuck 40 minutes in age 5 was not found again: seven other starts all went through age 5 in 25 to 55 minutes. (See the next part: a very probable cause.)

## 24 December, Iso game 2: one unbroken game with its final rules

`agent-tools/maire-equilibre/whole_game.ts iso`: one single game of the rules robot from the wreck to the launch, on the base land, never put
back to a kept game (it runs in pieces, each going on from the save of the one before). "First" was played before the hands help
a workshop (`handHelp.ts`), "final" with them and with the robot repaired. Two games differ by chance too (other choices, other moment).

| Age | First: minutes | Final: minutes | Final: people | Final: idle | Final: over 4 min without anything new |
|---|---|---|---|---|---|
| 1 | 12.1 | 12.0 | 6 | 1 % | - |
| 2 | 50.3 | 56.5 | 18 | 7 % | - |
| 3 | 47.3 | 48.0 | 32 | 2 % | - |
| 4 | 29.3 | 19.2 | 36 | 2 % | - |
| 5 | 26.8 | 28.4 | 47 | 3 % | - |
| 6 | 30.5 | 29.0 | 46 | 4 % | - |
| 7 | 25.8 | 36.9 | 70 | 5 % | - |
| 8 | 31.6 | 39.1 | 115 | 34 % | 7.1 (antenna, last stage) |
| 9 | 59.2 | 54.6 | 115 | 35 % | 7.7 (steam machine), 5.6 and 5.6 (steel, launch pad) |
| Launch | 5 h 10 | **5 h 23** | | | first: 7.2, 11.8, 8.0, 6.7 |

The player always had something to do: never more than 1.5 minutes without an action. The waits "without anything new" are still there for the
robot, that lends its hands little. How much a player shortens them by hand was not measured: these waits come from the steel and its raw
materials as much as from the speed of a workshop. By mouse, on a stone cutter filled for the trial: 5 pieces in 14 s beside it, 12 with the button held.
The replay of its 48 302 actions from a new game gives the same game: nothing was given.

Other starts, ages 1 to 5, minutes of game: M-Z5D9CEJ4 164, V-MVGN6MPTH 175, I-DYYQNQPKF 144, M-P7QH69GR3 128, B-65JSARQXA 137,
V-7KQ2M4XA 403 (a land of 8 letters without any wild wheat or flax: found while looking).
**The 40 stuck minutes**: the old run was not kept, so this is the very probable cause, seen on B-65JSARQXA (age 3). The reserves were full, the bag too, and the robot went on "sowing" without putting
anything down. Its own fault, not the game's: from the same save it goes on once repaired. A second fault of the robot: it stood at
the corner of the large buildings and asked again and again "too far"; the last part of the capsule waited 8 minutes that way.
**Wheat and flax**: half of 16 lands drawn with 8 letters had no wild wheat, half no flax. Lands of 9 letters (new games of Iso 2) all have both
less than 80 tiles away (16 of 16).

Colonies, by mouse, only time given (`essai/colony.ts`): Lune rousse from the landing to its beacon, eight people, then home again;
Océane from the landing to all its goals (the first time it is played; its rocket used to land in the sea).
By the rules robot after the final game: 16 minutes to fill the hold, then quarry at 0.4 minute, twenty lenses at 3.7, beacon at 5.4;
Océane the same: 0.4, 3.8 and 5.4. The goals after a beacon were not played by the robot.
