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
  overlap). A line refuses trains longer in all than half its tiles, so a loop cannot fill up and lock. Routing
  avoids going against another train's way. A head-on meeting on a single line with two trains can still block:
  the train says `blocked` and looks for another way. There are no hand-placed signals.
- **Determinism**: no random number and no clock; trains move in the order of their number.
- **Save**: `state.rail = { stations, trains }`, checked on load. An older save has none; its "train" links between
  towns are untouched.
- **Fuel**: one coal for 60 tiles, taken from the reserves at each stop; without coal a train crawls. Electric rail
  needs none. Water is not an item: the tank is taken as filled at stations.
