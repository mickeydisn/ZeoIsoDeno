# Voxel Building (`/asset-voxel-building/`)

Every single building the 3D game draws: view it, change its colours, export it as a 2D iso sheet.
Not to be mixed up with `asset-voxel-building-kit` (3D Building Kits): those are the layer kits of the building graph.

## Open it
`deno task start`, then `/asset-voxel-building/` (`#<id>` opens a building).

## Where things live
- The list: `iso-game/3d/singleBuildings.ts`, made from what the game reads (`PLACEABLES`, the kits, the rules).
- The shapes are code: `libs/engine/generator/voxelBuilding/kits/`. The page shows each recipe's file, it does not edit it.
- Server: `configFiles.ts`, `sources.ts`. Page: `web/`.

Vehicles, boats and decor the game draws the same way are listed in their own groups. Trains' wagons drawn by
other code, tools and characters are not here.
