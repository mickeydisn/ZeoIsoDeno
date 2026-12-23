# Voxel Building (`/asset-voxel-building/`)

Every single building the 3D game draws: view it, change its colours, export it as a 2D iso sheet.
Not to be mixed up with `asset-voxel-building-kit` (3D Building Kits): those are the layer kits of the building graph.

## Open it
`deno task start`, then `/asset-voxel-building/` (`#<id>` opens a building).

## Edit
Colour and material of each part, and the numbers the kit already sets, with undo and "Back to the original".
Saved in `iso-config/asset-voxel-building/<id>.json` (no file: the recipe as written), read by the 3D game at its
load and by the 2D export (`libs/engine/generator/voxelBuilding/placeable/buildingEdits.ts`). Shapes, and drawings that do not go through
`placeable()`, are not editable here.

## Export as 2D IsoAsset
On demand only: one row, 4 columns NE NW SW SE, the game's tile (128 x 64). A 1 x 1 building takes the 192 x 224 cell,
a larger one a larger cell (so it does not go through the Row Composer, whose cells are fixed). Writes
`img/asset-opti/voxel-single/Single_<id>.png` and `iso-config/asset-manager/Single_<id>.json` (label `bld_<id>`).

## Where things live
- The list: `iso-game/3d/singleBuildings.ts`, made from what the game reads (`PLACEABLES`, the kits, the rules).
- The shapes are code: `libs/engine/generator/voxelBuilding/kits/`. The page shows each recipe's file, it does not edit it.
- Server: `configFiles.ts`, `sources.ts`. Page: `web/`.

Vehicles, boats and decor the game draws the same way are listed in their own groups. Trains' wagons drawn by
other code, tools and characters are not here.
