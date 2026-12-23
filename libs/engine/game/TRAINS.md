# Trains (design)

Modules: `railNet.ts` (network, routes), `trains.ts` (movement, signals), `trainCargo.ts` (stations),
`trainActions.ts` (player actions, save), `trainTypes.ts`.

- **Network**: not saved. Read from the `rail` / `erail` tiles of `state.paths`, 4 neighbours. Two neighbours: straight
  or curve; three or four: a junction (switch or crossing). No train stops on a junction.
- **Train**: the rail tiles from its tail to the end of its way (`tiles`), the head position along them (`at`),
  the tile up to which track is reserved (`clear`), speed (inertia: it pulls 1 and brakes 2 tiles/s²), wagons, cargo,
  coal, schedule. It never turns back on a tile; at the end of a line the tail becomes the head.
- **Station**: a name on a rail tile. It serves the buildings within 4 tiles. A schedule is a list of stations, each
  left when the train is `full`, `empty`, or after some seconds.
- **Sections and signals** are automatic: a train reserves single tiles just ahead (braking distance), and a junction
  only together with enough free track beyond it for the whole train. Collisions are impossible (claimed tiles never
  overlap). A single line that another train will take the other way is reserved in one block, as far as
  the next place to pass (a loop), so two face to face wait there. A second train is refused on a track
  with two ends and no switch or loop. A line refuses trains longer in all than half its tiles. A waiting
  train is shown in the world and on the map. There are no hand-placed signals.
- **Determinism**: no random number and no clock; trains move in the order of their number.
- **Save**: `state.rail = { stations, trains }`, checked on load. An older save has none; its "train" links between
  towns are untouched.
- **Fuel**: one coal for 60 tiles, taken from the reserves at each stop; without coal a train crawls. Electric rail
  needs none. Water is not an item: the tank is taken as filled at stations.
- **Removal** gives back what the train or station cost, with its coal and cargo.
- **Page**: the window `libs/web/gameUi/build/trainsWindow.ts` (mouse only); `trainDriver.ts` (V, walking
  keys, whistle); `trainStation.ts` and `trainModels.ts` (station, locomotive, wagons on two bogies).
