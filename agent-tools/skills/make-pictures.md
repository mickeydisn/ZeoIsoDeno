---
name: make-pictures
description: Use to draw a board or a picture from the code, without a browser, so the owner can judge a look.
---
# Make pictures

Use for a new or changed drawing the owner must judge: one example, then wait for approval.
Not to verify code, not for hundreds of variants.

## A building
`deno run -A --no-lock --no-check --config deno.json agent-tools/pictures/building.ts <building id> <out.png> [seed]`
draws one building of `iso-config/building-config/` (an unknown id prints the closest ones). Also the app
`apps/building-config` (on `deno task start`). All quarters of the mayor's window:
`apps/game-iso2/tools/quarterThumbs.ts` (**writes** in `apps/game-iso2/web/img/quarters/`).

## Boards
| Script (`deno run -A --no-check --config deno.json agent-tools/pictures/<script>`) | Does |
|---|---|
| `dungeons.ts <out.png> [seed] [width] [ids]` | dungeons one under the other |
| `dungeonCity.ts <out.png> [seed] [width]` | seven dungeons as a city |
| `outposts.ts <out.png> [seed] [peoples]` | outposts of every people (file of 30 MB) |
| `stepBoard.ts <out.png>` | paths on slopes |
| `walkable-decor/build.ts` | **writes** `notebook/decor/walkable-decor.html`: each decor, "on passe" or "ça bloque" |
| `demo-dungeon.ts [ids]` | **writes** `apps/demo-dungeon/web/img/` (shipped) |
| `building-config/looks.ts [port] [folder]` | 3D looks of buildings (opens a browser) |

Python (Pillow): `python3 agent-tools/pictures/grid.py <out> <cols> <box> <png>...` (same box of several pictures,
side by side); `agent-tools/pictures/banana3/contact.py`, `agent-tools/pictures/banana3/silhouette.py`.
Writers, not pictures: `agent-tools/pictures/voxel-env/` (`exports.ts`, `format.ts`, `mapSwitch.ts` change `iso-config/`).

## What the player walks over in a quarter
Set by piece, tile by tile, in `pass` of `libs/engine/generator/building/grow/quarters/<quarter>.json` (all quarters:
`_shared.json`; read by `pass.ts`), for the player alone; the ways of the others are in
`libs/engine/game/people/courts.ts`. After a change, run `walkable-decor/build.ts` again.

## Traps
- **Always give a path outside the repo** (`dungeonCity.ts` without one overwrites
  `apps/quarter-inventory/web/donjons-cite.png`).
- After buildings are redrawn, run `deno task lights` (changes shipped light masks).

## See also
Looks wanted: [drawings](../memory/drawings.md). Boards already shown: `agent-tools/notebook/picture-archive/index.html`
(local, [update it](update-picture-archive.md)), `documents/refonte-ages/kits-age*.html`, page `/quarter-inventory/`.

## Hand back
One picture path (scratchpad) and what it shows.

## The report page
Only the decor has one: `deno run -A --no-lock --no-check --config deno.json agent-tools/pictures/walkable-decor/build.ts [--notes=<file.md>]`
writes `decor/walkable-decor.html` and renews the index. Your words go in the `--notes` file.
Rules of every report (one page, older one archived, the words of the agent in the violet frame): [notebook](../notebook/skill.md).
