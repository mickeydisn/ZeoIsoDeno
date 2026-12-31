# Mayor and town council

How to change it: `../skills/update-mayor.md`. How it works: `documents/maire-structure.md`. What was tried:
`documents/maire-memoire.md`. The look of the towns judged by a council: `../skills/town-council.md`.
Rules of the automatic city: `documents/regles-ville-automatique.md`.
One mayor: `libs/engine/game/mayor/`, in the game and in simulations. `cityMayor/` holds the orders the player gives him
and the places he looks for; `streets/` draws the streets.

## What the owner wants of the mayor
- Every game reaches age 7 without help; no more optimising of time; margin of inhabitants always 10 (12-31).
- General intelligence, never a special case per blockage: a new idea is a wish or a lever, not an
  exception. Why: each stuck city used to get one more patch in one big function.
- Choices from in-game statistics weighed together (no AI in game, no fixed order). A lack it cannot answer
  is written in the report as "I do not know what to do".
- The mayor's changes decide only: no engine change (carriers, rules, stocks). From a council, a game change
  may be made if named and measured. Age 7 untouched.
- Cities dense, pretty to walk, readable zoomed out. Scattered or unreadable is a real fault.

## Placement and ground (latest, 12-29)
- Quarters packed tight; being blocked between medium and full size is fine, never before medium.
- Straight walls only between touching quarters or along their street, 3 levels at most (2 if ugly, unsure);
  gentle slopes on the nature side.
- Streets come from the town street algorithm and follow the land; no drawn squares or circles. Roads to
  fields and mines look like streets; shortcuts and bridges allowed.
- No field blocks: nursery workers walk and plant in free tiles over a large zone.
- Try a quarter in the middle of a square of main paths, 3 paths joined to its first shape.

## Lessons
- Compute the cause on the save before coding; one general rule; proof on the stopped town; then 12 new lands.
- The mayor must measure as the game does: a pole's reach taken from another point left laboratories dark for an hour.
- The time of one same setting varies by up to 90 minutes: one game per land proves nothing about speed.
- Changing the order of actions alone is not enough (quests first lost researches; reverted).

## State (2026-12-31)
- Round 14: 10 games out of 12 at age 7. Round 15: 11 out of 12, at 473 to 561 minutes, on new lands. The last one was
  blocked on the current of the radio laboratory; the flag solved it from its block.
- Open: people leave blocked towns (not studied); trains leave almost empty.
