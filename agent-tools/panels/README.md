# panels: the audit of every panel of the game

`deno run -A --no-lock --no-check --config deno.json agent-tools/panels/run.ts` builds `out/index.html`.
How to use it and add a panel: [../skills/check-panels.md](../skills/check-panels.md).

| File | Does |
|---|---|
| `run.ts` | the command and its options |
| `catalog/`, `catalog.ts` | the panels, written by hand, and their reader |
| `code.ts`, `alerts.ts` | files, lines, imports, kit, tests; alerts read in the code |
| `shoot.ts`, `inpage.js`, `saves.ts` | pictures and checks in a headless browser, from kept games |
| `report.ts`, `page.css`, `page.js` | the page |
