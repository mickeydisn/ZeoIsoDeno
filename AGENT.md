# ZeoIsoDeno

An isometric tile game (Deno, TypeScript) and the editor apps that make its data.

```
libs/engine/   what the game AND the editors need: pure TS, data formats, generators
iso-engine/    the running game (web worker side): world, map, tools, render
iso-config/    the JSON the two read and the editors write
apps/          the editors, the game page (apps/game-iso) and their servers
libs/server/   server helpers for the apps (Deno-only)
```

## The contract between `libs/engine/` and `iso-engine/`

**`libs/engine/`** — *what the game and the editors both need.* Pure
TypeScript (no DOM, no `Deno.`, no game imports): data formats, config
schemas and their `normalize/validate`, and every **algorithm that makes
something** (map, city, building, animation). If an editor must run it, it
lives here.

**`iso-engine/`** — *the running game.* Everything with game state or a side
effect: the world, the map model and its tiles, tools, features, rendering,
the worker and its message protocol. It **calls** `libs/engine/` generators and
**applies** their output to the map; it never re-implements them.

The testable rule: **a generator is a pure function
`(config, seed, readonly view) → list of tile actions`, in `libs/engine/`. The
game owns only the adapter that applies the list.** The map generator already
follows it (`iso-engine/map/factory/mapGenerator.ts`), and so does the city
(`iso-engine/generators/city/cityAdapter.ts`); the building generator does not
yet (Review_02, Phase 14).

Direction: `iso-engine/` → `libs/engine/`, never the other way.

## Guard rails (all run with `deno test -A`)

| Test | Guards |
|---|---|
| `libs/engine/tests/no_game_imports_test.ts` | `libs/engine` imports nothing from the game |
| `iso-engine/tests/layers_test.ts` | layer import rules and no import cycle; known breaks are listed there (`PHASE_13`, `KNOWN_CYCLE_FILES`) and must only shrink |
| `iso-engine/tests/protocol_border_test.ts` | the page reaches the engine only through `protocol/` |
| `apps/game-iso/tests/protocol_test.ts` | every worker→page event has a handler, every page→worker message has a handler |
| `iso-engine/.agent/check-border.sh` | no `Deno.`/DOM in the worker code |

Plan and reasons: `iso-engine/.agent/builder/Review_02.md`.
