# Game Rules editor (`/game-rules/`)

Edits the rules of the game (ages, items, recipes, buildings, objectives...) and
shows the production chain and its problems. The rules are data, never code.

## Open it
`deno task start`, then `/game-rules/`.

## Where things live
- Rules (data): `iso-config/game-rules/<name>.json`
- Rule engine (pure): `libs/engine/game/` (format and checks: `rules.ts`, notes: `RULES.md`)
- API: `configFiles.ts` (`/game-rules/api/...`, saves are refused when the file changed meanwhile)
- Tests and the robot player: `tests/` (`long_robot.ts` plays the real rules, step by step)

## Reuse it
Write another JSON file for another game: the engine reads items, recipes and
buildings from it. The replay test keeps a fingerprint (`tests/fixtures/replay.hash`):
when a change of rules moves it on purpose, renew it in the same commit.
