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
| 19 | A meal leaves what linked workshops and the launch pad wait for; it takes any food of `settings.foods`; in a real famine it eats anything and `needsWhy` says `famine` | `meals.ts` | `tests/meals_test.ts` |
| 20 | A post that ran out of wild plants gets one back slowly (`extractor.regrowPerMin`): it never stops for good | `nourriture.ts` | `tests/meals_test.ts` |
| 21 | Posts, workshops, depots and houses rise to level 2 then 3 where they stand (gains in `levels`, materials of the age in `levelCosts`; level n asks the age of the build plus n - 1) | `levels.ts`, `upgrade.ts` | `apps/game-rules/tests/levels_test.ts` |
| 22 | Work teaches a trade (the build id): companion after 10 min, master after 30, a little faster; a manned school teaches 1.5 times faster | `skills.ts` | `apps/game-rules/tests/progress_test.ts` |
| 23 | A village or a town that rose takes one speciality, trade (sooner) or craft (more), once | `settlers.ts`, `townPlan.ts` | `apps/game-rules/tests/progress_test.ts` |
| 24 | A group research (`unlocks[].group`: the optional researches of its frame) needs only `needs`, from outside the frame; where every workshop is behind a research (`needsBuilds` + `needsAny`), one is enough. The big building can be placed without the rest | `research.ts` (`parentsOf`, `missingBuilds`), `rules.ts` | `tests/grow_group_test.ts` |
| 25 | A piece of a growing building with `unlock` waits for that research (`grow_locked`). What stands, and the units already ordered, stay; the free pieces alone fill every size | `growing.ts` (`growRoom`, `openFor`) | `tests/grow_group_test.ts` |
| 26 | A hall of the works (`gives.hands`) lends one more place to any trade of its building, shared between them; the player gives it with the crew number. A `boost` piece (the windmill) helps every trade of its own building and the workshops in its radius, the best one only. A trade grown in a building needs no water near | `growing.ts` (`shareHands`), `conf.ts`, `walking.ts` (`boostOf`) | `tests/grow_works_test.ts` |
| 27 | `sendAway` empties a home at once (those without work first, then the last arrived; any kind or one): as many beds close; each takes a free open bed elsewhere, else leaves for good. The house piece or the home can then be taken down | `homes.ts` | `tests/send_away_test.ts` |

The step of the reducer is measured by `tests/bench_test.ts` (it prints the milliseconds of a step). The limits of timing tests go through `limit` (`tests/calibrate.ts`).

## Adding a rule

1. Put the number or the text in the rules file, and read it in `rules.ts` (a default, and a problem listed when it is wrong).
2. Write the rule in the reducer or in the module of its job, with no DOM and no clock.
3. Write the test first in `tests/`, on a small state (`tests/helpers.ts`).
4. Run the replay test. If the fingerprint moves and it should, renew it in the same commit (see `apps/game-3d/.agent/GAME.md`).

## Other modules

One job each; the file says more at its top.

| Job | Modules |
|---|---|
| Reading the rules file | `rulesReader.ts` (entries), `rulesDefaults.ts`, `rulesChecks.ts`, `rulesMachines.ts`, `rulesFormat.ts` (stable writing) |
| Shared pieces | `common.ts`, `footprints.ts` (tiles a building takes), `stock.ts` (what is in the reserves), `supply.ts` (what feeds what) |
| Actions and save, split off | `orderActions.ts`, `research.ts`, `saveCitizens.ts`, `saveMachines.ts` |
| Progress | `biomeTiers.ts` (crafting level by biomes), `book.ts` (book of the civilisation), `skills.ts` (starting talent) |
| Optional, set by Iso game 2 only | `lively.ts` (people help by themselves), `pace.ts` (a shorter game), `handHelp.ts` (`settings.handHelp`: `work` on a built workshop makes it go faster), `landings.ts` (`PlanetDef.landing`: where the rocket lands), condition `flags` (beacons on `n` worlds) |
| Near the village | `outings.ts` (one thing to go and do at a time) |
| Belts and arms | `belts.ts`, `beltLine.ts` (pieces on a line), `beltLayout.ts` (what stands where), `beltEnds.ts` (what a building gives and takes), `arms.ts` (one-tile arms, turned with R); tests `tests/belt_line_test.ts`, `tests/arms_test.ts` |
| City | `growth.ts` (homes rise where they stand); the rest in `CITY.md`, trains in `TRAINS.md` |

## Tools, materials, paths

- `items[].use = { family, tier, speed, more?, reach? }` (tools only; families: axe, pickaxe, knife, hammer, shovel). `tools.ts` takes the best owned tool of the family a harvest rule names (`harvest[].tool.item` names the family through any of its items). `speed` divides the gestures, `more` adds pieces a gesture, `reach` adds tiles. `tool.tier` (iron, coal, copper veins: 2) keeps weaker tools out. An item without `use` keeps the old rule (own the named item).
- `harvest[].also = { id, n, regrow? }`: a second thing of the plant (the resin of a pine). The hand gets it when the plant falls; a post of that item takes it instead of `gives` (`rules.ts` `postRule`), and with `regrow` the plant, a wild one too, is back after it (a tap does not fell the tree).
- Hammer: a building site goes `speed` times faster, `reach` tiles further. A post can be given a spare set (action `equip`, paid like the tool): it works 10 % faster per tier (`Placed.gear`).
- `recipes[].needs`: the research that opens a recipe. `recipes[].optional`: another way to get an item of the main chain; never made by itself as an ingredient (nor by the test robot).
- Materials, each with two uses or more: charcoal (briquettes = coal, bronze), leather (iron and bronze tools), bronze ingot (four tools), gravel (path, concrete), concrete (asphalt, parpaings = cut stone).
- Paths, slow to fast: earth, planks, gravel (age 2), cobbles (3), flagstone (4), asphalt (9), rails. A stroke of a better kind upgrades the tiles under it. Cobbles no longer turn dark at age 9: asphalt is its own kind.

## Machines

One module each; a rules file that gives none of these numbers plays as before.

- **Power** (`power.ts`): `build.power { grid: "steam"|"electric", gives?, needs?, fuel?: { item, perMin }, radius?, sun? }`,
  `build.pole { radius }`. Steam: linked by paths, at most `radius` (12) steps from the generator. Electric: in the radius of
  poles that touch. Factor = min(1, given/needed); no grid = 0 (`no_power`), short = slower (`power_low`). Fuel burns only
  while the grid is asked; `sun` gives by day. Carriers feed generators like workshops.
- **Path kinds**: `rail` and `erail` (faster, `load` times the carried load when the whole trip is on them), `belt`.
  A kind may have `needs` (a research), `cap` (pieces per minute: above it the carriers slow, at least 0.4, `jam`).
- **Kinds by age**: a later age file may give `settings.pathKinds` for its own kind only (`phases.ts` completes the
  kinds one by one). `also` is a second cost per tile (electric rail: a rail and a wire).
- **Ages 4 to 9**: `apps/game-rules/tests/ages_test.ts` checks that each age is finished with itself and the ages
  before, with no orphan item; `apps/game-rules/tools/balance.ts` prints the raw cost and the minutes of each age.
- **Belts** (`belts.ts`): directed as drawn, from the output of the building at the start to the input or reserve at the end,
  `settings.beltPerMin`, no citizen, electric power at one end (`beltPower`). `belt_no_source`, `belt_no_target`, `no_power`.
- **Trains** (`trains.ts`, age 7, after `rail_mine`): real locomotives on the rail tiles, stations, schedules, automatic sections; see `TRAINS.md`. Costs in `trainActions.ts` (station 10 wood 2 iron, locomotive 12 iron, wagon 6 iron), one coal for 60 tiles. Test: `tests/trains_test.ts`.
- **Trails** (`traffic.ts`): with `settings.trailSteps`, a tile walked that often becomes a free dirt path (event `trail`).
- **Worked-out seams** (`extractor.restPerMin`, `nourriture.ts`): a mine whose ore is all taken still gives that many pieces a
  minute at most (a quarter of a full crew), in pockets of 24, for ever; a new one must stand on a fresh seam. The flow view
  keeps its worker, warns before (`seam_low`: 5 minutes left) and after (`seam_slow`). Test: `tests/filons_test.ts`.
- **Upgrade / reconvert** (`upgrade.ts`): `build.upgrades` / `build.reconvert` (empty vein only); pays the new cost minus
  `settings.upgradeBack` of the old; monuments refused. `actionsOf(state, rules, id)` lists what a building offers.
- **Robot relays** (`robots.ts`): `build.robots` - carriers in `state.robots`, not citizens.
- **Flow view** (`flows.ts`, `flowsMachines.ts`): `belts`, the next vein of a mine (`next`), generator without fuel, jam.

## World systems (fog, parts, villages, towns, launch)

Entry points: `world.ts` (`worldAction`, `stepWorld`); types in `worldTypes.ts`, checks in `worldRules.ts`, save in `worldSave.ts`.
All of it is optional: a rules file without these entries behaves as before.

| Rule | Where | Test |
|---|---|---|
| Fog: areas of 32 tiles, seen by the age (`ages[].reveal`), the player and scouts; no placing or paths in it | `fog.ts` | `tests/fog_parts_test.ts` |
| The place of a part, relic or village comes from the seed; picked up only when seen and near | `parts.ts` | `tests/fog_parts_test.ts` |
| Villages trade `wants` for `gives`, once per `tradeSeconds`; `trust` trades bring a newcomer | `neighbours.ts` | `tests/towns_test.ts` |
| A town produces its biome, grows only with what links bring; needs the effect `towns` | `towns.ts` | `tests/towns_test.ts` |
| A water link needs a way on water from a quay near each place (20 tiles): 8 directions, off the coast when there is room | `waterway.ts`, `towns.ts` | `tests/waterway_test.ts` |
| Aboard: a boat is taken within 2 tiles of water, paid once; a later age gives a faster one with a bigger bag | `sailing.ts` | `tests/sailing_test.ts` |
| A bridge across cuts a boat link (nothing moves, the player is told) until the way is open again | `towns.ts` | `tests/cut_link_test.ts` |
| Fishing (age 2), shipyard (age 3: boats at half price, one more per link), lighthouse (quays 35 tiles away instead of 20) | `sailing.ts`, `waterway.ts`, age files | `tests/fishing_rules_test.ts` |
| The pad takes every repaired part and `launch.needs`; countdown, figures, film | `ending.ts` | `tests/ending_test.ts` |
| Never a dead end: each part and launch need has a source | `origin.ts`, `worldRules.ts` | `tests/ending_test.ts`, `apps/game-rules/tests/world_test.ts` |
| Several worlds in one save text | `worldSave.ts` | `tests/ending_test.ts` |
| Visits: from minute 4, one every 4 minutes for 3 minutes; drawn from seed and number, only the last answered is saved; asks only for things already made; action `visit` | `visits.ts` | `apps/game-rules/tests/todo_test.ts` |
| After the launch: travel with a limited cargo, cargo flights, the other worlds frozen in `state.worlds`; each planet filters the rules (`rulesOn`) | `planets.ts`, `planetRules.ts` | `apps/game-rules/tests/planets_test.ts` |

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

## Underground belts (tunnels.ts)

A belt drawn straight across a building, a path, a rail or another belt goes under it: `settings.underMax` (4) hidden
tiles at most, an open tile before and after (the two mouths). The hidden tiles are part of the line (`Belt.under`):
the pieces ride them, they feed and take nothing, and they are paid like any tile. Taking a mouth off removes them
and gives half back. A turn or a longer obstacle cuts the line as before.

When the player draws: **a belt goes under when the drag is straight (same row or column, or Shift) or when there
is no way round; else it goes round what is in its way, like a trail** (libs/web/gameUi/routing.ts).

## Sorting arm, copy and paste, detail view

`configure` with `only` also works on an arm: it then takes that item alone (picked by its picture in the arm's
window). KeyX copies the settings of the aimed building, KeyZ pastes what the other one can take
(libs/web/gameUi/build/copyConf.ts). Alt held shows over each building what it sorts or makes
(libs/web/gameUi/play/detailView.ts).
