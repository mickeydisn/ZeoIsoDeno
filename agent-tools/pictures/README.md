# Pictures and boards

Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/pictures/<command>`. Python files: `python3 agent-tools/pictures/<file>` (Pillow).

| Path | Purpose | Command | State |
|---|---|---|---|
| `building.ts` | one chosen building (an id of `iso-config/building-config/`) | `building.ts <building id> <out.png> [seed]` | works |
| `grid.py` | same box of several pictures, side by side | `grid.py <out> <cols> <box> <png>...` | works |
| `dungeons.ts` | dungeons one under the other | `dungeons.ts <out.png>` | works |
| `dungeonCity.ts` | the seven dungeons as one city (give an out path) | `dungeonCity.ts <out.png>` | not tried |
| `outposts.ts` | outposts of every people | `outposts.ts <out.png>` | works |
| `stepBoard.ts` | board of paths on slopes | `stepBoard.ts <out.png>` | works |
| `demo-dungeon.ts` | pictures of the demo games (writes `apps/demo-dungeon/web/img/`) | `demo-dungeon.ts [ids]` | not tried |
| `voxel-env/exports.ts` | writes configs carrying Voxel Environment sheets to the game | `voxel-env/exports.ts` | not tried |
| `voxel-env/format.ts` | rewrites those configs in stable format | `voxel-env/format.ts` | not tried |
| `voxel-env/mapSwitch.ts` | switches a map to voxel assets (writes iso-config) | `voxel-env/mapSwitch.ts` | not tried |
| `building-config/looks.ts` | looks of buildings on a sheet (browser) | `building-config/looks.ts [port] [folder]` | not tried |
| `banana3/contact.py` | numbered contact sheets of the banana3 tiles | `banana3/contact.py <dir> <out>` | not tried |
| `banana3/silhouette.py` | turn of a sheet row by its silhouette | `banana3/silhouette.py <dir> <json>` | not tried |
| `archivePictures.py` | local picture archive of the project, never committed (`agent-tools/picture-archive/index.html`); adds only new pictures | `python3 agent-tools/pictures/archivePictures.py` | works |
