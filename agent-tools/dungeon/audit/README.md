# audit: the dungeon games

How to use it, update it and add to it: [../../skills/audit.md](../../skills/audit.md).
`D` = `deno run -A --no-lock --no-check --config deno.json`.

| Command / file | Does |
|---|---|
| `D agent-tools/dungeon/audit/run.ts [--code-only] [--only=<ids>] [--all]` | builds `../../notebook/dungeons/audit.html` |
| `D agent-tools/dungeon/audit/mechanics.ts` | the mechanics and their links, in the terminal |
| `D agent-tools/dungeon/audit/loops.ts` | constants and headless measures of each game, as JSON |
| `D agent-tools/dungeon/audit/linkedPlay.ts [rempart\|foyers\|fonderie] [age]` | can each linked game be won on real sector arenas: scripted players, one line per case |
| `deno test -A --no-check agent-tools/dungeon/audit/changed_test.ts` | the change tracking |
| `centre.ts` | what of the HUD enters the middle of the screen during play (`run.ts --only=centre[:game]`) |
| `D agent-tools/dungeon/audit/linkedTrial.ts [games] [--ages=] [--view=]` | the linked games on screen: launch from the map, win by trial hook, stars back, at every age |
| `game.ts`, `inpage.js` | the server, the pages and what is done inside them |
| `scenes.json`, `scenes.ts` | the scenes of the effects, and their capture |
| `catalog/`, `panels.ts` | the panels of the games, and their capture |
| `sources.ts`, `changed.ts` | the files of each game; what must be redone |
| `report.ts`, `notes.md` | the page; the AI's words |
