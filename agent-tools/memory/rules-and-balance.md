# Rules, balance, seven ages

- Work by age (`settings.ageWork`, `settings.haul`) is on in the real rules since 2027-01-02: contract in
  `documents/refonte-ages/metiers-par-age.md`. `longGame.ts` stops a game 18 minutes after a `BLOCAGE`, even one that ended:
  go on from `dernier.json` before calling it a dead end.

- Prices: the game reads only `iso-config/game-rules/age*.json` (`builds[].cost`; tiles of a growing building:
  `builds[].grows.kinds[].cost`). Change the JSON, then `deno task configs:check` and `deno task rules:analyze`,
  and reload the game.
- Truth: `iso-config/game-rules/`. Measures and tools: [check-balance](../skills/check-balance.md).
- Seven-age design, finished and in the game: decisions and pages in `documents/refonte-ages/` (`index.html`,
  `contrat.md`, `commerce.md`, `regles/changements.json`), plan `apps/home/.agent/big-plan-equilibre/plan.json`.
  Never rerun the scripts of `agent-tools/archive/seven-ages/` (they overwrite newer rules and pages), and do not
  edit the generated pages by hand. Try rules safely on a copy, with `REGLES=<folder>` on the simulations.
- Drawing, wiring and interface jobs never touch rules or balance (costs, capacities, times, limits, rule
  texts) unless the game would break; then the smallest edit, and say it. Why: another agent may be
  balancing at the same time (12-28).
- If the rules editor or its save check disagrees, fix the editor;
  unknown fields must survive a save (12-30: 58 unknown fields blocked every save).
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

## State (2027-01-01)
- Priorities (12-28): transport between towns very low, end game low; drawings and quarter/monument windows high.
- Third pass of the balance: in the game, played in round 17 (6 towns of 6 at age 7). Ages 3 and 6 still too long: 123 min for 105
  planned, 141 for 112. Exchanges are used, never by train. Age 7 itself is not measured. Objective targets of ages 6 and 7
  failed on 12-30, not checked since.
- Mountain land lacks iron.
- Neighbours and trials wait for the owner.
- Round 7 (12-30): whole workshops served a single monument (crate, pulley): give them a common use; all
  charcoal ended as briquettes.
- `iso-game/.agent/BALANCE.md` is history (nine ages): method and traps only (full by-product heaps, missing
  wheat), no numbers, no new entries.
