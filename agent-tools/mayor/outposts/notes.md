# Trading outposts: memory of the job (2026-12-31)

Asked by the owner: outposts at every age, a panel per outpost, a paid road that opens the route, exchanges with a
minimum to keep and a maximum to receive (1 stack by default), merchants, growth from age 3, trains.
Types (the contract, already written): `libs/engine/game/trade/types.ts`, `libs/engine/game/types/world.ts`
(`NeighbourDef`, `NeighbourState`, `ExchangeDef`), `WorldView.outpostAt`, `mono/types.ts` (`village`, `MonoLine.trade`).

## Decisions
1. The route is opened in the outpost, by paying `NeighbourDef.road`. The road is laid by the existing works
   (`trace.ts`). `tradeRoads[id]` there = route open. If the road is cut later, `openRoute` lays it again, free.
2. An exchange is one good for one good (`exchanges: { want, give, size? }`), in place of the two lists `wants`/`gives`.
   Its name is `dealKey` = `want>give`. Its setting belongs to the village, not to the post: one truth, edited the same way
   in both panels. Shut at first; keep and limit = 1 stack (`STORE_STACK` × `settings.trade.stacks`).
3. The merchants belong to the trading post (`Placed.trade[].workers`). A route open and linked that no post has an entry
   for gets one merchant by itself from the first post with a free place; an entry at 0 is the player's wish.
4. A trip takes one exchange, the next possible one in turn after the last. Its amounts are `want.n × size` and
   `give.n × size × rank × craft` (rank and craft: "Envoyer du monde", unchanged). Same price when it grows.
5. Growth is paid (`settings.trade.grow`), from the age `growFrom` (3): small, medium, large. A larger outpost carries
   more, and offers the exchanges that ask for its size.
6. The ground is chosen once for the LARGEST size that fits near its place, and kept flat for it from the start, so an
   outpost never moves when it grows. The road goes round the tiles where something will stand. `tradeRoads[id].at`
   keeps its place once the route is open.
7. Trains (age 4, research "monorail", as everywhere): a station beside an outpost of size 2 or more. While a train serves
   it (`rail`, `railRest`), no merchant leaves and their places are free. A line made by `tradeLine` sets its own loads
   from the exchanges. If the train stops coming, the merchants go again.
8. Age 1 has no trading post: exchanges are made on foot at the door (action `trade`), as before; the road may already be
   opened. All ages keep the exchange on foot.
9. No new item: 25 goods are never used today (round 15); they are what the villages ask for, against the goods that lack.
10. `apps/demo-dungeon` keeps its eight peoples (`OutpostPeople`, `OUTPOSTS`): the new ones are in the wider
    `VillagePeople`, `VILLAGE_OUTPOSTS`.

## Villages (provisional numbers, all in `iso-config/game-rules/age*.json`)
`[2]`: asks for size 2. Biome, distance in areas of 32 tiles, price of the road.
| Age | id, name | biome, distance | exchanges | road |
|---|---|---|---|---|
| 1 | ochre_folk, Les Gens de l'Ocre | hills [3,4] | root 8→stone 10; hide 4→tablet 2; [2] torch 4→copper_ore 10 | wood 20, stone 10 |
| 1 | river_camp, Le Camp de la Rivière | meadow [3,4] | meat 8→wood 10; peg 4→fiber 10; [2] basket 3→cutstone 6 | wood 20, stone 10 |
| 2 | reed_fishers | as now | grain 6→clay 8; rope 4→wood 10; [2] pot 4→iron_ore 10 | wood 40, stone 20, rope 6 |
| 2 | forest_folk | as now | smoked_fish 6→wood 16; thatch 6→plank 5; [2] lamp 3→beam 2 | wood 40, stone 20, rope 6 |
| 3 | high_miners | as now | bread 6→stone 14; torch 4→copper_ore 8; [2] bucket 3→iron_ingot 6 | plank 20, cutstone 20 |
| 3 | ridge_shepherds, Les Bergers des Crêtes | meadow [4,5] | hinge 3→nail 8; pot 4→cloth 4; [2] wheel 2→beam 3 | plank 20, cutstone 20 |
| 4 | coast_salters | as now | smoked_fish 6→salt 10; cloth 3→wood 14; [2] lamp 3→glass 4 | plank 40, cutstone 40, nail 20 |
| 4 | dune_nomads | as now | bread 8→sand 14; pot 4→stone 14; [2] wool 6→paper 5 | plank 40, cutstone 40, nail 20 |
| 5 | foundry_hills, Les Fondeurs des Collines | mountain [5,6] | preserves 4→steel 6; tar 4→brick 10; [2] crate 2→gear 2 | cutstone 60, brick 40 |
| 5 | orchard_vale, Les Vergers du Val | meadow [5,6] | bucket 4→fruit 12; cheese 4→plank 12; [2] pulley 1→beam 4 | cutstone 60, brick 40 |
| 6 | relay_station, La Station du Relais | forest [5,7] | canned_food 4→wire 10; battery 2→crystal 4; [2] chart 1→gear 4 | brick 80, steel 10 |
| 6 | harbour_canners, Les Conserveurs du Port | coast [5,7] | sleeper 2→steel 6; tar 5→can 8; [2] compass 2→glass 10 | brick 80, steel 10 |
| 7 | hidden_lab, Le Laboratoire Caché | desert [6,7] | ration 6→alloy 6; tape 2→chip 2; [2] radio 2→circuit 4 | brick 100, steel 30 |
| 7 | wind_cape, Les Éoliennes du Cap | coast [6,7] | dynamo 1→plastic 8; machine_part 1→steel 10; [2] piston 2→concrete 10 | brick 100, steel 30 |

`settings.trade`: `stacks` 1, `most` 4, `postMost` 6, `speed` 2, `stay` 10, `growFrom` 3,
`grow` [[plank 30, cutstone 20], [brick 40, beam 10]], `railRest` 600.

## Rules for the helpers
French game texts live in the config or the interface; code and comments in English, few comments, files under 280 lines. No old
save is converted. Never touch `iso-saves/`, `.claude/`, `apps/demo-dungeon`, the creation mode. No git command that
undoes. No browser, no long game. One or two named test files, run once. Report in 10 lines, no code.

## State
- [x] Engine: routes, exchanges, growth, rules, saves, mayor
- [x] Ground: largest size, `outpostAt`, growth on the map, placement script
- [x] Drawings: 6 new peoples
- [x] Trains (engine)
- [x] Panels: `outpostDialog.ts` (village), `tradeTab.ts` (trading post), same cards in `dealCards.ts`
- [x] Report `rapport.html`, pictures in `images/`, full suite, commits

## Notes
- Villages of age 1 are written in `age2_hameau.json` (each age file is checked alone), with `age: 1`; exchanges of size 2 with later goods in `age3_bourg.json`.
- A trip with little room under the limit pays in proportion.
- `agent-tools/archive/seven-ages/modifier.ts` still writes the old `trade.keep` (never rerun, see rules-and-balance.md).
- `panneaux.ts` pictures the two windows on a kept game (server of `browser-trials/serveur.ts` first). Its browser may hang on closing once the pictures are made: stop it.
- "Il grandit, choisis" (Commerce / Métiers) is the older rank of a village, won by trust; the size paid in the window is another thing. Rank and crafts multiply what is received: 6 bread bring 56 stones in an old town, 14 at the start.

## The mayor and the outposts (decisions, 2026-12-31)
- One brain: `trade/advice.ts` and `cityMayor/chores/trade.ts` are deleted. The town helper ("aide") no longer trades; the full mayor does.
- Place and distance are read from the map each time, not copied: a second copy could go stale.
- An exchange is switched on by the lever only, and off at a review only when nothing asks for what it brings. A full or low stock is stopped by the limits of the engine: no open/shut loop.
- What is given goes into the plan of posts, not into the figure to keep: it would raise that figure and block itself.
- A price that waits for the very thing the outpost would bring rules it out.
- `stats.traded` counts apart what villages give: it was counted as made here and made the workshops look faster than they are.
- One train per line, sized by its wagons (two would meet on the one track). A new length: train given back (full refund), bought again.
- Read `mayor.json` of the balance work: `playerChores.trade` and the job "trade" of "aide" are gone from the game.
- A reserve only holds the things of its ages. A line starts from a quarter that takes both sides of all running exchanges and holds some of what is given; with none, merchants stay. The engine loads nothing whose return has no room at the stop in town.
- Checked by script on 4 saved towns (ages 5 to 7), with the real ground of the outposts: every line laid traded and unloaded at home; the train goes and comes back with the exchange. Some outposts find no way for a track.
- For a round to confirm: outposts chosen at the right time, wagons not changing too often, the way to the village found on rough ground, thinking time.

## Rules of the user, 2026-12-31
- Every outpost is on the map and stands on the land from the start, its age written after its name; a click or the key does nothing before that age.
- An exchange never asks or gives a good of a later age than the village (`checkVillageAges`, rules/checks.ts). Three were replaced at about the same value: torch→wood, basket→stone, lamp→rope. The table above is the older one for these three.

## Left to do
- Balance: every number above, and the rank that multiplies; the owner sends figures.
- A train line to an outpost was checked by the engine tests only, never pictured in the page.
- The mayor and the outposts: no game played with it yet. A round must confirm the points listed below.
- `deno task test` stops on an old copy in `.claude/worktrees`: add `--ignore=.claude`. 13 older failures on 2026-12-31, none from here.
