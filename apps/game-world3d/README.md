# 3D world (`/game-world3d/`)

The game in 3D: walk, harvest, build and run a village. It reads the same worlds
as the 2D apps and plays the rules of `iso-config/game-rules/`.

## Open it
`deno task start`, then `/game-world3d/` (world editor) or `/game-world3d/?jeu`
(the game alone, full window).

## Where things live
- `web/`: the 3D scene (chunks, buildings, plants, effects); `web/game/`: the game interface
- `web/look/`, `libs/3d-web/`: colours, light, sky, seasons, characters
- Rules (pure): `libs/engine/game/`
- `tests/`: `deno test -A`; `essai/`: trials in a real browser (see `essai/README.md`)
- Notes: `.agent/AGENT.md`, `.agent/GAME.md`

## Tools (`tools/`)
- `write-configs.ts`: writes `iso-config/batiments-posables/` from `web/placeableData.ts`
  (a test checks that both stay the same).
- `cut-icons.py`: cuts a sheet of icons on a magenta background into `libs/web/itemIconsData.ts`.
