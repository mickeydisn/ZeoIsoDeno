# Drawings and kits

## Rules of the job
- Drawings follow the rules' texts and uses, never the reverse (12-28). No rule or balance change.
- One example, approval, then the variants. Show before/after. If a redraw is judged worse, put the old
  one back.
- Four variants asked means four (12-28: too many drawn). One picture per look.
- Keep a written page for the agent who owns the rules (`documents/refonte-ages/kits-age*.html`).

## Variety
- Villages look alike when everything is a fixed block: build bodies tile by tile with real inner corners
  (L, T, U, courtyards), halls joined but not all (12-25, 12-27).
- Two trades sharing a house share the roof cut and nothing else: cover, walls, tower and roof objects
  belong to the trade (`agent-tools/archive/batiments/refonte-kits-2-de-large.md`).
- Objects on a roof must be readable at game size; a roof point shows a worker or a bonus.
- At most 2 blocks joined per side; longer shapes come from L and U.
- Never the same decor 20 times.
- Each age keeps its own style (age 3: industrial, chimneys, storeys, arches). Tipis and domes judged ugly.

## Looks the owner liked or refused
- No big flat bright blue roofs; library dome slate blue. A research building must not read as housing;
  a storehouse must not read as a house.
- Age 4: every trade ends a wing of the glazed halls, none stands alone.
- Ages 5 and 6 share one research quarter: age 5 brick, slate, brass, indigo; age 6 on a foot of the same
  brick, then ivory, glass, copper, cyan light.
- Age 6 homes: tall wide lower floors carry the height, very few small top floors. Balconies, plants,
  round and stepped shapes, light facades liked. Workshops are real buildings with floors showing the
  trade, few lone machines.
- Age 7: more metal, true scale beside people; stylised, must read as the final age.
- Storage: tiles tell kind and age by colour and look like warehouses of their time.
- No fence rings around storage or research (12-25: "super square").
- Monuments: finest building of the quarter, same style, on the whole footprint, seen rising stage by
  stage. Antenna: Eiffel-tower feel, one floor per stage.
- Dungeons must look like dungeons, not houses: tile-cut rooms, ruin detail.
- Creatures: different silhouettes, readable by eye; boss at most twice the player's height.
- Trains: wooden tram style, never OpenTTD-shaped cars; sized to the characters.

## Judged but waiting (2026-12-28, unsure if settled since)
Age 7 knowledge place, annexes, bonuses, harvest, mine and farm blocks; the raised age 7 works.

## Where and state (2026-12-30)
- Growth: `libs/engine/generator/building/grow/` (`quarters/`); drawings: `libs/engine/generator/voxelBuilding/kits/`.
  `apps/building-config` shows quarters, outposts, dungeons; for `grow_*` quarters the graph settings only
  change the drawing (growth is in the research code).
- All ages are drawn and wired, except the age 7 monument pad stages (`research7Apart.ts`). Kit pages: `documents/refonte-ages/kits-age5.html` to `7`.
- Wished, check before starting: quarters on uneven ground (whole levels; a 2-wide path keeps its halves level,
  may differ by 1 elsewhere; one level inside a building; total climb about 6; no stairs; parts may be done);
  player paths reaching into quarters; store groups per port, garden walking.

## Natural scenery (owner approved 2027-01-02)
Trees, rocks, ores, small plants and fields are painted by `libs/engine/asset/isoLife/land/foliage.ts`, never by flat faces:
- Leaves are tufts spread evenly on a few masses and lit by the shape of the mass, not one by one; 6 tones from a cold dark to a warm light.
- A stone has one tone a plane and a pale line on its edges; an ore is one main rock with a vein in it, not scattered pieces.
- Colours only from `libs/engine/asset/pixelPalette.ts` (another one is moved: yellow came out in a green birch). Details on squares of 4 sheet px.
- Snow lies along the boughs, never in balls. The edge takes the colour of the plant, no black outline.
- After a change: `deno run -A --no-lock apps/game-iso2/tools/isoLife/bake.ts trees rocks nature plants`, then `deno run -A iso-game/tools/plantVolumes.ts` (shadows).
