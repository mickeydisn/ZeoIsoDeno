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

## Villages
Numbers are provisional and live in `neighbours` and `settings.trade` of `iso-config/game-rules/age*.json`: read
them there (`jq .neighbours`). 14 villages, two for each age; an exchange that asks for size 2 needs a grown outpost.
Villages of age 1 are written in `age2_hameau.json` (each age file is checked alone), with `age: 1`; their size 2
exchanges with later goods are in `age3_bourg.json`.

## Rules for the helpers
French game texts live in the config or the interface; code and comments in English, few comments, files under 280 lines. No old
save is converted. Never touch `iso-saves/`, `.claude/`, `apps/demo-dungeon`, the creation mode. No git command that
undoes. No browser, no long game. One or two named test files, run once. Report in 10 lines, no code.

## State (2026-12-31)
Engine, ground, drawings of the 6 new peoples, trains and panels are done. Panels: `outpostDialog.ts` (village),
`tradeTab.ts` (trading post), same cards in `dealCards.ts`. Report with pictures: `../../notebook/outposts/rapport.html`, `images/` beside it.

## Notes
- A trip with little room under the limit pays in proportion.
- `settings.trade` has no `keep` any more: the minimum to keep is set per exchange (1 stack by default).
- `agent-tools/mayor/outposts/windows.ts <port> <out folder> [village] [kept game]` pictures the two windows
  (start `agent-tools/shared/server.ts` first). Its browser may hang on closing once the pictures are
  made: stop it.
- "Il grandit, choisis" (Commerce / Métiers) is the older rank of a village, won by trust; the size paid in the
  window is another thing. Rank and crafts multiply what is received: 6 bread bring 56 stones in an old town, 14
  at the start.

## The mayor and the outposts (decisions, 2026-12-31)
- One brain: only the full mayor trades, not the town helper ("aide").
- Place and distance are read from the map each time, not copied: a second copy could go stale.
- An exchange is switched on by the lever only, and off at a review only when nothing asks for what it brings. A full or low stock is stopped by the limits of the engine: no open/shut loop.
- What is given goes into the plan of posts, not into the figure to keep: it would raise that figure and block itself.
- A price that waits for the very thing the outpost would bring rules it out.
- `stats.traded` counts apart what villages give: it was counted as made here and made the workshops look faster than they are.
- One train per line, sized by its wagons (two would meet on the one track). A new length: train given back (full refund), bought again.
- The balance work must not bring back `playerChores.trade` or the job "trade" of "aide" in its `mayor.json`.
- A reserve only holds the things of its ages. A line starts from a quarter that takes both sides of all running exchanges and holds some of what is given; with none, merchants stay. The engine loads nothing whose return has no room at the stop in town.
- Checked by script on 4 saved towns (ages 5 to 7), with the real ground of the outposts: every line laid traded and unloaded at home; the train goes and comes back with the exchange. Some outposts find no way for a track.
- For a round to confirm: outposts chosen at the right time, wagons not changing too often, the way to the village found on rough ground, thinking time.

## Rules of the user, 2026-12-31
- Every outpost is on the map and stands on the land from the start, its age written after its name; a click or the key does nothing before that age.
- An exchange never asks or gives a good of a later age than the village (`checkVillageAges`, rules/checks.ts).

## Left to do
- Balance: every number of the villages and of `settings.trade`, and the rank that multiplies; the owner sends figures.
- A train line to an outpost was checked by the engine tests and scripts only, never pictured in the page.
- A round of games must confirm the mayor points above.
