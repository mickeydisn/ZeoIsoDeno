# Rules of the game engine (`libs/engine/game/`)

The game is a pure function: `reduce(state, action, rules) -> { state, events }`. Nothing here reads the DOM,
the disk or the clock, so the same actions always play the same game. Each rule below is a number or a text of
`iso-config/game-rules/` (one file per age, put together by `phases.ts`; never in the code), checked by `rules.ts`, and watched by a test.

| N | Rule | Where | Test |
|---|---|---|---|
| 1 | `reduce` never changes the state it is given: a new state comes back (the same object when the action was refused) | `state.ts` | `tests/state_test.ts` « the old state is never changed » |
| 2 | Time moves only with `tick {dt}`; one big tick and many small ticks give the same camp | `state.ts`, `workers.ts` (`MAX_STEP`) | `tests/workers_test.ts` « the big tick and many small ticks » |
| 3 | No clock, no random, no Deno, no DOM in the rules code; luck comes from the seed kept in the state | `ctx.ts` | `tests/state_test.ts` « no clock, no random... » |
| 4 | Every refusal gives a `refused` event with the reason in the file's words, and changes nothing | `state.ts` | `tests/state_test.ts` « too fast, too far and a full bag », « far from the slab » |
| 5 | A building is paid when it is placed, built by hands (E held) or by a free citizen, and a built site takes no more work | `building.ts` | `tests/state_test.ts` « holding E builds in 3 s » |
| 6 | No path, no work: a post, a workshop or a relay works only when a chain of path tiles links it to a hut and to a depot | `graph.ts`, `jobs.ts` | `tests/workers_test.ts` « without a path 0 wood per minute » |
| 7 | A cut path stops the production and says why; mending it starts it again | `graph.ts`, `flows.ts` | `tests/workers_test.ts` « a path cut » |
| 8 | A full depot stops the worker and says so; taking from it restarts him | `workers.ts` | `tests/workers_test.ts` « a full pile » |
| 9 | A workshop takes its inputs when a batch starts and gives its outputs when it ends | `workshops.ts` | `tests/ateliers_test.ts` |
| 10 | Each item and building has a flow per minute and, when it stands still, the code of the reason | `flows.ts` | `tests/flows_test.ts` |
| 11 | A research uses its tablets one by one; with none it waits and says so | `state.ts` | `tests/state_test.ts` « research: ... » |
| 12 | The totem built opens the next age | `building.ts`, `state.ts` | `tests/state_test.ts` « the totem built makes age 2 » |
| 13 | A save read back gives the same state; a damaged text gives no state and a reason, a half-damaged one is repaired and every repair is listed | `save.ts` | `tests/save_test.ts` |
| 14 | A bad entry of the rules file is dropped and listed, a missing number takes its default and is listed; the rules are always usable | `rules.ts` | `tests/rules_test.ts` |
| 15 | The first game, played by the robot, ends in the same state | whole engine | `apps/game-rules/tests/replay_test.ts` (fingerprint in `tests/fixtures/replay.hash`) |
| 16 | Built decorations give appeal (`appeal`, in %): the next citizens arrive that much sooner, `settings.appealCap` (30 %) at most | `workers.ts` (`arrivalDelay`) | `tests/attrait_test.ts` |
| 17 | The clock is worked out from `state.time`: a day lasts `dayMinutes` (24), a month `monthDays` days, March to May is spring, sunrise and sunset follow the month; a save from before the calendar keeps its hour (`clockStart`) | `clock.ts`, `save.ts` (`MIGRATIONS`) | `tests/clock_test.ts` |
| 18 | Three kinds of path (`settings.pathKinds`: dirt track, planks, cobbles from age 3): each has its pace and cost (bag, then reserves; half comes back), walkers take the fastest way, a diagonal never cuts a corner; old paths are planks | `roads.ts`, `graph.ts`, `walking.ts`, `state.ts` | `tests/chemins_test.ts` |

The step of the reducer is measured by `tests/bench_test.ts` (it prints the milliseconds of a step).

## Adding a rule

1. Put the number or the text in the rules file, and read it in `rules.ts` (a default, and a problem listed when it is wrong).
2. Write the rule in the reducer or in the module of its job, with no DOM and no clock.
3. Write the test first in `tests/`, on a small state (`tests/helpers.ts`).
4. Run the replay test. If the fingerprint moves and it should, renew it in the same commit (see `apps/game-3d/.agent/GAME.md`).

## Life systems (difficulty, weather, night, needs, builders, prefabs, far crowds)

Every number is optional in the rules: a file without them plays as before. Types in `lifeTypes.ts`,
checks in `lifeRules.ts`, save fields in `lifeSave.ts`. Tests: `tests/life_test.ts`, `tests/far_test.ts`.

| Rule | Where |
|---|---|
| Difficulty (`difficulties`, action `difficulty`): costs, hunger, winter, departures; "normal" is the plain game | `difficulty.ts` |
| Weather is a pure function of the seed and the time; from `weatherFrom` it changes walking and the fields | `weather.ts` |
| From `nightFrom`, a post or workshop out of every light (`BuildDef.light`) works at `nightWork` at night | `light.ts` |
| From `needsFrom`: food, sleep, warmth slow the work (0.7 at worst on normal); fields stop in winter | `needs.ts` |
| `UnlockDef.auto`: a research given by itself once its condition holds (never researched by hand) | `milestones.ts` |
| `place` with `plan: true`: a ghost site; builders carry its pieces from the reserves, then build | `builders.ts` |
| Prefabs and saved quarter plans lay ghost sites and paths, everything or nothing | `blueprint.ts` |
| The assistant suggests up to 3 builds from what stands still (reads only) | `assistant.ts` |
| Above `nearCitizens`, the post workers far from the player are computed by rate (same output within 5 %) | `far.ts` |
| The trade of a citizen (for its look) | `trades.ts` |
