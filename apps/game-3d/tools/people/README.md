# People of the game, from the Quaternius packs

Source: https://quaternius.com, free standard packs, CC0 1.0 (public domain): *Modular Character Outfits - Fantasy*,
*Universal Base Characters*, *Universal Animation Library*. The packs are not in the repository.

    deno run -A --no-lock apps/game-3d/tools/people/convert.ts <folder of the unpacked packs>

Needs ffmpeg in the PATH. Writes `iso-config/3d-people/` (meshes, clips, textures, licence). We keep the skeleton,
the animations and the base meshes; the build (`shape.ts`), the textures (`textures.ts`) and the added pieces
(`libs/3d/character/people/clothes.ts, tools.ts, gear.ts`) are ours. Both sexes, the trades and the ages are dressed in `libs/3d/character/people/outfit.ts`.

| File | Job |
|---|---|
| `gltf.ts` | reads the packs |
| `mesh.ts` | puts a piece on our skeleton, cuts, joins |
| `shape.ts` | stocky build, baked occlusion |
| `simplify.ts` | three levels of detail |
| `clips.ts` | the library's animations on our skeleton |
| `textures.ts`, `pack.ts` | the written files |

## A man from painted sheets (`sheet/`)

    python -E -P apps/game-3d/tools/people/sheet/build.py <folder of the pictures> [markup.json] [--sheet out.png]

The pictures (`1-rotation.png`: front, left, back, right on a plain grey ground; `2-tete-details.png`: head, fist, axe)
give both the shapes and the paint: the trunk and legs take their widths from the front silhouette and their depths
from the profiles; head, arms and hands follow numbers read on the pictures; the texture looks back at the views each
surface faces. The markup (`heroic.json`) holds those numbers, the lanes and the joints, in pixels: a new sheet of the
same layout needs its own. Writes `iso-config/3d-people/<name>.bin/.json/.webp` (the same bytes from the same
pictures), prints the silhouette overlap of each view and, with `--sheet`, draws the painting beside the mesh. Needs
Pillow and numpy.

| File | Job |
|---|---|
| `pictures.py`, `render.py` | the figure cut from its ground; a small rasterizer |
| `grid.py` | every part is a grid: faces, normals, sections |
| `body.py`, `head.py`, `limbs.py`, `strap.py`, `axe.py`, `man.py` | the shapes |
| `atlas.py`, `paint.py` | where each part lies on the texture, and its paint |
| `skin.py`, `export.py` | joints and weights; the files |

In the game (`libs/3d/character/people/sheet/`) he is the man without a trade and the woodcutter, behind
`PEOPLE_STYLE.sheet`; the gestures are those of the people's skeleton, carried onto his own joints.
