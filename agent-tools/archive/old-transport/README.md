# Old transport

Not used by the game, kept for a future transport.

| File | What it shows | How to draw it again |
|---|---|---|
| agent-tools/archive/old-transport/models/boats.ts | raft, dugout, merchant ship, barge, paddle steamer, cargo ship, moving parts | add `OLD_BOATS` to `BOAT_PIECES` and `OLD_BOATS_MOVING` to `BOATS_MOVING` (libs/engine/generator/voxelBuilding/kits/boats), then the rows below |
| agent-tools/archive/old-transport/models/plane.ts | small plane (`plane`), bush cargo plane (`cargoPlane`) | `plane` in the `vehicle` kit; `cargoPlane` in apps/game-iso2/tools/isoLife/vehicles.ts |
| agent-tools/archive/old-transport/models/sizes.ts | sizes of the boats and plane on their sheets | used by vehicles.ts |
| agent-tools/archive/old-transport/models/configs/buildings-rows.json | 3D model rows of the boats and plane | back in libs/engine/core/placed/buildings.json |
| models/configs/3d-craft6_*.json | kit configs of the locomotive and wagon blocks | back in iso-config/asset-building-kit |
| images/life_veh_*.png | sheets of the old boats and plane | baked by vehicles.ts |
| images/3d-craft6_*.png | locomotive and wagon blocks | baked from the kit configs |
| agent-tools/archive/old-transport/images/Train.png | first train sheet | picture only |
| images/icon_*.{webp,png} | wagon and locomotive item icons | picture only |

The locomotive and wagon drawing code (`loco6`, `wagon6`) stays in the game, in
libs/engine/generator/voxelBuilding/kits/crafts/age6/works6New.ts: apps/demo-dungeon uses them.
The boats import the hull, mast and sail tools from the game (kits/boats/boatParts.ts), shared with the fishing boat.
