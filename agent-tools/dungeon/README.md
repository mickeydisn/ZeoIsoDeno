# dungeon: the dungeon games

Read [demo-dungeon](../skills/demo-dungeon.md) before any work on `apps/demo-dungeon`; to put the page on the web, only when asked:
[publish-dungeon-page](../skills/publish-dungeon-page.md). `D` = `deno run -A --no-lock --no-check --config deno.json`.

| Command | Does |
|---|---|
| `bash agent-tools/dungeon/dungeonWifi.sh` | the games on the Wi-Fi, port 8098; prints the address (10 s) |
| `D agent-tools/dungeon/demoPictures.ts [ids]` | **writes** the pictures of the home panel in `apps/demo-dungeon/web/img/` |
| `D agent-tools/dungeon/dungeons.ts <out.png>` | the dungeons one under the other |
| `D agent-tools/dungeon/dungeonCity.ts <out.png>` | the seven dungeons as one city |
| `D agent-tools/dungeon/dungeonWalk.ts <out> [url]` | how smooth a walk is there (server running) |
