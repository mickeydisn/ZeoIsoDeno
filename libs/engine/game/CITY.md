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

## What a rank is felt by
The window says in one sentence what the rank is for (`gives`). A new rank brings a newcomer at once (if a bed is
free) and the first order, or the next one, 30 s later (from Bourg).

## Homes rise
One inhabitant a second moves into a free bed of a better home: hut, then timbered house, then block.
A home whose street, food and warmth are right also becomes the next one where it stands (`growth.ts`).

## Ranks (never lost; goods are looked at, never taken)
| Rank | To reach it | Gives | Arrivals sooner | Workshops | Lessons/min |
|---|---|---|---|---|---|
| Camp | - | - | - | - | - |
| Hameau | 4 people, a fire, 20 wood | people come sooner | 20 % | - | - |
| Village | 8 people, a school, 20 planks | faster workshops | 20 % | +5 % | - |
| Bourg | 16 people, 5 craftsmen, 20 bread baked | orders, free lessons | 25 % | +5 % | 0.5 |
| Ville | 32 people, 16 townsmen, 10 glass made | more of both | 30 % | +10 % | 1 |
| Capitale | 80 people, 48 townsmen, a station | much more | 30 % | +15 % | 2 |

Also from each rank: visitors bring 10 % more for each rank (visits.ts), from Ville the links between towns carry
25 % more, the Capitale asks an order every 2 minutes instead of 3. The window shows two short lists: "Il manque"
and "Tu gagnes" (`gains` in cityRules.ts).

Each rank has the first age that has all it asks (Hameau 1, Village 2, Bourg 3, Ville 6, Capitale 7): the window shows
them from the start and says "Attends l'âge N" when the next rank is not yet possible.

A free lesson goes into the research that runs, without a vial (at most 10 kept).
Each content townsman adds 1/16 lesson a minute.

## Quarters (`quarters.ts`, what stands within 6 tiles; the first that fits)
| Quarter | Around | Effect |
|---|---|---|
| Fumées (grey) | smelter, forge, lime kiln, steel, steam, refinery | nobody moves up into a home there |
| Marché (orange) | kiosk, cafe, poster column, caravanserai, station | one more bed in each home |
| Eau (blue) | a home built beside water, jetty, port, fisher, water wheel | newcomers 10 % sooner |
| Jardins (green) | garden, bench, fountain | 0.05 lesson a minute for each home lived in (1 at most) |
| Artisans (brick) | 3 workshops | these workshops 10 % faster |

The bubble of the mouse says the name and the effect in one line; the outline and its name (on the far side of
it) show while a home is in hand (`apps/game-3d/web/quarterSign.ts`). The extra bed of a market is counted
everywhere by `bedsOf` (walking.ts).

Balance (`apps/game-rules/tests/quarters_balance_test.ts`): none is needed by a rank or an order.

| Quarter | From age | Worth |
|---|---|---|
| Marché | 5 | +1 bed: +50 % for a hut, +20 % timbered house, +6 % Paris block |
| Eau | 1 | a newcomer 81 s instead of 90 (one home by the water is enough) |
| Jardins | 2 | 10 homes: 0.5 lesson a minute; 20 homes or more: 1, the same as the rank Ville |
| Artisans | 3 | 3 workshops or more: 10 % faster, half of the bonus of a content craftsman |

## Orders of the city
From Bourg, one at a time, 3 minutes after the last answer. `Donner` takes the goods from the bag and gives
the reward and lessons; `Non` costs nothing. List: `CITY_ORDERS` in `cityRules.ts`.

## Seen by the robot
`deno run -A --no-lock apps/game-rules/tools/city.ts` plays 30 minutes from the start of each age 1 to 6 (`MINUTES=65` for longer). It does what the next rank asks:
homes, bread chain, the goods (`robot/city.ts`). Measured (23/12): Bourg 43 min after the start of age 3; from the
start of age 6, Bourg 23 min and Ville 52 min. Small changes move these times by several minutes.

## Not done yet
Monuments, rocket asking for a capital.

## Envoyer du monde (`settlers.ts`; window part `libs/web/gameUi/build/sendPeople.ts`; drawn by `apps/game-3d/web/villageView.ts`)
The use of the people without work. In the window "Ville", one button for each neighbour village of the age:
5 jobless (not on a building site) leave with 5 meals (any food, bag and reserves). At least 3 jobless stay.
The village must be found on the map; it takes one group every 4 min.

| People sent | Village | Sends every 5 min |
|---|---|---|
| 5 | Hameau | its goods once (what a trade gives) |
| 10 | Village | twice |
| 20 | Bourg | 3 times |
| 40 | Ville (full) | 4 times |

The goods go to the reserves; what finds no room is lost. Settings: `villageGroup`, `villageKeep`, `villageSeconds`,
`villageRest` (age 2 file). On screen (`roadTrips.ts`, from the game time alone): the group and its cart walk out
of the camp and into the village, the village is built like a second town of the same rank, a cart comes to the camp
before each delivery. An older save opens unchanged. Measure: `apps/game-rules/tools/villages.ts <age> [alone]`.

## Shops of the paved street (`street.ts`)
A café (`cafetables`), a kiosk (`kiosk`) and a theatre column (`postercolumn`), 2 places each, take people
without work like a workshop. Open: someone at work there, a paved street beside it. At most 3 of a trade count.

| Shop | Gives |
|---|---|
| Café | every workshop 4 % faster |
| Kiosque | 0.25 free lesson a minute |
| Théâtre | 5 bread into the reserves every 3 min |

The viaduct (age 7) asks a feast (`fete`: 42): once its three stages are paid, each trade open gives one point
a minute; at 42 it opens. With the three trades: 14 min. With one: 42 min. With none it still ends (half a point a minute,
84 min): nobody is ever stuck. The window lists the three shops and what each still needs.

The groups go to the towns of the player too (`destination` in `settlers.ts`): they move in, the town asks
planks for their houses by itself. The road walked: `roadTrips.ts` (along the paths, then straight on).

## Second towns (`townLife.ts`; plan `townPlan.ts`, day `townDay.ts`; drawn by `apps/game-3d/web/townView.ts`)
Founded from the map with the goods of level 1; 6 inhabitants leave the camp (4 at least stay) with a cart (30 planks, 30 bread).
One newcomer each 15 s while there is bread; a new house (10 planks) when all are full.
| Rank | People |
|---|---|
| Hameau | 8 |
| Village | 16: its speciality starts (4 a minute more each rank): wood, mine, wheat, fishing, sand |
| Bourg | 32 |
| Ville | 64 |

It sends goods with the links of the map (porters, cart, boat, train) and takes planks and bread the same way.
The window "Ville" lists the places, what each lacks, and `Y aller` moves the view there.

### The place of a second town (nothing saved: a function of its land, homes and rank)
| Rank | Look |
|---|---|
| Camp, Hameau | huts around a fire and a well, trodden earth |
| Village | cabins on one earth street, a square with a well and two loaded carts, gardens |
| Bourg | timbered houses, stone square, belfry, bakery, carpenter |
| Ville | Paris blocks on a boulevard, square with a great fountain |

The yard of the speciality stands at the east end (fields, stacks, fence). No house on water or up a cliff.
A new house or a new rank rises under scaffolds. People leave home in the morning, work, gather at the fire in
the evening and sleep at night; small windows are lit at night. A cart of a land link comes, unloads and leaves.

A home placed near a path at the camp turns to it and slides against it (`townLaying.ts`), said once by a help card.

