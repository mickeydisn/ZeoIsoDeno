# Game Rules editor (`/game-rules/`)

Edits the rules of the game (ages, items, recipes, buildings, objectives...) and
shows the production chain and its problems. The rules are data, never code.

## Open it
`deno task start`, then `/game-rules/`.

Every section of a file has a form: the hand-written ones (items, recipes, buildings, researches, settings)
and a generic one for the rest, which reads the shape of the data from all the ages (`web/ui/schema.ts`,
`web/ui/valueEditor.ts`). No raw JSON to type; a new top-level key gets its own section. The editor is in
English, the game content stays in French.

## Links to a row
`/game-rules/#<file>/<section>/<key>` opens that file, section and row (`#age2_hameau/items/plank`; the key is the id,
or `sheet/label` URL-encoded for a harvest rule). `#<file>/<build id>` is the short form for a building.

## Where things live
- Rules (data): `iso-config/game-rules/<name>.json`
- Rule engine (pure): `libs/engine/game/` (format and checks: `rules.ts`, notes: `RULES.md`)
- Page: `web/`; checks said in plain words: `libs/engine/game/rulesProblems.ts`
- API: `libs/server/rules/gameRulesRoutes.ts` (`/game-rules/api/...`, saves are refused when the file changed meanwhile)
- Tests: `tests/`. The robot player: `tools/longRobot.ts` (plays the real rules, step by step)

## Reuse it
One JSON file per age, each with the ages it depends on (`needs`): the engine puts
them together. For another game, write other files in the folder. The replay test keeps a fingerprint (`tests/fixtures/replay.hash`):
when a change of rules moves it on purpose, renew it in the same commit.
