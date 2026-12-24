# Voxel Building (`/asset-voxel-building/`)

The buildings of the three games: view each as its game shows it. The voxel models can be recoloured and exported as a 2D iso sheet.
Not to be mixed up with `asset-voxel-building-kit` (3D Building Kits): those are the layer kits of the building graph.

## Open it
`deno task start`, then `/asset-voxel-building/` (`#<id>` opens a building).

## Which game uses it
The buttons All / Iso game / Iso game 2 / Game 3D filter the list, with counts; each item carries the marks of the
games that use it, and the choice is in the address (`?game=game-iso2`). It is worked out from what each game reads
(`libs/engine/registry/gameUse.ts`, read from disk by `libs/server/asset/gameUse.ts`), never typed by hand.

- Voxel models (Iso game 2 and Game 3D). With Iso game 2 chosen: the model with that game's look, and the real sheet
  it draws from, in 4 directions.
- Vehicles, bridges, rails, roads and works of Iso game 2: their real sheet and the file that draws them. Code, not
  edited here.
- Buildings of Iso game: made of layers, grown here as its map grows them, with the pictures they are made of. They are
  edited in Building Config; Iso game itself keeps a frozen copy (`iso-config/v1`).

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

Vehicles, boats and decor the 3D game draws the same way are listed in their own groups. Its wagons are drawn by other
code and are not here; characters are in Voxel Rigger, trees and rocks in Voxel Environment.
