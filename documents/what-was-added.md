# What was added

Everything here was added on top of your commit `c19e6a22b`, keeping your split:
pure code in `libs/engine/`, data in `iso-config/`, thin apps in `apps/`.

## New apps and pages
| Mount | What it is | Read |
|---|---|---|
| `/game-3d/` | the game | `apps/game-3d/README.md` |
| `/game-world3d/` | settings of the 3D render | `apps/game-world3d/README.md` |
| `/game-rules/` | editor of the game rules | `apps/game-rules/README.md` |
| `/asset-voxel-env/` | voxel trees, rocks, plants | `apps/asset-voxel-env/README.md` |
| `/generator-building-graph/`, `/asset-voxel-building-kit/`, `/asset-building-kit/`, `/building-config/` | the buildings, one tool per layer of config | `apps/building-config/README.md` |
| `/game-world/` | top view world editor (extended) | `apps/game-world/README.md` |
| `/home/` | docs and big plan pages | `apps/home/README.md` |

## New shared code
- `libs/engine/game/`: the rule engine of the game (no DOM, no `Deno.`), with its tests
- `libs/engine/asset/voxelEnv/`, `voxelBuilding/`: voxel models to sprites
- `libs/engine/generator/building/recipe/`: short recipes compiled into building layouts
- `libs/engine/world/`: top view and view math
- `libs/3d/`: three.js helpers (characters, light, sky, seasons)
- `libs/server/map/`, `voxel/`: code two apps needed

## New data
`iso-config/`: `game-rules/`, `asset-voxel-env/`, `asset-voxel-building-kit/`,
`batiments-posables/`, `generator-building-recipe/`, new map configs.

## Command line tools
`apps/generator-building-graph/tools/`, `apps/generator-map/tools/`, and the `tools/`
folder of each new app. Browser trials: `apps/game-3d/essai/`.

## The 3D and the 2D
The structure rules are in `.agent/cleaner/`. The check:

    deno run --allow-read .agent/cleaner/check-deps.ts

What only the 3D game needs is in `iso-game/3d/`; nothing outside it imports that folder.
