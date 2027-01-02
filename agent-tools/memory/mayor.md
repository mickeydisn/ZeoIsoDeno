# Mayor and town council

How to change it and the round to age 7: [update-mayor](../skills/update-mayor.md). How it works:
`documents/maire-structure.md`. What was tried: `documents/maire-memoire.md`. The look of the towns:
[town-council](../skills/town-council.md). Rules of the automatic city: `documents/regles-ville-automatique.md`.
Beside `libs/engine/game/mayor/`, `cityMayor/` holds the player's orders to him and the places he looks for;
`streets/` draws the streets.
In a player's game (01/01/2027): off, advice or automatic, in the left column under "À faire" and in the tab "Maire". He is a
character of his own on the map (gold line, lantern), with his own bag, and one can watch him
(« Suivre »): every panel fades, only what he is at and « Quitter » stay, zoom works, no other key or click does.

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

## Reference game (owner, 2027-01-02)
- `../mayor/games/runs/metiers-6cartes-2027-01-02`: the only one, 6 lands, all at age 7 with work by age (489 to 654 min, commit 7913edc64).
  Lands `vallee1`, `mer1`, `montagne1` (played before) and `iles1`, `vallee2`, `montagne2` (new). Compare new games with it.
- The older ones and their pages were removed at the owner's request; `../mayor/balance/` and the panel pictures read this one.
- Still slow there: islands 51 min without current for crates, `montagne2` 25 min with no order while 23 people are free (corrected after the round: `feed`, one workshop a decision), 40 idle in `vallee1`.

## Lessons
- The mayor must measure as the game does (a measure of its own once left laboratories dark for an hour).
- Changing the order of actions alone is not enough (quests first lost researches; reverted).

- City planned ahead (owner's wish, 2027-01-01): tried as a page only, `../mayor/plan/`; not wired into the mayor.

## State (2027-01-01)
- Every town of the last rounds reached age 7: 12 of 12 in round 16 (resumed from their block), 6 of 6 in round 17 (one replayed after a fix),
  6 of 6 in the reference (02/01/2027). No round of 12 new lands since the last changes of the mayor.
- Open: people leave blocked towns (not studied); trains leave almost empty.
- Current (02/01/2027): one rule in `mayor/lever/power.ts` (generators >= asked + next quarter, every quarter on one
  network by lines; `read/powerOf.ts`). Tried on short slices only, no round since: lines are laid in pieces from the live side, nearest first, and said from afar (no wait for hands); unfed quarters left are short of generators or coal, or not yet on a line. A generator that burns goes by its fuel (mine, else store); not seen in a trial yet.
