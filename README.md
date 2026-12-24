# ZeoIso

[![tests](https://github.com/mickeydisn/ZeoIsoDeno/actions/workflows/tests.yml/badge.svg)](https://github.com/mickeydisn/ZeoIsoDeno/actions/workflows/tests.yml)

A peaceful building game, from a camp of the stone age to the launch of a rocket, and the editors that make its world.
Deno and TypeScript, nothing to install but [Deno](https://deno.com) 2.

```sh
deno task start        # the site: http://localhost:8090 (game and editors)
deno task test         # every test
deno task check        # the types of the server and of every app
deno task pages        # opens every page in a browser (the site must run)
```

| Go to | For |
|---|---|
| `/game-3d/` | the game |
| `/game-iso/indexIso.html` | the creative mode, in 2D |
| `/game-iso2/` | the full game in 2D iso (`apps/game-iso2`, own saved world) |
| `/home/docs.html` | every module and app, with where its code is |
| `/home/big-plan.html` | the plan: what is done, what comes next |
| `/home/big-plan-iso.html` | the plan of the full game in 2D iso (`game-iso2`) |

| Folder | Holds |
|---|---|
| `libs/engine/` | what the game and the editors both need: pure TypeScript, generators, the rules of the game |
| `libs/web/`, `libs/3d/`, `libs/server/` | shared pieces of the pages, of the 3D, of the servers |
| `iso-game/` | the running game: world, map, tools, drawing |
| `iso-config/` | the JSON the game reads and the editors write |
| `apps/` | the game pages, the editors and their servers |

Read next: [AGENT.md](AGENT.md) (rules of the code), [the game design](iso-game/.agent/GAME-DESIGN.md),
[the rules of the game](libs/engine/game/RULES.md), [who may import whom](.agent/cleaner/SKILL-clean-structure.md).
