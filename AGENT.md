# ZeoIsoDeno

An isometric tile game (Deno, TypeScript) and the editor apps that make its data.

```
@iso-engine/   what the game AND the editors need: pure TS, data formats, generators
iso-game/    the running game (web worker side): world, map, tools, render
iso-config/    the JSON the two read and the editors write
apps/          the editors, the game in 2D iso with its creation mode (apps/game-iso2) and their servers
libs/server/   server helpers for the apps (Deno-only)
```

Structure rules (who may import whom, where a new file goes, the 3D kept on
top of the 2D): `.agent/cleaner/SKILL-clean-structure.md`.

## The contract between `@iso-engine/` and `iso-game/`

**`@iso-engine/`** — *what the game and the editors both need.* Pure
TypeScript (no DOM, no `Deno.`, no game imports): data formats, config
schemas and their `normalize/validate`, and every **algorithm that makes
something** (map, city, building, animation). If an editor must run it, it
lives here.

**`iso-game/`** — *the running game.* Everything with game state or a side
effect: the world, the map model and its tiles, tools, features, rendering,
the worker and its message protocol. It **calls** `@iso-engine/` generators and
**applies** their output to the map; it never re-implements them.

The testable rule: **a generator is a pure function
`(config, seed, readonly view) → list of tile actions`, in `@iso-engine/`. The
game owns only the adapter that applies the list.** The map generator already
follows it (`libs/engine/generator/map/`), and so does the city
(`planCity` in `libs/engine/generator/city/plan.ts` runs on a copy of the map,
`iso-game/generators/city/cityAdapter.ts` draws the plan); the building generator does not
yet (Review_02, Phase 14).

Direction: `iso-game/` → `@iso-engine/`, never the other way.

## Trial, simulation, picture and report scripts

Agents put them in the folder of their subject in `agent-tools/` (`display`, `mayor`, `panels`, `dungeon`, `pictures`, `checks`,
`shared`), never in `apps/`, `libs/` or `iso-game/`, and add a line to the `README.md` of that folder. Nothing in the game
or the editors may import from `agent-tools/`. Map and commands: `agent-tools/README.md`; it is checked by `agent-tools/checks/agentTools.ts`.
Before such a job, read the matching skill in `agent-tools/skills/` (index: `agent-tools/skills/main.md`).

## Guard rails (all run with `deno test -A`)

| Test | Guards |
|---|---|
| `@iso-engine/tests/no_game_imports_test.ts` | `libs/engine` imports nothing from the game |
| `libs/tests/structure_test.ts` | the module rules of `.agent/cleaner/check-deps.ts`; its list of known broken imports (`KNOWN`) is empty; nothing imports `agent-tools/` |
| `iso-game/tests/layers_test.ts` | layer import rules and no import cycle; runtime imports only go down the layers; its lists of known breaks are empty |
| `iso-game/tests/protocol_border_test.ts` | the page reaches the engine only through `protocol/` |
| `apps/game-iso2/tests/protocol_test.ts` | every worker→page event has a handler, every page→worker message has a handler |
| `iso-game/.agent/check-border.sh` | no `Deno.`/DOM in the worker code |

Plan and reasons: `iso-game/.agent/builder/Review_02.md`.
