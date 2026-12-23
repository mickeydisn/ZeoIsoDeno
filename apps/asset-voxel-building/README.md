# Voxel Building (`/asset-voxel-building/`)

Every single building the 3D game draws: view it, change its colours, export it as a 2D iso sheet.
Not to be mixed up with `asset-voxel-building-kit` (3D Building Kits): those are the layer kits of the building graph.

## Open it
`deno task start`, then `/asset-voxel-building/` (`#<id>` opens a building).

## Edit
Colour and material of each part, and the numbers the kit already sets, with undo and "Back to the original".
Saved in `iso-config/asset-voxel-building/<id>.json` (no file: the recipe as written), read by the 3D game at its
load and by the 2D export (`iso-game/3d/buildingEdits.ts`). Shapes, and drawings that do not go through
`placeable()`, are not editable here.

## Where things live
- The list: `iso-game/3d/singleBuildings.ts`, made from what the game reads (`PLACEABLES`, the kits, the rules).
- The shapes are code: `libs/engine/generator/voxelBuilding/kits/`. The page shows each recipe's file, it does not edit it.
- Server: `configFiles.ts`, `sources.ts`. Page: `web/`.

Vehicles, boats and decor the game draws the same way are listed in their own groups. Trains' wagons drawn by
other code, tools and characters are not here.
