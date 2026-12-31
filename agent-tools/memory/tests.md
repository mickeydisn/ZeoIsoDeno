# Tests and checks

- Run only the one or two test files for what you changed, by name, once, at the end. Few new tests.
  Why: tokens, CPU (12-25 to 12-27, said several times).
- Never a whole test folder while working on one thing: `full_game_test.ts` plays the whole game with a
  robot and holds a core for minutes. Full game only when asked.
- Full suite (`deno task test`) once at the end of a batch, by one agent (`CLAUDE.md`).
- Command: `deno test -A --no-check --reporter=dot <files>`.
- A test file should take about a minute at most (12-29: the owner will not wait 6).
  Generator seed tests use few seeds; `ALL_SEEDS=1` when the algorithm changes
  (`libs/engine/generator/building/tests/seeds.ts`).
- No in-game runs or screenshots to verify: passing code tests are enough, the owner tries the game
  (12-25). One small picture only when the owner must judge a look. A brief may require zero browser launches.
- No whole-game run or rule change for a wiring job (`saves.md`).
- Several changes, then one common game run, not one run per change (12-29, see the mayor file).
- When editing tests after a rework: update them without weakening what they check.

## Pitfalls
- Another session editing the same files makes a long test run unreliable.
- A long test can leave processes behind: check before starting the next.
- Fake-clock and type-only tests say nothing about how it looks in game.
- Kept-game checkpoints go stale when rules drop items: the failure is the fixture, not the code. Rebuild
  with `agent-tools/maire-equilibre/age_run.ts` (long). 2026-12-30: 23 of 50 failures were this.
- Say which failures existed before your change; compare with a baseline.
- Timing tests (bench) fail on a loaded machine: rerun alone before changing anything.
