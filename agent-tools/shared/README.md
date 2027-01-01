# shared: what the other folders import

`D` = `deno run -A --no-lock --no-check --config deno.json`, from the root of the repo.

| File | Does |
|---|---|
| `browser.ts` | `launchBrowser`: finds Chrome or Edge (`EDGE_PATH` wins), opens it headless, closes it when the script ends or is killed. **The only way to open a browser** |
| `server.ts` | the game and the editors on 127.0.0.1, without the main server: `D agent-tools/shared/server.ts <repo or worktree> [8105]`; the game on the phone: `… . 8097 <Wi-Fi address>` (read only, saves stay on the phone). In a script: `gameServer()` (own process, free port) or `startServer()` |
| `player.ts` | `openGame` and `Player`: new game, load a save (`importGame`), walk, gather, click, picture, with the real mouse and keys |
| `pageSteps.ts` | any page: named scripts, a picture of each, errors, overflows: `D agent-tools/shared/pageSteps.ts <url> <out> name=js...` |
