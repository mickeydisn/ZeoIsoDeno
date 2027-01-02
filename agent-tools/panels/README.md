# panels: the audit of every panel of the game

`deno run -A --no-lock --no-check --config deno.json agent-tools/panels/run.ts` builds `../notebook/panels/index.html`.
How to use it and add a panel: [../skills/check-panels.md](../skills/check-panels.md).
`apps/demo-dungeon` is refused here: its games have their own audit, [../dungeon/audit/](../dungeon/audit/README.md).

| File | Does |
|---|---|
| `run.ts` | the command and its options |
| `catalog/`, `catalog.ts` | the panels, written by hand, and their reader |
| `look.js`, `take.ts` | what is seen and photographed of one panel, also used by the dungeon audit |
| `code.ts`, `alerts.ts` | files, lines, imports, kit, tests; alerts read in the code |
| `shoot.ts`, `inpage.js`, `saves.ts` | pictures and checks in a headless browser, from kept games |
| `report.ts`, `page.css`, `page.js` | the page |
| `sections/*.html` | the sections written by hand, put at the top of the page |

## Trials by hand
`D` = `deno run -A --no-lock --no-check --config deno.json`; `<port>`: a `shared/server.ts` already running.

| Command | Does |
|---|---|
| `D agent-tools/panels/trials/start.ts <port> <shots>` | title, walk, gather, path, save, load, night |
| `D agent-tools/panels/trials/sounds.ts <port> <shots> <save>` | every sound the page asks for |
| `D agent-tools/panels/trial-page/server.ts [8129]` | the interface alone on a false land, without the game: `main.ts`, `title.ts`, `states.ts`, `fakeLand.ts` |
