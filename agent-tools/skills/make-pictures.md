---
name: make-pictures
description: Use to draw a board or a picture from the code, without a browser, so the owner can judge a look.
---
# Make pictures

## When to use / not
- A new or changed drawing the owner must judge: one example first, then wait for approval.
- Not to verify code. Not for hundreds of variants.

## A building
`deno run -A --no-lock --no-check --config deno.json agent-tools/pictures/building.ts <building id> <out.png> [seed]`
draws one building of `iso-config/building-config/` (an unknown id prints the closest ones). Also: the app
`apps/building-config` (on `deno task start`); all the quarters of the mayor's window:
`apps/game-iso2/tools/quarterThumbs.ts` (**writes** them in `apps/game-iso2/web/img/quarters/`).

## Commands (from the root)
| Command (`deno run -A --no-check --config deno.json agent-tools/pictures/...`) | Does | State |
|---|---|---|
| `dungeons.ts <out.png> [seed] [width] [ids]` | dungeons one under the other | tried, 15 s |
| `outposts.ts <out.png> [seed] [peoples]` | outposts of every people | tried, 37 s, 30 MB file |
| `stepBoard.ts <out.png>` | paths on slopes | tried, 1 s |
| `grid.py <out> <cols> <box> <png>...` (python3) | same box of several pictures side by side | tried |
| `dungeonCity.ts <out.png> [seed] [width]` | seven dungeons as a city | not tried |
| `decors-traversables/build.ts` | **writes** `index.html` beside it: each decor of the quarters, "on passe" or "ça bloque" | tried, 15 s |
| `demo-dungeon.ts [ids]` | **writes** `apps/demo-dungeon/web/img/` (shipped) | not tried |
| `building-config/looks.ts [port] [folder]` | 3D looks of buildings (opens a browser) | not tried |

Python (Pillow): `agent-tools/pictures/banana3/contact.py`, `silhouette.py`. Not tried.
Writers, not pictures: `voxel-env/exports.ts`, `format.ts`, `mapSwitch.ts` change `iso-config/`.

## What the player walks over in a quarter
Set by piece, tile by tile, in `pass` of `libs/engine/generator/building/grow/quarters/<quarter>.json` (all quarters:
`_shared.json`; read by `pass.ts`), for the player alone. The ways of the others stay in `libs/engine/game/people/courts.ts`.
After a change, make the page again with `decors-traversables/build.ts`.

## Reads and writes
Reads `iso-config/` and `img/asset-opti/`. Writes the file you name: **always give a path outside the repo**
(`dungeonCity.ts` without one overwrites `apps/quarter-inventory/web/donjons-cite.png`).

## Memory
Looks wanted: `../memory/drawings.md`. Boards already shown: `agent-tools/picture-archive/index.html` (local, [update it](update-picture-archive.md));
`documents/refonte-ages/kits-age*.html`,
`/quarter-inventory/` page. After buildings are redrawn run `deno task lights` (changes shipped light masks).

## Hand back
One picture path (scratchpad) and what it shows.
