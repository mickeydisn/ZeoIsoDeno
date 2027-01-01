# Plan of a new city

The whole city worked out before any game: blocks from the rules, then placed so that what trades stands near. No game
is played and the mayor does not use it yet.

`deno run -A --no-check --config deno.json agent-tools/mayor/plan/page.ts [land code]` (3 s) writes `../games/plans/<land>.html` (local).

| File | Content |
|---|---|
| `need.ts` | blocks by age and flows between them, from the rules (`ideal.ts` of the mayor) |
| `ground.ts` | squares of 18 tiles: where a quarter can stand, patches, walking distance round the water |
| `layout.ts` | placing: `near` (nearest the camp), `greedy` (best at each add), `plan` (annealing on the whole city) |
| `page.ts`, `view.html` | runs the three and writes the page |

On the map of the start (01/01/2027), mean tiles a piece at age 7: near 68, greedy 57, plan 37; 111 blocks, 46 quarters
(played towns: about 105 and 46). Not counted: streets, courts, reserves as relays; homes and reserves are only drawn.
