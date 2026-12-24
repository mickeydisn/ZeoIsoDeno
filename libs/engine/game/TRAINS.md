# Trains (design)

**Electric locomotive** (age 9, steel and wire, no coal): on electric rail it runs 1.5 times quicker as long as one
station has current (an electric pole nearby); else it creeps and says why.


Modules: `railNet.ts` (network, routes), `trains.ts` (movement, signals), `trainCargo.ts` (stations),
`trainActions.ts` (player actions, save), `trainTypes.ts`.

- **Network**: not saved. Read from the `rail` / `erail` tiles of `state.paths`, 4 neighbours. Two neighbours: straight
  or curve; three or four: a junction (switch or crossing). No train stops on a junction.
- **Train**: the rail tiles from its tail to the end of its way (`tiles`), the head position along them (`at`),
  the tile up to which track is reserved (`clear`), speed (inertia: it pulls 1 and brakes 2 tiles/s²), wagons, cargo,
  coal, schedule. It never turns back on a tile; at the end of a line the tail becomes the head.
- **Station**: a name on a rail tile. It serves the buildings within 4 tiles. A schedule is a list of stations, each
  left when the train is `full`, `empty`, or after some seconds.
- **Signals** are automatic: a train leaves only when its whole way to where it goes is free, so it never stops
  on the way, on a switch or face to face. A blocked train that stands on the way of another goes and waits in a
  free place (`trainAside.ts`), one train at a time. When it stays stuck (45 s), the window says "Ajoute une voie
  d'évitement" near a station. By hand, only the tiles just ahead are reserved. A second train is refused on a
  track with two ends and no switch or loop, and a line refuses trains longer in all than half its tiles.
- **Length**: `CAR` = 2 tiles a slot: engine, tender (coal, never cargo), wagons. A train of an older save takes
  its new slot behind it, else ahead; with no room at all its last wagon is refunded.
- **Read from the drawings**: `trainView.ts` takes `locomotiveCar`, `wagonCar`, `tender` (when there) and `PIVOT`
  from `trainModels.ts`.
- **Determinism**: no random number and no clock; trains move in the order of their number.
- **Save**: `state.rail = { stations, trains }`, checked on load. An older save has none; its "train" links between
  towns are untouched.
- **Fuel**: one coal for 60 tiles, taken from the reserves at each stop; without coal a train crawls. Electric rail
  needs none. Water is not an item: the tank is taken as filled at stations.
- **Removal** gives back what the train or station cost, with its coal and cargo.
- **Page**: the window `libs/web/gameUi/build/trainsWindow.ts` (mouse only); `libs/web/gameUi/play/trainDriver.ts` (V, walking
  keys, whistle); `trainStation.ts` and `trainModels.ts` (station, locomotive, wagons on two bogies).
