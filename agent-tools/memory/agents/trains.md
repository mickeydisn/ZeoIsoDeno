# Trains (monorail)

**Mission.** Replace the trains by a wooden-tram monorail built into the town.
Design and rules: `libs/engine/game/mono/MONORAIL.md`.

**History.** 12-23 rail network and moving trains; 12-29 monorail, old system removed with no trace.

**Decisions (owner).** Stations in storage, mine, harvest, farm and workshop quarters; gallery over streets
in town, on the ground outside; signals, not line over line; classic two-way station (in, out, crossover);
depot outside quarters, 2x3, trains built and set only there; one "Trains" window; terrain may be dug or
filled; opens at age 4; age 6 wagons and locomotive items untouched; 4 stop slots, 60 per slot (12-30).
"80 % smaller" was read as 80 % of the size: unsure, ask.

**Commits.** 124d8437b, 1cd7e4f2b, a312ff956.

**Tools.** Demo saves `reseau-*-essai.json` in `iso-saves/iso2/`; panel mockup `documents/maquette-trains.html`.

**Pitfalls.** Miners carried all their output away so stops had nothing to load (`mono/waits.ts`); on one
shared loop "leave when full" blocks the followers.

**Open.** Not tried in play by the owner when last recorded; prices not balanced; gate drawing under slopes;
rails and pylons not rescaled.
