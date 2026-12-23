# The living city

Loop: mines and works -> goods -> a bigger place -> knowledge, orders, faster works -> and again.
Code: `cityRules.ts` (the table), `cityNeeds.ts`, `city.ts`, `cityOrders.ts`; window `libs/web/gameUi/build/cityWindow.ts`.

## Kinds of inhabitants (by their home)
| Kind | Home | Lacks nothing when |
|---|---|---|
| villager | hut, cabin | food, warmth, a home near the work (`needs.ts`) |
| craftsman | timbered house, brick house | bread and cloth in reserve, a fountain (or kiosk, cafe) |
| townsman | Paris block, tower | 3 foods in reserve, a street lamp, a school, a garden or fountain, a paved street |

A lack punishes nobody: the bonus of the kind sleeps.
A content craftsman or townsman at a building of age 6 or more: it works 20 % faster.

## Ranks (never lost; goods are looked at, never taken)
| Rank | To reach it | Gives | Arrivals sooner | Workshops | Lessons/min |
|---|---|---|---|---|---|
| Camp | - | - | - | - | - |
| Hameau | 4 people, a fire, 20 wood | people come sooner | 20 % | - | - |
| Village | 8 people, a school, 20 planks | faster workshops | 20 % | +5 % | - |
| Bourg | 16 people, 5 craftsmen, 10 bread | orders, free lessons | 25 % | +5 % | 0.5 |
| Ville | 32 people, 16 townsmen, 10 glass | more of both | 30 % | +10 % | 1 |
| Capitale | 80 people, 48 townsmen, a station | much more | 30 % | +15 % | 2 |

A free lesson goes into the research that runs, without a vial (at most 10 kept).
Each content townsman adds 1/16 lesson a minute.

## Orders of the city
From Bourg, one at a time, 3 minutes after the last answer. `Donner` takes the goods from the bag and gives
the reward and lessons; `Non` costs nothing. List: `CITY_ORDERS` in `cityRules.ts`.

## Seen by the robot
`deno run -A --no-lock apps/game-rules/tools/city.ts` plays 30 minutes from the start of each age 1 to 6.

## Not done yet
Quarters (market, park, smoke, coloured ground), second towns as true places, monuments, rocket asking for a capital.
