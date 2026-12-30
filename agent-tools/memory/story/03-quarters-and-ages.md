# Quarters and seven ages (12-25 to 12-28)

## 12-25: growing buildings
- One growing building per function and age (house, store, craft, then research): paid orders grow tiles with
  an effect; workers are places per trade. Why: the player specialises buildings and invests in a trade, not
  a common pool. Storage tiles have an age, later buildings can grow all earlier kinds.
- A research family replaces the school. Ages still change by building a monument.
- A group building can be placed before all its research; missing pieces just cannot be built.
- Homes grow pieces placed whole; content residents of the same age work faster at that age's trades.
- Growth effect in one shared module for game and Building Config.

## 12-26: cleanup of games, Savoir, heights
- Old 2D game, 3D game and other tools removed (b1c09b5e9).
- Seven ages instead of nine; research loop for ages 1 to 4 (5c4ffc3ba).
- Savoir panels and building windows approved; ground tool improvements; age 5 quarter.
- Spec for quarters on uneven ground and free path pieces (see `../agents/buildings-and-quarters.md`).
- An autonomous batch was handed over, ending in an HTML report.

## 12-27: variety and the demo
Age 5 and 6 buildings redrawn; homes built tile by tile (age 4 first) because villages all looked alike;
mobile demo of the quarters, pixel art definitions, published on GitHub Pages; quarter inventory page.

## 12-28: ages 5 to 7 finished
- Story simplified: no mystery, capsule parts removed, the player leaves alone, the town stays; each monument
  offers one permanent bonus choice; neighbours only named in quests. Why: parts were weak, choices make games
  differ.
- Ages 5, 6, 7 redrawn and wired, monuments staged, town hall, trade with neighbour villages (192cbc024).
  Study and rule pages: `documents/refonte-ages/` (`contrat.md`, `commerce.md`).
- Big-town speed work (1,500 inhabitants, x8 held).
- A mayor that grows the city alone: `documents/regles-ville-automatique.md`.
