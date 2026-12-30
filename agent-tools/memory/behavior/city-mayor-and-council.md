# Mayor and town council

Skill and commands: `agent-tools/skills/town-council.md`. Code map: `documents/maire-structure.md`.

## What the owner wants of the mayor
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

## The loop (latest)
- Lead (Opus) only decides and checks. Sonnet plays; other Sonnets code, each in its own copy without
  images; Haiku inhabitants (about ten, one trade each) hold the council with report, map and views.
- 3 games on 3 lands (V-YC8FEY3H, V-QZPJASXJA, M-9DQQ3QGX), barrier every 5 game days, replay from 3 days
  back.
- Several changes allowed, all finished and checked (no run each), joined, then ONE common test.
- Report a short table: what was said, what changed, better or not. No silent steps, no batch of hidden
  variants.
- Test saves appear in the world save; delete those of the previous test, never the player's own.
- Keep the last 7 daily saves and one at each age end.

## Lessons
- Changing the order of actions alone is not enough (quests-first lost researches; reverted).
- Test from zero, one city to the end; do not keep testing cities already broken.
- Compare on frozen cities (`agent-tools/simulations/moments.ts`): identical orders when only tidying,
  numbers when choices change. 2026-12-30: all 13 differ from the stored fingerprints.
- Too many metrics slow the agents and the run. Log step times and write a log every minute of long runs.
