# Plan of a new city

The whole city worked out before any game: blocks from the rules, then placed so that what trades stands near. No game
is played and the mayor does not use it yet.

`deno run -A --no-check --config deno.json agent-tools/mayor/plan/page.ts [land code]` (2 min) writes `../../notebook/plans/<land>.html` (local).

| File | Content |
|---|---|
| `need.ts` | blocks by age and flows between them, from the rules (`ideal.ts` of the mayor) |
| `ground.ts` | the mayor's own streets and plots (`place/land`, `plan`), shapes between streets, walking distance along them |
| `layout.ts` | `mayor` (quarters filled as the blocks come), `plan` (annealing: same streets and plots, arranged better) |
| `page.ts`, `view.html` | runs the two and writes the page |

The town grows without holes: a quarter of an age stands no farther from the camp than the town of that age reaches
(far resources apart), and nothing placed moves again. The map colours quarters by the age that founds them.
On the map of the start (01/01/2027), tiles walked a piece at age 7: as filled 144, plan 76. The town must never be a
square grid (owner): streets and plots come from the mayor's code. Not counted: courts, reserves as relays. Streets are
kept to about 60 tiles a quarter, as in played towns; one harvest quarter of age 3 finds no plot.

`mayor-plan.patch`: the plan wired into the mayor (new quarters and workshops), tried on 01/01/2027 and not kept: no gain
at age 4 on four lands (`documents/maire-memoire.md`, "Lieux"). `git apply` puts it back. The "as filled" way of the page
is not the real mayor: he already goes near his chain, so the page shows more gain than there is (real towns: a third at most).
