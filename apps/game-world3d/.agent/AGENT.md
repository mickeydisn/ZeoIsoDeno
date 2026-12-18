# Monde 3D (`apps/game-world3d/`)

Creates a new world: pick a map config, change its seed and world settings, see
the terrain in 3D (three.js), save it as a world of the World app.

Read `apps/.agent/app-builder/AGENT.md` first: server pattern, header, shared
helpers and CSS. This file only says what is specific to this app.

## Run and check

```sh
deno run -A apps/game-world3d/serve.ts   # http://localhost:8091/game-world3d/
deno task start                          # main server, /game-world3d/ on SERVER_PORT
deno check apps/game-world3d/web/main.ts apps/game-world3d/web/worker.ts apps/game-world3d/serve.ts
```

The app has no tests of its own. After a change, check it in a browser: the
terrain shows, "Monde au hasard" changes it, "Enregistrer" makes a world, and
the console has no error. Delete the test world afterwards
(`DELETE /game-world/api/worlds/<name>`).

## Files

| File | Role |
| --- | --- |
| `serve.ts` | Static routes. Alone, it also serves the World API (`addWorldRoutes`), which the main server already has |
| `web/index.html` | Header, left column (Terrain, Vue, Enregistrer, Mes mondes), the 3D scene |
| `web/main.ts` | State, controls, worker requests, loading and saving |
| `web/scene.ts` | `Scene3D`: one instanced column per sample, one cone per item |
| `web/actors.ts` | `Actors`: rigger characters (species, poses, presets of `apps/asset-voxel-rigger`) walking on dry land, one tile high (× size). Each is moved by the iso game's `CityEntity` (`iso-game/world/entity`: wait, random goal ±20 tiles, `PathFactory` path) on a `WalkMap` of the terrain; Walk while moving, a random animation while resting. Shown only here, not saved with the world |
| `web/city.ts` | `addCity`: the engine's city generator (`@iso-engine/generator/city`: `SimCity` on a `MapStore` + `MapCityWorld`, default city config, preview buildings of 14 tiles) grown from the free tile nearest the centre; writes the new levels, road colours and cleared items back into the region and returns the building number of each tile |
| `web/worker.ts` | Runs `generateRegion` off the page's thread, then `addCity` when "Ville au centre" is on and step is 1 |
| `web/styles.css` | Two columns and the scene |

## Data

The app has no config folder and no API of its own. It uses the World app's API
(`apps/game-world/worldFiles.ts`):

- `GET /game-world/api/state`: the worlds and the files of each
  `iso-config/generator-map/` folder.
- `GET /game-world/api/worlds/:name`: the map files of a saved world ("Mes
  mondes" loads them as a new starting point).
- `PUT /game-world/api/worlds/:name` with `{ mapConfig, description, files }`:
  makes `world_data/<name>.db`. `files` (the edited `MapFiles`) was added for
  this app; without it the folder's files are copied. `mapConfig` must still be
  an existing folder.

It never writes in `iso-config/`.

## How it works

- The terrain comes from the engine, the same as the game:
  `parseMapFiles` → `MapConf` → `generateRegion`
  (`@iso-engine/generator/map/`). Don't write a second generator here.
- The settings shown are `world.seed`, `world.frequencyScale`, `world.waterLvl`
  and `world.mountLvl`. The relief slider is relative to the loaded config:
  `baseFreq * 2 ** -value` (right = bigger shapes).
- The shown area is always `SIZE` × `SIZE` samples (192) around `centre`; `step`
  is the number of tiles per sample. Only `step = 1` is smoothed by chunk, so
  only it matches the game exactly.
- One request at a time: a change made while the worker is busy sets `again`,
  and the latest settings are sent when it answers.
- Heights are squeezed so the whole relief is at most `MAX_RELIEF` tiles high at
  "Hauteur" 1. Items are drawn only when `step ≤ 2`.
- Changing the height or the vegetation redraws the last region; it does not
  generate again.
- The city (step 1 only, about 2 s) is shown only here, not saved with the world.
  Buildings are boxes 2 to 4 tiles high; characters do not walk on them.

## Rules

- The interface is in French (the other apps are in English).
- `three` comes from the import map of `deno.json`. Keep the `// @ts-types`
  comments of `scene.ts`: without them `deno check` fails.
- The dev machine is Windows: build file paths with `pathFrom`, never from
  `URL.pathname` alone.

## Ideas, not done

Raise and lower the ground with the mouse (would be saved as tile deltas), a
water surface, a walk mode, more settings (biomes, items).
