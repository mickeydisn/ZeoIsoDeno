# 3D Render (`/game-world3d/`)

The settings of the 3D render: ground, plants, wind, mist, shadows, occlusion, colours, with a free camera over any map.
It is not the game: the game is `apps/game-3d/`, and it uses the look saved here.

## Open it
`deno task start`, then `/game-world3d/`.

## Where things live
- `web/`: the page (controls on both sides, the scene in the middle)
- `configFiles.ts`: reads and writes `iso-config/3d-render/<name>.json` (`default.json` is the one the game reads)
- `libs/3d/renderConf.ts`: the values, their limits and the check; `iso-game/3d/render.ts`: puts them on the scene
- `iso-game/3d/`: the scene itself, shared with the game

Notes: `.agent/AGENT.md`.
