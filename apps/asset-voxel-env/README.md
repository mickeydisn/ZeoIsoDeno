# Voxel Environment (`/asset-voxel-env/`)

Editor for trees, rocks and plants built from voxels, and drawn as the 2D
sprite sheets of the game.

## Open it
`deno task start`, then `/asset-voxel-env/`.

## Which game uses it
The buttons All / Iso game / Iso game 2 / Game 3D filter the list, with counts; each item carries the marks of the
games that use it, and the choice is in the address (`?game=game-iso2`). It is worked out from what each game reads
(`libs/engine/registry/gameUse.ts`, read from disk by `libs/server/asset/gameUse.ts`), never typed by hand.

Iso game 2 also draws trees, rocks, ground, water, canals and relief by code. They are kinds of their own in the menu:
the real sheet is shown with the file that draws it, nothing is edited here (`web/games.ts`, `web/ui/codeSheet.ts`).
Bridges, rails and vehicles are in Voxel Building.

## The menu
Kind (trees, plants, rocks) > archetype > model > its sheets. A sheet is a model
with its own seed and changes. Its box switches it on or off in the game (`"off": true`
in the sheet file). Saving a sheet also updates the configs the game reads.

## Export as 2D IsoAsset
The panel on the right shows the iso sheet of the sheet shown (NE NW SW SE), its name, whether it is not
exported, exported or changed since, and once exported a link to it in the Asset Manager (also in the list).
Shared with Voxel Building: `libs/web/exportPanel.ts` and `@iso-engine/asset/isoExport.ts`.

## Where things live
- Models and sheets (data): `iso-config/asset-voxel-env/{models,sheets}/`
- Generators and rendering (pure): `libs/engine/asset/voxelEnv/`
- Server: `configFiles.ts`, `libs/server/voxel/`
- Optional 3D preview: `libs/3d/voxelEnvThree.ts` (three.js)

## Command line tools (`tools/`)
Run with `deno run -A agent-tools/pictures/voxel-env/<file>`; each header gives the arguments.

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
