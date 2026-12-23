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

## Things people push, carry or sit on

| Thing | wanted (P) | before | now |
|---|---|---|---|
| wheelbarrow, handles to wheel / wheel | 1.3 / 0.35 | 1.85 (2.4 at the porters' relay) / 0.5 | 1.3 / 0.35 (`barrow` in hameauOutils) |
| animal cart, horse's head / tray / wheel | 0.9 to 1.05 / 1.0 / 0.75 | 0.8 / 0.4 / 0.5 | 0.9 / 0.8 / 0.7 |
| basket on the ground, across | 0.4 | 0.6 to 0.9 | about 0.45 |
| porter's pannier, height | 0.6 | 0.9 | 0.7 |
| coach, roof | 1.5 | 1.15 | 1.35 |
| gatherer's great axe | 0.7 | 1.6 | 1.0 |
| log seat / bench | 0.3 to 0.45 | 0.3 to 0.4 | unchanged |

Not done: the hand cart of the porters' relay (piece `relay`, kits/age1Rest.ts, the one the game places) keeps its old size; the relay changed
above (kits/hameau.ts) is not the placed one. No mine wagonnet or sledge is drawn yet. Loads and tools in people's hands belong to the people's drawings.

## Buildings

| Drawing | before | now |
|---|---|---|
| hut (scale_test) | 2.8 P | 1.8 P, yard things round it |
| cabin (scale_test, chimney included) | 4.9 P | 2.6 P |
| Paris blocks: ground floor / storey | 1.05 P / 0.7 P, 4 to 5 storeys | 1.6 P / 1.35 P, 2 or 3 storeys |
| sawyer 3.2 P, forge 4.8 P, steam engine 4.3 P, power plant 4.5 P | works may be tall | each needs a true-size door and ladder |
| engine 3.5 P long, wagon 3.4 P long | see the train's own round | |
