# ZeoIso: the game design

One page for the whole game, from the wreck to the rocket. The numbers and the texts are in `iso-config/game-rules/`
(one file per age); the rules in `libs/engine/game/` (see its `RULES.md`). This file says **why** and **what**.

## The game in five lines

- An astronaut falls from the sky next to a camp. Nobody is an enemy; nothing is won by war.
- The player gathers, crafts and builds by hand, then links buildings with paths: the citizens do the work.
- Each age brings a tool, an energy, a transport, a part of the map and a monument that opens the next one.
- The parts of the capsule are lost in the world: one is found and repaired in most ages.
- At the end the rocket leaves, the game shows the story of the town in numbers, and the player may go on.

Loop of 5 minutes: an objective asks for a thing → its chain stands still somewhere → the building says why → build,
link or research → the flow starts → a new thing opens. First machine that works alone: under 15 minutes.

## The nine ages

| Age | New things | Energy | Transport | Vial of research | Monument | Capsule part |
|---|---|---|---|---|---|---|
| 1 camp | stone, rope, axe | hands | by hand, trodden trail | tablet | totem | beacon |
| 2 hamlet | plank, brick, iron | hands | carriers, basket, wheelbarrow | clay vial | great hall | porthole |
| 3 town | copper, beam, bread | water wheel | cart, cobbled road | scroll | belfry | tank |
| 4 stone city | glass, steel, books | windmill | wide carts | book | observatory | nozzle |
| 5 caravans | compass, crates, preserves | windmill | caravan and barge to the neighbours | chart | lighthouse | - |
| 6 machines | gears, pipes, boilers | steam (coal) | mine rail | blueprint | great forge | solar panel |
| 7 railway | rails, locomotive, cans | steam | train between towns | dispatch | viaduct | flight computer |
| 8 signal | wire, dynamo, crystal, radio | electricity | electric rail | tape | antenna | navigation core |
| 9 today | oil, plastic, circuits, alloys | power grid, solar | conveyor belt, robots, plane | data chip | launch pad | (all repaired) |

Each age: 5 to 8 items, 6 to 9 buildings, 6 to 8 researches, objectives on the three lines (minute, long, phase),
one optional order of the capsule, one danger that slows down and never destroys. 25 to 45 minutes per age.

## Systems (each is one module of `libs/engine/game/`, driven by the rules file)

| System | Rule in one line | Module |
|---|---|---|
| Power | a generator gives units while it has fuel; a building that needs power works at `supply / demand` (1 at most); buildings share a grid through paths (steam) or poles (electricity) | `power.ts` |
| Path kinds | every kind (dirt, planks, cobbles, rail, belt) has a cost, a speed and a load factor; a **belt** carries by itself from an output to an input, with no citizen | `paths` rules, `belts.ts` |
| Capsule parts | a part waits in a wreck far from the camp, found when its area is revealed, brought back damaged, repaired with the chain of its age | `parts.ts` |
| Ending | the launch pad built + every part repaired + fuel + rations → `launch` → countdown → `state.ended` with the figures of the game; the game may go on | `ending.ts` |
| Difficulty | easy, normal, hard, very hard: multipliers on costs, hunger, winter; chosen at the start, kept in the save; nothing hidden, no luck to win | `difficulty.ts` |
| Weather and light | dawn, day, dusk, night; rain, fog, snow from the seed and the season; at night a building works only when lit; winter stops the fields and eats more | `weather.ts`, `clock.ts` |
| Needs | eat, sleep, keep warm: a missing need slows the village; only from "hard" on do people leave | `needs.ts` |
| Traffic | a path tile has a capacity: above it the carriers slow down (a jam, shown on the map); a trail much walked turns into a dirt path | `traffic.ts` |
| Upgrade | a building becomes a better one in place: half of the old cost back, people kept | `upgrade.ts` |
| Mines | an empty mine says so, and may become a depot, a pond or a garden | `reconvert` in `upgrade.ts` |
| Fog | the map opens by age, by scouts (watchtower) and by radio; nothing is lost in the fog | `fog.ts` |
| Neighbours | villages on the map: they ask, they trade, some people move in; never a war | `neighbours.ts` |
| Towns and links | from age 5 a second town is founded elsewhere; it grows only when a link brings what it needs. A link has a kind (porters, horse cart, boat, train, plane) with a cost by distance and a flow per minute | `towns.ts` |
| Boats | a boat link sails on water only; the page shows one to three boats that wait at the quays (look by age and load), and none when a bridge cuts the way. The player takes a raft (age 1), canoe (2), fishing boat (3) or sailing ship (5) from any shore with the V key | `waterway.ts`, `sailing.ts` |
| Visits | every 4 minutes someone waits 3 minutes: a citizen's wish (a feast), a merchant, a traveller's gift. Always optional, nothing is lost | `visits.ts` |
| To do | one line always on screen: a picture, a verb, a count, the key; it works back from the next goal, a click shows the place; a stopped building says why and how to repair | `libs/web/gameUi/todo.ts` |
| Moments | first hut, 10/25/50/100 people, new age, a feast: a short banner with pictures | `libs/web/gameUi/moments.ts` |
| Assistant | proposes ready plans (from the prefabs unlocked and the shortage seen); the player says yes or no | `assistant.ts` |

Far towns are **computed** (flows per minute), the near one is simulated citizen by citizen.

## Tools, materials and paths (optional: the main chain never asks for them)

Tools by age, crafted at the slab: flint (age 1), iron (2), bronze (3), steel (4), powered (9, the drill at 8). Axe, pickaxe, knife, hammer, shovel: each tier faster, with more pieces a gesture or a longer reach. Charcoal saves coal, leather and bronze make tools, gravel and concrete make roads. Paths from trodden earth to asphalt, drawn over one another to upgrade.

## The 2D page and the 3D page

Since 26/12/2026 `apps/game-iso2` is the only game (the 3D game and the first 2D one are gone).

Decided 22/12/2026. `apps/game-3d` was the game. The rules live in `libs/engine/game` and the screen in
`libs/web/gameUi`, both without 3D. `apps/game-iso` is the **creative mode**: the same maps, buildings and cities, drawn
in 2D, to paint a world without costs; it opens and saves its own worlds. The 2D never loads the 3D.
First and third person are kept: the wheel goes from the character to the view from above.

## Rules of design

No enemy, no loss of a game, no trap, no reward by chance. Everything taken apart gives its cost back. What stands still
says why. An old thing stays useful. A text is one short line. An optional thing is said to be optional.

## Numbers to start from

| Subject | Value | From |
|---|---|---|
| Minutes per age | 15, 25, 35, 40, 40, 45, 45, 45, 50 (about 6 hours in all) | our choice; the count of things asked stops rising after age 6, their depth goes on (Satisfactory) |
| Ratios between machines | 1:1, 2:1 or 3:2 | Factorio, wire to circuits 3:2 |
| Power short | every machine slows by `supply / demand`; never a black-out | Factorio, 60 % of the power = 60 % of the speed |
| Boiler to engines | 1 to 2 | Factorio |
| Pieces per second | carrier 0.5, cart 2, belt 8 | our choice |
| Link between towns | a good, one direction, a load, a trip time, "keep N over there"; no path finding out of the screen | Anno, Timberborn |
| Difficulty | may change during the game; changes costs and needs, never the content | game accessibility guidelines |
| Music | 60 to 90 s of theme, then 45 to 120 s of ambience alone | our choice |

## After the rocket (`planets.ts`, `age10_ailleurs.json`)

- Once the rocket has left, the pad offers "Partir vers...": **Lune rousse** or **Océane**. One world is played; the others wait **frozen**, with their own clock, in the same save.
- The player keeps the bag, tools, researches, book, relics and done objectives. Buildings, people, reserves, orders and towns stay on their world.
- Cargo: 200 pieces chosen from the reserves. Going out burns 20 rocket fuel; going home is free (the rocket keeps its way back), so nobody is stranded.
- A cargo flight sends 100 pieces to a world already visited (10 rocket fuel), from the pad.
- First landing: an empty world with a pad and a reserve holding the cargo. Home builds work there when their pieces come.
- **Lune rousse**: red dry ground, no tree, no rain, cold nights (from the needs of the village). Iron and stone; a new ore, selenite. Quarry, lens oven; lens and light cell.
- **Océane**: islands and much water, no coal. Iron, trees; coral. Coral picking, lime kiln; lime and sea glass.
- Each planet: three objectives (extract, make 20, plant the flag). The **second flag** is its end; the game goes on.
- A new ore reuses the copper voxel with another tint: the map config tints it, the planet's harvest rule says what it gives.

