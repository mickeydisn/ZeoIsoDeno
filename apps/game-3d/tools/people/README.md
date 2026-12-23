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

The pictures (front, left, back, right on a plain grey ground) give the shapes: at each height the width is read on the
front view and the depth on the profiles. The markup (`heroic.json`) holds coarse lanes and joints, in pixels. Writes
`iso-config/3d-people/heroes/` (the same bytes from the same pictures), prints the silhouette overlap of each view and,
with `--sheet`, draws the painting beside the mesh. Needs Pillow and numpy.

Stage: grey volumes only, to be approved. Not yet: paint, skeleton weights, the game.
