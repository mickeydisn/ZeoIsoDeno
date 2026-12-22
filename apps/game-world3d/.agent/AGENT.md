# 3D Render (`apps/game-world3d/`)

Sets how the 3D world is drawn and shows it with a free camera: pick a map, move the sliders, save the look in
`iso-config/3d-render/`. The game (`apps/game-3d/`) reads `default.json` when it starts. The map's settings can also
be saved as a world of the World app. This page is not the game: no player, no rules.

Read `apps/.agent/app-builder/AGENT.md` first: server pattern, header, shared
helpers and CSS. This file says what is specific to this app and describes the 3D scene (`iso-game/3d/`), which the
game uses too. The game is described in `apps/game-3d/.agent/GAME.md`.

## Run and check

```sh
deno run -A apps/game-world3d/serve.ts   # http://localhost:8091/game-world3d/
deno task start                          # main server, /game-world3d/ on SERVER_PORT
deno check apps/game-world3d/web/main.ts apps/game-world3d/web/worker.ts apps/game-world3d/serve.ts
```

Tests: `deno test -A apps/game-world3d iso-game/3d libs/3d`. After a change to the scene, check it in a browser, with
no error in the console:

- the terrain shows and every chunk loads (status "N chunks");
- "Random" changes it; "Save" (World) makes a world (delete it afterwards: `DELETE /game-world/api/worlds/<name>`);
- for a view change: a click recentres on the tile, zooming out stops at the limit and the grain goes up (status
  "grain 1 case sur N"), the satellite and ground views work;
- for a ground or effect change: the ground modes and each effect, on and off, then "Save render" and "Reload";
- then the game (`/game-3d/`): it shares the scene.

To read the scene from the browser console, add for the test only
`(globalThis as unknown as { __w3d: unknown }).__w3d = scene;` at the end of
`main.ts`, and remove it before leaving.

## Files

| File | Role |
| --- | --- |
| `serve.ts`, `configFiles.ts` | Static routes; `GET /game-world3d/api/state` and `PUT /game-world3d/api/render/:name` (the saved looks). Alone, it also serves the World API (`addWorldRoutes`), which the main server already has |
| `web/index.html` | Header; left: Terrain, Display, Camera, Effects, Inhabitants; right: Render (the look saved for the game) and World (saved worlds) |
| `web/main.ts` | State, controls (`LOOK`: each control and its value in the render config), status line, loading and saving |
| `libs/3d/renderConf.ts`, `iso-game/3d/render.ts` | The render config (values, limits, check) and what puts it on the scene |
| `iso-game/3d/player.ts` | `Player`: the character the user drives (`makeCharacter` of `actors.ts`), keys by physical place (`e.code`: WASD = ZQSD on AZERTY), gravity, jump, highest step, no sea / river / building (`ChunkWorld.groundAt`), first or third person camera, wheel zoom, Walk / Run / Idle / Jump / Fall |
| `iso-game/3d/scene.ts` | `Scene3D`: modes `free` (orbit), `player` (the `Player` drives the camera, orbit off) and `satellite` (orbit from high above the player, `minDistance` locked, Escape back); the full-screen transition (`warp`, CSS `.scene.warping`), the hint over the scene (`.hud`); renderer, camera and orbit, click to recentre, zoom limit and grain, the `ChunkWorld`, the `Effects`, the base slab, the city's buildings and the characters |
| `iso-game/3d/chunks.ts` | `ChunkWorld`: the square window of chunks that follows the view, detail by distance, grain, pool of workers. Per chunk: instanced columns or one surface (flat or natural), the items (see `flora.ts`), ambient occlusion baked in the colours; hidden out of view; `pick` for clicks |
| `iso-game/3d/wallFx.ts` | The patterns and relief of the buildings' materials (hide, bone, rock, bark, wood, thatch, plaster, masonry, tiles...), from the vertex attribute `aFx` (material of the kit's role, `@iso-engine/asset/voxelBuilding/materials.ts`); with no material: bricks on the walls, rows of tiles on the roofs |
| `iso-game/3d/groundFx.ts` | The painted ground in the ground materials' shader: grass, trodden earth, rock on grey or steep ground, roads and water (vertex attribute `aMask` of `chunks.ts`), their relief; colours in `iso-game/3d/look/palette.ts`; the grain (`uGrain`, 0 = off) |
| `libs/3d/look/` | `light.ts`: linear light and film curve for every material (`useFilmLight`, patches three's shader chunks once), the sun and sky colours, `BUMP_GLSL`; `sky.ts`: the sky dome; `grass.ts`: blades of grass round the target when the camera is near |
| `iso-game/3d/mist.ts` | Mist puffs (soft sprites) over the mountain chunks, drifting and breathing (`animateMist` each frame) |
| `iso-game/3d/flora.ts` | `Flora`: the items' 3D models from the Voxel Environment (models and sheets of `iso-config/asset-voxel-env`, read through `/asset-voxel-env/api/state`), 3 seeds per label, an 8-triangle proxy, the colour filter (`cFilter`) in the shader |
| `iso-game/3d/effects.ts` | `Effects`: sun shadows (the shadow box follows the view) and colour grading (post shader + FXAA through `EffectComposer`, only when it is on) |
| `iso-game/3d/cells.ts` | `Cells`: the 5 layers of a region the view needs; `resample` (coarser copy) and `overlay` (centre area over a chunk). Pure, used by the worker too |
| `iso-game/3d/actors.ts` | `Actors`: rigger characters (species, poses, presets of `apps/asset-voxel-rigger`) walking on dry land, one tile high (× size). Each is moved by the iso game's `CityEntity` (`iso-game/world/entity`: wait, random goal ±20 tiles, `PathFactory` path) on a `WalkMap` of the terrain; Walk while moving, a random animation while resting. Shown only here, not saved with the world |
| `iso-game/3d/buildings.ts` | The city's real buildings: `realBuildings` (a city `BuildingMaker`: a building config with a Voxel Building look, picked by weight `1 / size²`, grown at its smallest size from the tile the city chose, roads, other buildings, water and steps over 2 levels blocked, its cells flattened and marked; past 4 s, or when it does not grow, a preview block), `buildingMeshes` (each one's look drawn by `cellsFaces` of `@iso-engine/asset/voxelBuilding`, its colours by its seed, as y-up arrays for the page), `VoxelData` (looks, kits, Voxel Environment models, building configs) |
| `iso-game/3d/city.ts` | `addCity`: the engine's city generator (`@iso-engine/generator/city`: `SimCity` on a `MapStore` + `MapCityWorld`, default city config, preview buildings of 14 tiles) grown from the free tile nearest the centre; writes the new levels, road colours and cleared items back into the region and returns the building number of each tile |
| `web/worker.ts` | Loads `iso-game/3d/worker.ts`. `conf` message: compiles the map once per world. `cells` message: `generateRegion` of one square (chunk, overview or centre area), then `addCity` for the centre area when "Ville au centre" is on |
| `web/styles.css` | Two columns, the scene, the button row, the effects' options |

## Data

It saves the look in `iso-config/3d-render/` (its own API, above). For the maps it uses the World app's API
(`libs/server/world/worldFiles.ts`):

- `GET /game-world/api/state`: the worlds and the files of each
  `iso-config/generator-map/` folder.
- `GET /game-world/api/worlds/:name`: the map files of a saved world ("Mes
  mondes" loads them as a new starting point).
- `PUT /game-world/api/worlds/:name` with `{ mapConfig, description, files }`:
  makes `data/world_data/<name>.db`. `files` (the edited `MapFiles`) was added for
  this app; without it the folder's files are copied. `mapConfig` must still be
  an existing folder.

It writes nothing else in `iso-config/`. In a saved world, only the map files are saved: the window
size, the view, the ground mode, the effects and the city are not.

## How it works

### Terrain

- The terrain comes from the engine, the same as the game:
  `parseMapFiles` → `MapConf` → `generateRegion`
  (`@iso-engine/generator/map/`). Don't write a second generator here.
- The settings shown are `world.seed`, `world.frequencyScale`, `world.waterLvl`
  and `world.mountLvl`. The relief slider is relative to the loaded config:
  `baseFreq * 2 ** -value` (right = bigger shapes).
- `start` makes a new `gen` (a new world): answers of an older one are dropped.

### Chunks and loading (`chunks.ts`)

- The world drawn is a square of `chunks` × `chunks` chunks of `CHUNK` (64)
  units (8, 16 or 32 a side), all drawn. It is a window that follows the view:
  its middle (`ox`, `oy`) is the chunk corner nearest the camera's target
  (`Scene3D.follow` calls `moveTo` each frame). On a move the chunks still
  inside are kept, the others are dropped (`gone`, their answers thrown away),
  and an overview of the new window is asked (`win`).
- Detail by distance, the `mapGridMod` ladder of the iso game's fly menu
  (`apps/game-iso/web/js/menu/sections/flyMenu.ts`): a chunk is drawn with one
  sample every 1, 2, 4, 8, 16 or 32 units (`MODS`). Mod 1 under `detail` units
  from the camera (3D distance), then the mod doubles each time the distance
  doubles. `detail` is fitted each frame (`fitDetail`) so the samples stay
  under the budget of "Détail" (150 000, 300 000 or 600 000); it moves only by
  more than 15 %, so chunks don't flicker. Only mod 1 (at grain 1) is smoothed
  by chunk like the game.
- Loading order: the overview (the window in 128 × 128 samples) gives every
  chunk a first look and the height range; the centre area (192 tiles, step 1,
  with the city, grain 1 only) comes next; then the chunks that want more
  detail, nearest first, one per worker (up to 4). A chunk that went far is
  resampled from its data, with no new request.
- Meshes are rebuilt nearest first, at most 6 ms per frame. three r128 does
  not cull instanced meshes by their instances, so `frustumCulled` is off and
  each chunk is hidden when its box is out of view.

### Grain and zoom

- Grain = flyMenu's `mapGridMod` past the window: one 3D unit = `grain` tiles
  (`GRAINS` 1, 2, 4, 8, 16). Inside `ChunkWorld` every position is in units;
  the requests to the workers are in tiles (× grain) and their answers are
  brought back to units. Heights are divided by the grain too (`setUnit`).
- The zoom stops at `Scene3D.limit` (straight above, the drawn window just
  fills the view), so the view never shows past it. At 97 % of the limit the
  grain doubles, under 30 % it halves (`zoomLimit`), one step per frame.
- At a switch the target, the camera and the heights all shrink (or grow) by
  old / new around unit 0, so the same tile stays under the same pixel
  (measured: < 0.5 tile). The old meshes stay, shrunk (`ghost`), until every
  new chunk is drawn.
- The city and the characters are in tiles: shown at grain 1 only.
- At the coarsest grain (16) the zoom goes to 1.5 × the limit (`FAR_OUT`):
  the world's edge and the sky show there.
- Not past 16: the world's shapes (a few hundred tiles) become smaller than a
  sample and the picture turns to noise (tried up to 128).

### Camera

- A click (not a drag: < 5 px and < 0.5 s) on the ground glides the view there
  in 0.45 s. `ChunkWorld.pick` casts the ray only against the chunks it
  crosses, nearest first; `Scene3D.goTo` moves the target to the hit point,
  its height included, so the rotation turns around the clicked tile, and the
  camera with it (same angle and distance). The window recentres on it.
- Arrow keys move one chunk; right-drag pans; the window follows both.
- "Vue satellite": straight above the window, at 92 % of the limit (the grain
  stays). "Vue du sol": back to grain 1, over tile 0 (the city).
- A slab of earth (`showBase`) lies under the window, a little wider: its edge
  has a border. The haze starts past the window's far edge, wherever the
  camera is.

### Look

- Heights are squeezed so the whole relief (range of the overviews, which only
  grows) is at most `MAX_RELIEF` tiles high at "Hauteur" 1. "Taille des
  montagnes" (× 1 to 6) multiplies, in the view only, the levels over
  `mountLvl`, so the plains stay as they are.
- The engine paints rivers (peak type 1) black; the view paints them blue.
- The default map config is `default-max` (`DEFAULT_CONFIG` in `main.ts`).

### Items (vegetation, rocks)

- An item key is `<label>_<DIR>#<cFilter>` (`items.json` of the map config).
  The label is a row of a Voxel Environment sheet (`iso-config/asset-voxel-env/sheets`):
  its model is generated with the engine's `generateModel` (`@iso-engine/asset/voxelEnv`),
  with the row's seed, seed + 1 and seed + 2 (`SEEDS`), picked by tile: the
  variation of the model's ranges shows in the world. A label with no model
  (an old key) is the old green cone. Nothing of the configs or the lib is changed.
- `DIR` turns the model by quarter turns. `cFilter` (H, S, C, B) is read with
  the iso game's `canvasFilterStrToValue` and applied in the vertex shader the
  same way as the game's `colorVariation` (the instance colour carries the
  filter), so one mesh serves every colour. As in the game, a filter without
  `S` gets the game's default saturation (19 %).
- The hue of a filter turns only the models' turquoise part (leaves, grass,
  rock: hues ~110-230°), not the bark or the petals (the game turns the whole
  sprite, so its trunks go pink).
- Wind: the vertex shader bends each item more the higher the vertex, with a
  phase by place and slow gusts (`uTime`, `uWind`; "Vent dans la végétation").
- Polygons: one instanced mesh per shape and chunk. Full models only on the
  exact chunks nearest the camera while their triangles stay under
  "Détail" × 5 (`FULL_TRIS`); the other chunks of mod ≤ 2 get the proxy (a
  diamond of 8 triangles in the crown and trunk colours); small items
  (under 0.4 level: grass, flowers, pebbles) have no proxy; nothing past mod 2.
  A change of tier redraws only the chunk's items. The status line gives the
  vegetation's triangles.
- "Sol": "Cubes" (instanced columns, from 0 to the top, so no holes between
  details), "Flat" (one surface per chunk, vertices on the samples,
  `flatShading`) or "Naturel" (the same surface, each height a 3 × 3 average,
  smooth normals). The last row and column of a surface read the neighbour
  chunk (`byKey`), so chunks of the same detail join; a skirt with its own
  vertices (shared ones darken the edges) hangs under each edge to hide the
  joins between details. In these modes, and with the occlusion, a chunk's new
  data marks its 8 neighbours dirty.
- Trees (sheet VoxTree) keep their size and stand alone in their tile, as before.
- Each other tile with an item shows 3 to 6 copies (`COPIES_MIN`, `COPIES_MAX` of
  `chunks.ts`), at places, turns, sizes (× 0.75 to 1.25) and seeds drawn from
  the tile's hash, so the same each time; those items are drawn 6× smaller
  (`FLORA_SHRINK` of `flora.ts`; "small" is still judged on the size before it).
  On a surface a copy's height is the bilinear mix of its cell's 4 corners.
  The full-model budget counts 4.5 copies per item (1 per tree).
- Defaults: "Sol" Naturel; every effect on except "Étalonnage".
- "Taille des montagnes" is × 5 by default. It multiplies the levels over
  `mountLvl`, so a map config should put its mountain foot at level
  `mountLvl` (default-max does), or only the peaks grow.
- "Effets", each on/off, its options shown only when on:
  - Vent dans la végétation (on), Brume en montagne (on: 3 puffs over a chunk
    whose samples are at least 25 % over `mountLvl`), Texture du sol (on:
    the grain). Wind and grain are uniforms only, nothing is redrawn.
  - Ombres du soleil: shadow map (1024/2048/4096), sun height and direction.
    The shadow box is centred on the target, as wide as the view (≤ half the
    window). With shadows the sun is stronger (1.05) and the sky weaker (0.45),
    or a shadow barely shows; the default sun comes from the side (135°), not
    from behind the camera, or the shadows fall behind the objects.
  - Occlusion ambiante: baked in the ground's colours (`ChunkWorld.light`):
    higher ground within the reach, in 8 directions at half and full reach,
    darkens a tile. It redraws every chunk, so its sliders act on release.
  - Étalonnage: `GradeShader` (saturation, contrast, warmth, vignette) then
    FXAA. Without it the renderer draws directly (with its own antialiasing).
- Changing the height, the mountains, the ground mode, the occlusion or the
  vegetation redraws every chunk from its data; nothing is generated again.

### City and characters

- The city (about 2 s) and the characters stay on the centre area (tile 0).
  Its tiles are written over the chunks they cover (`overlay`), so far chunks
  show the city's roads too. Toggling the city makes a new world. Buildings
  are real buildings: the looks of `iso-config/asset-voxel-building` (read
  through `/asset-voxel-building/api/state` at start, sent to the workers with
  the map config), grown and drawn in the worker (`buildings.ts`), one mesh
  each, lifted to the top of their level. The ones past the time budget are
  boxes 2 to 4 tiles high (× 1.2). Walls are 20 % higher than the look's
  (`stretchWalls`, `WALL_STRETCH`): heights under the eaves (lowest point of
  the sloped faces reaching the top) are × 1.2, the roof above is only lifted. Characters walk on neither. With default-max:
  41 buildings, 36 real, about 4.5 s and 0.33 M triangles.
- Characters are 0.5 tile high by default (inhabitants and player); the
  player's jump, step and far camera are in character heights, so they are
  doubled (2.4, 1.6, 60) and gravity is 56 heights / s² (28 tiles / s²).
- Standing still, the player plays a random rigger animation every 2 s
  (`IDLE_EVERY`, not Walk, Run, Jump, Fall, Die).
- They stand on the column tops: in "Flat" and "Naturel" they can float or
  sink a little on slopes.

## Rules

- The interface is in French (the other apps are in English).
- `three` and `three/addons/` come from the import map of `deno.json`
  (three r128). Keep the `// @ts-types` comments of `scene.ts`, `chunks.ts`
  and `effects.ts`: without them `deno check` fails.
- The dev machine is Windows: build file paths with `pathFrom`, never from
  `URL.pathname` alone.

## Ideas, not done

Stand the city and the characters on the smoothed surface, merge the far
chunks into fewer meshes, average the samples at big grains (then grains past
16 would show more than noise), raise and lower the ground with the mouse
(would be saved as tile deltas), a water surface, a walk mode, more settings
(biomes, items).
