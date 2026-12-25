# Voxel Building (`/asset-voxel-building/`)

The buildings of Iso game 2 and the wave collapse buildings, each with the sheets of the Asset Manager it is drawn
from. Not to be mixed up with `asset-voxel-building-kit` (3D Building Kits): those are the layer kits of the building graph.
Game 3D is not shown here (its own models stay, and it still reads the edits).

## Open it
`deno task start`, then `/asset-voxel-building/` (`#<id>` opens a building; the name of its sheet works too).

## The two kinds
- **Iso game 2 buildings** (one picture each). With a 3D model (marked "3D"): by age or family; the view shows it with the
  look of Iso game 2 (untick for the lit model: stock, working, night), its sheets below. Without (vehicles, bridges,
  rails, belts, ramps, works): drawn by code and baked (`apps/game-3d/tools/isoLife/bake.ts`), the sheet only.
  A few decor models are used by no game and have no sheet group of their own.
- **Wave collapse buildings**, grown by layers: those of Building Config (trade villages of Iso game 2 from the rules'
  `neighbours[].buildings`, the creation mode, the others) and the frozen copy of Iso game (`iso-config/v1`). The grown
  building, then the assets it draws with.

The assets are the Asset Manager's view of a sheet (`libs/web/asset/sheetRows.ts`, styles `libs/web/css/slots.css`),
read only, each row a link to it there. "View" is the zoom of the cells, kept in this browser.
The buttons All / Iso game / Iso game 2 filter the list (`libs/engine/registry/gameUse.ts`).

## Edit
Colour and material of each part, and the numbers the kit already sets, with undo and "Back to the original".
Saved in `iso-config/asset-voxel-building/<id>.json` (no file: the recipe as written), read by the 2D export (`libs/engine/generator/voxelBuilding/placeable/buildingEdits.ts`). Shapes, and drawings that do not go through
`placeable()`, are not editable here.

## Export as 2D IsoAsset
On demand only: one row, 4 columns NE NW SW SE, the game's tile (128 x 64). A 1 x 1 building takes the 192 x 224 cell,
a larger one a larger cell (so it does not go through the Row Composer, whose cells are fixed). Writes
`img/asset-opti/voxel-single/Single_<id>.png` and `iso-config/asset-manager/Single_<id>.json` (label `bld_<id>`).

## Where things live
- The list: `iso-game/3d/singleBuildings.ts`, made from what the game reads (`PLACEABLES`, the kits, the rules).
- The shapes are code: `libs/engine/generator/voxelBuilding/kits/`. The page shows each recipe's file, it does not edit it.
- Server: `configFiles.ts`, `sources.ts`. Page: `web/`.

Characters are in Voxel Rigger, trees and rocks in Voxel Environment.
