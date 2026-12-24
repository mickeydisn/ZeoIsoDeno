# 3D Building Kits (`/asset-voxel-building-kit/`)

Layer kits for the building graph only. The single buildings of the 3D game are in `asset-voxel-building` (Voxel Building).

The shape of one layer of a building (house, hut, fence, corridor, yard) in 3D: a recipe with its parameters, its own
colours and named sets of colours over them. Each save draws it for the 2D game too, in every set
(`libs/server/building/kit2d.ts`).

How the four building tools work together: `apps/building-config/README.md`.

- Configs: `iso-config/asset-voxel-building-kit/`
- Page: `web/` · ui/colors.ts, ui/shape.ts, ui/kit.ts (settings), ui/stage.ts (the kit on a small building)
- Format and assembly: `libs/engine/generator/building/assemble/`
