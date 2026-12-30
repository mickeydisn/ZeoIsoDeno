# Interface

**Mission.** Make the game screens clear: building windows, Savoir, inventory page, then one pixel style.

**Results.** Same tabs in all building windows; Savoir panels; "the game age by age" app
(`apps/quarter-inventory`); clickable mockups `documents/maquette-interface.html`,
`documents/maquette-trains.html`; pixel kit `libs/web/gameUi/kit/` used by every panel, old CSS and dead code
removed.

**Commits.** 435a4d582 (pixel interface), b8fcbe660 (demolition cards show lost bonuses).

**Tools.** `agent-tools/browser-trials/menuServer.ts`, `agent-tools/browser-trials/ui-trial/`,
`ui_styles_test.ts`. Session scratchpad scripts (module graph, unused imports, headless click helper) are not
collected.

**Open.** Most panels were checked on a trial page only, not by the owner in play (unsure).

Rules: `../behavior/interface.md`.
