# Game rules: pure functions, (state, action, rules) -> new state and events
Start: `state.ts` (newGame, reduce), `rules.ts` (rules file), `types.ts`; format in `RULES.md`, city in `CITY.md`.
Village: `people/` `carriers/` `goods/` `work/` `machines/` `day/` `research/` `goals/`
Building: `sites/` (place, build, upgrade), `growing/` (buildings tile by tile), `quarters/`
Ground: `land/` (grade, fog, planets), `roads/`, `water/`, `mono/` (trains)
Towns: `towns/`, `trade/`, `cityMayor/` (the character in the game), `streets/` (its street plan)
Player alone: `mayor/` (brain.ts first). Checks: `rules/`, `rulesAnalysis/`, `types/`.
Saves: `saves/`; reducer parts: `state/`. Tests: `tests/`.
