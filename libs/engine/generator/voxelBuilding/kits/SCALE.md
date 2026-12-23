# One scale for the whole world

P = the height of an inhabitant = 0.6 tile (player `size` in iso-game/3d/player.ts; the crowd figure is 0.98 x 0.6).
The numbers live in `scaleTable.ts` (`IN_P` in P, `SIZE` in tiles). Never shrink a door: if a Paris block gets too
high to see the street, give it fewer storeys (3 and a mansard).

| Thing | P | tiles |
|---|---|---|
| door | 1.15 | 0.69 |
| storey / ground floor with shop | 1.35 / 1.6 | 0.81 / 0.96 |
| hut / cabin | 1.9 / 2.2 | 1.14 / 1.32 |
| street lamp / bench / table | 2.3 / 0.45 / 0.5 | 1.38 / 0.27 / 0.30 |
| horse head / carriage | 1.05 / 1.5 | 0.63 / 0.90 |
| street tree / forest tree | 3 to 4 / 4 to 6 | 1.8 to 2.4 / 2.4 to 3.6 |
| rail gauge / platform | 0.8 / 0.35 | 0.48 / 0.21 |
| wagon top / length | 1.7 / 4 | 1.02 / 2.4 |
| engine chimney top / length | 2.3 / 5.5 | 1.38 / 3.3 |
| capsule | 2 | 1.2 |
| works | a door and a ladder at true size on each | |
| boats | a man stands on deck | |

## Today, and who repairs it (measured 23/12, see apps/game-3d/tests/scale_test.ts)

| Drawing | Today | Wanted | Who |
|---|---|---|---|
| Paris blocks (kits/paris.ts) | storey 0.42 to 0.47 (0.7 to 0.8 P), ground floor 0.62 to 0.67 | 1.35 P, ground 1.6 P, fewer storeys | gp-ville |
| hut | 2.8 P with its poles | 1.9 P | gp-ville |
| cabin | 4.9 P in all | about 2.2 P | gp-ville |
| people, horses, carriages | crowd and player agree (0.6 tile) | keep; check horses and carriages | gp-gens |
| sawyer 3.2 P, forge 6.3 P, steam engine 5.8 P, power plant 6.4 P | works may be tall | add a true-size door and ladder | gp-modeles2 |
| engine | 3.5 P long, 2.1 P high | 5.5 P long, 2.3 P | gp-modeles2 |
| wagon | 3.4 P long, 1.1 P high | 4 P, 1.7 P | gp-modeles2 |

Open point: a car takes `CAR` = 2 tiles in the rules (libs/engine/game/trains.ts), so a wagon of 2.4 tiles or an
engine of 3.3 does not fit: either `CAR` grows (gp-trains) or cars stay under 2 tiles (3.3 P).
