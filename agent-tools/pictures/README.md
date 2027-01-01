# pictures: boards, sheets, archive

`D` = `deno run -A --no-lock --no-check --config deno.json agent-tools/pictures`, from the root. Python: `python3 agent-tools/pictures/<file>`
(Pillow). Which one to use: [make-pictures](../skills/make-pictures.md). Pictures of dungeons: [../dungeon/](../dungeon/README.md).

| Command | Does |
|---|---|
| `D/building.ts <building id> <out.png> [seed]` | one building or quarter |
| `D/outposts.ts <out.png>` | the outposts of every people |
| `D/stepBoard.ts <out.png>` | paths on slopes |
| `D/building-config/looks.ts [port] [folder]` | the looks of each building on a sheet, in a browser (page: `sheet.ts`) |
| `D/walkable-decor/build.ts` | **writes** `../notebook/decor/walkable-decor.html`: which decor the player walks over |
| `grid.py <out> <cols> <box> <png>...` | the same box of several pictures side by side |
| `archivePictures.py [--status, --untitled, --page]` | the picture archive (local, never in Git): new pictures of the sessions with their texts, web pages and notes, and its page. Parts: `archive/sessions.py`, `archive/pages.py`, `archive/page.html` |
| `cutIcons.py <sheet.png> <repo> [cols rows ids]` | **writes** the icons of the interface, cut from a painted sheet |
| `banana3/contact.py <dir> <out>`, `banana3/silhouette.py <dir> <json>` | sheets of the banana3 tiles, and which way a row turns |
| `D/voxel-env/exports.ts`, `format.ts`, `mapSwitch.ts [map]` | **write** the Voxel Environment configs in `iso-config/` |
