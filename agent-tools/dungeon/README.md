# dungeon: the dungeon games

Read [demo-dungeon](../skills/demo-dungeon.md) before any work on `apps/demo-dungeon`; to put the page on the web, only when asked:
[publish-dungeon-page](../skills/publish-dungeon-page.md). `D` = `deno run -A --no-lock --no-check --config deno.json`.

| Command | Does |
|---|---|
| `D agent-tools/dungeon/audit/run.ts` | the audit of the games ([audit/](audit/README.md), skill [audit](../skills/audit.md)) |
| `D agent-tools/dungeon/concept.ts` | the concept page of the linked arena games (words: `concept.md`) |
| `D agent-tools/dungeon/linkedBalance.ts` | balance of the linked games, age by age: all maps of six sectors with the numbers of `linked/core.ts` (also `tests/linked_balance_test.ts`) |
| `deno task linked:rules` (`linkedNumbers.ts`), `deno task linked:check` | deduces the rules of the linked games from the ISO rules into `linked/generated.ts`; run it after a change of the ISO rules; hand choices only in `linkedTable.ts` |
| `bash agent-tools/dungeon/dungeonWifi.sh` | the games on the Wi-Fi, port 8098; prints the address (10 s) |
| `D agent-tools/dungeon/demoPictures.ts [ids]` | **writes** the pictures of the home panel in `apps/demo-dungeon/web/img/` |
| `D agent-tools/dungeon/menuPictures.ts [bigmap rempart foyers city]` | **writes** the pictures of the games menu seen in the games themselves, in `apps/demo-dungeon/web/img/` (1 min) |
| `D agent-tools/dungeon/arenaTimes.ts [--phases] [--url=]` | time of each step of an arena, its first and second opening (server running), size kept, same map or not |
| `D agent-tools/dungeon/arenaWait.ts [foundry rempart foyers] [--fast] [--pictures=<folder>]` | what one sees while an arena is made, on slow cores as a phone: each step, the bar, the longest time nothing moves; first and second opening |
| `D agent-tools/dungeon/dungeons.ts <out.png>` | the dungeons one under the other |
| `D agent-tools/dungeon/dungeonCity.ts <out.png>` | the seven dungeons as one city |
| `D agent-tools/dungeon/dungeonWalk.ts <out> [url]` | how smooth a walk is there (server running) |
