# Balance and the test robot

**Mission.** Measure how long a game takes and what blocks it, with a robot that uses only player actions.

**Results.** Robot up to age 6 then 7; kept games per age (now deleted, to be rebuilt); findings in
`iso-game/.agent/BALANCE.md` (nine-age era: read it for method and traps such as full by-product heaps or
missing wheat, not for numbers). Target then: age 1 in 10 to 15 minutes, later ages 20 to 40, launch in 4 to
6 hours; on 12-28 about 5 h is fine.

**Tools.** `deno task game:play`, `deno task rules:analyze`, `agent-tools/simulations/age_run.ts`,
`agent-tools/reports/`, `agent-tools/skills/check-balance.md`, `simulate-game.md`.

**Open.** Recipe changes of 12-29 (iron, copper, cut stone, glass, boiler) not run in a full game.
