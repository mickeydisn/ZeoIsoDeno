# Voxel Environment (`/asset-voxel-env/`)

Editor for trees, rocks and plants built from voxels, and drawn as the 2D
sprite sheets of the game.

## Open it
`deno task start`, then `/asset-voxel-env/`.

## Where things live
- Models and sheets (data): `iso-config/asset-voxel-env/{models,sheets}/`
- Generators and rendering (pure): `libs/engine/asset/voxelEnv/`
- Server: `configFiles.ts`, `libs/server/voxel/`
- Optional 3D preview: `libs/3d-web/voxelEnvThree.ts` (three.js)

## Command line tools (`tools/`)
Run with `deno run -A apps/asset-voxel-env/tools/<file>`; each header gives the arguments.

| File | What it does |
|---|---|
| `format.ts` | rewrites the configs in their stable format and prints their problems |
| `exports.ts` | writes the composer and asset manager configs that carry the sheets to the game |
| `mapSwitch.ts` | switches a map config to the voxel assets (never `default`) |
| `preview.ts` | control picture of the engine: one block in the 4 directions |
| `compare.ts` | comparison board: old asset on the left, voxel asset on the right |

## Reuse it
The engine has no DOM and no `Deno.`: give it a model (JSON), it returns voxels
and pixels. A new tree or rock is a new JSON model, not new code.
