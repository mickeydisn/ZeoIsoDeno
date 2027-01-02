# Trains (monorail)

A wooden-tram monorail built into the town, opens at age 4; the old trains are deleted. Design and rules:
`libs/engine/game/mono/MONORAIL.md`. Panel mockup: `agent-tools/archive/trains/`.

## Owner's decisions
Stations in storage, mine, harvest, farm and workshop quarters; gallery over streets in town, on the ground
outside; signals, not line over line; two-way station (in, out, crossover); depot outside quarters, 2x3, trains
built and set only there; one "Trains" window; terrain may be dug or filled; age 6 wagon and locomotive items
untouched; 4 stop slots, 60 per slot (12-30). "80 % smaller" was read as 80 % of the size: unsure, ask.

## State and pitfalls (2026-12-30)
- Not tried in play by the owner; prices not balanced; gate drawing under slopes; rails and pylons not rescaled.
- Miners carried all their output away, so stops had nothing to load (`mono/waits.ts`); on one shared loop
  "leave when full" blocks the followers.
- The train track conducts the electric current: quarters with a station or a stop on it share a network (`libs/engine/game/current/CURRENT.md`).
