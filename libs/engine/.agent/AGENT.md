# libs/engine: what the game and the editors both need

Pure TypeScript. **No DOM, no `Deno.`, no import from `iso-engine/`** (enforced by
`tests/no_game_imports_test.ts`). It runs in the browser, in the worker and on
the server.

Holds: data formats and config schemas with their `normalize/validate`,
and every algorithm that *makes* something: `generator/` (map, city, building,
anim), `asset/`, `iso/` (geometry), `raster/`, `core/` helpers.

Rules:
- A generator is a pure function `(config, seed, readonly view) → tile actions`.
  It never touches a game object; the game applies its output.
- Anything an editor must run lives here, not in `iso-engine/`.
- One implementation per job: do not copy an algorithm into `iso-engine/`.

The other half of the contract (and the guard-rail tests): [/AGENT.md](../../AGENT.md).
