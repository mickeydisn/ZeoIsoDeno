# Voxel Building (`/asset-voxel-building/`)

Editor for the looks of the buildings: each tile type of a layout is drawn from
voxel kits, giving both the 2D sprites and the 3D shapes.

## Open it
`deno task start`, then `/asset-voxel-building/`.

## Where things live
- Kits and looks (data): `iso-config/asset-voxel-building/{kits,looks}/`
- Voxel engine and kit generators (pure): `libs/engine/asset/voxelBuilding/`
- Server: `configFiles.ts`, `libs/server/voxel/`

## Command line tools (`tools/`)
Run with `deno run -A apps/asset-voxel-building/tools/<file>`; each header gives the arguments.

| File | What it does |
|---|---|
| `looks.ts` | creates the starter kits and looks that are missing |
| `themes.ts` | gives each recipe building a look drawn with the kits of its theme |
| `exports.ts` | writes the composer and asset manager configs of the sheets |
| `compare.ts` | comparison board: 2D drawing and 3D drawing of each tile type, 4 turns |

## Reuse it
A new building style is a set of kit and look JSON files. A new kind of shape is
a kit generator in `libs/engine/asset/voxelBuilding/kits/`.
