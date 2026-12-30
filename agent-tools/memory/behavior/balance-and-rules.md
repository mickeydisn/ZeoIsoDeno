# Rules and balance

- Drawing, wiring and interface jobs never touch rules or balance (costs, capacities, times, limits, rule
  texts) unless the game would break; then the smallest edit, and say it. Why: another agent may be
  balancing at the same time (12-28).
- `iso-config/game-rules/` is the truth. If the rules editor or its save check disagrees, fix the editor;
  unknown fields must survive a save (12-30: 58 unknown fields blocked every save).
- Never rerun `agent-tools/refonte-ages/brancher.ts`: it overwrites later changes. For prices and speeds
  edit `equilibre.ts` (try into a folder first), see `agent-tools/skills/refonte-ages.md`.
- Change the generators' scripts, never the generated pages of `documents/refonte-ages/`.
- Put code, bonuses and buildings in place first, tune balance after (12-28). A game of about 5 h is fine if
  ages are balanced between them.
- Lower the production of harvest rather than raise costs (12-25, wood).
- Trades of one composed building may depend on each other: wanted.
- Population thresholds on monuments and quests were removed (12-29): they forced useless food.
- Monuments should perhaps bring no inhabitants: the owner thinks so; ask before changing
  `stages[].families`.
- Age design targets live in `ages_test.ts` (objective counts, minutes). When they fail after a rules change,
  ask: change balance or targets.
- Balance prices of the monorail are not tuned (see `../agents/trains.md`).
- Ask before anything that needs new owner choices: neighbours, trials, threats.
