# Rules, balance, seven ages

- Prices: the game reads only `iso-config/game-rules/age*.json` (`builds[].cost`; tiles of a growing building:
  `builds[].grows.kinds[].cost`). Change the JSON, then `deno task configs:check` and `deno task rules:analyze`,
  and reload the game. `agent-tools/refonte-ages/equilibre.ts` is a script of 12-29 that wrote values there: if it
  names your building, change its line too (rerunning it rewrites all its values).
- Truth: `iso-config/game-rules/`. Design study: `documents/refonte-ages/` (`contrat.md`, `commerce.md`,
  changes and reasons in `regles/changements.json`). Tools: `../skills/refonte-ages.md`, `check-balance.md`.
- Drawing, wiring and interface jobs never touch rules or balance (costs, capacities, times, limits, rule
  texts) unless the game would break; then the smallest edit, and say it. Why: another agent may be
  balancing at the same time (12-28).
- If the rules editor or its save check disagrees, fix the editor;
  unknown fields must survive a save (12-30: 58 unknown fields blocked every save).
- Never rerun `agent-tools/refonte-ages/brancher.ts`: it overwrites later changes. See `../skills/refonte-ages.md`.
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
- Balance prices of the monorail are not tuned (see `trains.md`).
- Ask before anything that needs new owner choices: neighbours, trials, threats.

## State (2026-12-30)
- Priorities (12-28): transport between towns very low, end game low; drawings and quarter/monument windows high.
- A game of about 5 h is fine. Balance of the seven ages is not proven by a full run; age 6 and 7 objective
  targets fail; recipe changes of 12-29 (iron, copper, cut stone, glass, boiler) not run in a full game.
- Mountain land lacks iron.
- Neighbours and trials wait for the owner.
- `iso-game/.agent/BALANCE.md` is from the nine-age era: read it for method and traps (full by-product heaps,
  missing wheat), not for numbers.
