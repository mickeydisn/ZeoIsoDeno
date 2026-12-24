/**
 * The feature list of the project: libs/ and iso-game/ module by module, then
 * the apps, the data folders and the tools.
 * Shown by docs.html; also meant to be read as is by a developer or an AI
 * looking for "where is the code that does X".
 *
 * Keep it short: one line per feature, the files to open first in `where`
 * (repo-relative paths). The full file list is not written here: the page
 * gets it from the code (GET /home/api/modules, apps/home/moduleIndex.ts),
 * and shows the folders no module below covers, so a new folder is noticed.
 */

export interface DocFeature {
  name: string;
  what: string;
  /** Files or folders to open first (repo-relative). */
  where: string[];
}

export interface DocModule {
  /** Repo-relative folder; every folder under it belongs to this module unless a deeper module claims it. */
  path: string;
  title: string;
  /** One sentence: what the module is for. */
  role: string;
  /** Its place in the import rules (who it may import). */
  imports?: string;
  features: DocFeature[];
}

export interface DocGroup {
  id: string;
  title: string;
  lead: string;
  modules: DocModule[];
}

/** Rules every module follows (root AGENT.md, .agent/cleaner/SKILL-clean-structure.md). */
export const RULES: { name: string; what: string }[] = [
  {
    name: "One way down",
    what:
      "apps → iso-game → libs/engine. libs/ never imports iso-game/ or apps/; an app never imports another app.",
  },
  {
    name: "libs/engine is pure",
    what:
      "No DOM, no Deno., no game import. Data formats, config checks and every algorithm that makes something (map, city, building, animation) live there, so the editors run the same code as the game.",
  },
  {
    name: "Engine layers",
    what:
      "L0 core < L1 iso, raster < L2 config < L3 asset, map < L4 generator < L5 world. A domain imports only lower layers; game imports only core, registry (the config graph) sits above asset and generator.",
  },
  {
    name: "A generator is a pure function",
    what:
      "(config, seed, readonly view) → list of tile actions, in libs/engine. iso-game only owns the adapter that applies the list.",
  },
  {
    name: "The worker owns the game",
    what:
      "iso-game/ runs in a web worker (except iso-game/3d, which runs in the page of apps/game-3d). The page of apps/game-iso talks to it only through iso-game/protocol/.",
  },
  {
    name: "Guard rails",
    what:
      "deno test -A runs libs/tests/structure_test.ts, libs/engine/tests/no_game_imports_test.ts, iso-game/tests/layers_test.ts and protocol_border_test.ts.",
  },
];

export const DOC_GROUPS: DocGroup[] = [
  // ------------------------------------------------------------------ libs/engine
  {
    id: "engine",
    title: "libs/engine",
    lead:
      "Pure TypeScript shared by the game, the editors and the server (import alias @iso-engine/). No DOM, no Deno, no game code.",
    modules: [
      {
        path: "libs/engine/core",
        title: "Core",
        role: "Small helpers every layer uses.",
        imports: "L0: imports nothing.",
        features: [
          { name: "Seeded random", what: "mulberry32: the same seed gives the same floats. The one RNG of the repo.", where: ["libs/engine/core/rng.ts"] },
          { name: "Noise", what: "Simplex noise for terrain and textures.", where: ["libs/engine/core/simplexNoise.ts"] },
          { name: "Logger", what: "log.info / log.debug with one level switch (debug is silent by default). Use it instead of console.*.", where: ["libs/engine/core/log.ts"] },
          { name: "Colours and numbers", what: "HSL / RGB / hex conversions, clamp, round, lerp for form values.", where: ["libs/engine/core/color.ts", "libs/engine/core/num.ts"] },
          { name: "Paths and names", what: "Clean relative paths, safe file names, natural sort, error text.", where: ["libs/engine/core/path.ts"] },
          { name: "Chunk size", what: "CHUNK_SIZE and axis directions shared by the map and the city simulator.", where: ["libs/engine/core/const.ts"] },
          { name: "JSON, CRC-32, free names", what: "isObject for JSON of unknown shape, CRC-32 of PNG and ZIP, a config name not taken yet.", where: ["libs/engine/core/json.ts", "libs/engine/core/crc32.ts", "libs/engine/core/freeName.ts"] },
          { name: "Compact JSON, drawing pace", what: "JSON that keeps on one line what fits; how often a view is drawn to keep the machine cool.", where: ["libs/engine/core/compactJson.ts", "libs/engine/core/pace.ts"] },
        ],
      },
      {
        path: "libs/engine/iso",
        title: "Iso geometry",
        role: "Isometric projection and shapes: from world coordinates to screen pixels.",
        imports: "L1: imports only engine core.",
        features: [
          { name: "Projector", what: "IsometricProjector: world (x, y, lvl) ↔ screen points, level grid.", where: ["libs/engine/iso/projector.ts"] },
          { name: "Tile outline", what: "The game's tile diamond, the form of an asset row seen in a cell, its outline and masks.", where: ["libs/engine/iso/tileOutline.ts"] },
          { name: "Isomer shapes", what: "Point, Vector, Path, Shape, Color and the Isomer drawer (3D-looking iso primitives).", where: ["libs/engine/iso/isomer.ts", "libs/engine/iso/shape.ts"] },
          { name: "Free camera", what: "The 2D game's camera: follows the player, zooms at the mouse, is dragged, comes back.", where: ["libs/engine/iso/camera.ts"] },
        ],
      },
      {
        path: "libs/engine/raster",
        title: "Raster and PNG",
        role: "RGBA images in memory, without a canvas, so the server renders the same pixels as the browser.",
        imports: "L1: engine core.",
        features: [
          { name: "Raster", what: "RGBA image with draw / blit / affine transforms.", where: ["libs/engine/raster/raster.ts"] },
          { name: "PNG codec", what: "Decode and encode PNG with the platform's (De)CompressionStream.", where: ["libs/engine/raster/png.ts"] },
        ],
      },
      {
        path: "libs/engine/config",
        title: "Config paths and graph",
        role: "Where every config of iso-config/ lives and which config feeds which.",
        imports: "L2: imports nothing.",
        features: [
          { name: "Paths and ports", what: "SERVER_PORT and every iso-config/ folder constant. Browser-safe: the worker imports it.", where: ["libs/engine/config/paths.ts"] },
          { name: "Config domains", what: "The domains of iso-config/ and their upstream / downstream (the pipeline order).", where: ["libs/engine/config/pipeline.ts"] },
          { name: "Config graph", what: "ConfigGraph, the generic graph: who reads which config, upstream and downstream. Its content is built by registry/.", where: ["libs/engine/config/relations.ts"] },
          { name: "Change bus", what: "ConfigBus: publish / subscribe of config changes (server store and web client).", where: ["libs/engine/config/bus.ts", "libs/engine/config/types.ts"] },
        ],
      },
      {
        path: "libs/engine/registry",
        title: "Config registry",
        role: "What each config domain reads, built from what the configs say.",
        imports: "Engine core, config, asset, asset/composer, asset/voxelBuilding, generator/building.",
        features: [
          { name: "Project config graph", what: "configGraph(entries): the graph of iso-config/ (sheet editor → composer → manager → map and building → city), for the pipeline and the UIs.", where: ["libs/engine/registry/configGraph.ts"] },
          { name: "Which game uses what", what: "The three games and, read from their rules, sheets, maps and figures, which of them uses each asset; the code sheets of Iso game 2.", where: ["libs/engine/registry/games.ts", "libs/engine/registry/gameUse.ts", "libs/engine/registry/lifeSheets.ts"] },
        ],
      },
      {
        path: "libs/engine/asset",
        title: "Assets: sheets and labels",
        role: "The sprite sheet formats the asset tools write and the game reads.",
        imports: "L3: engine core, config.",
        features: [
          { name: "Sheet config", what: "Asset groups, cell layout, image types; asset labels (itemAsset, assetLabelsOf).", where: ["libs/engine/asset/sheetConfig.ts", "libs/engine/asset/assetLabel.ts"] },
          { name: "Colour suffix", what: "Parse / format / apply the colour modifier of an asset key (wallBlock_NE#H4_S20…).", where: ["libs/engine/asset/sufix.ts"] },
          { name: "Placement", what: "Where the game draws an asset cell over its tile (offsets, steps).", where: ["libs/engine/iso/placement.ts"] },
          { name: "_fixed sheets and anim folders", what: "Naming rules between the Sheet Editor, the Row Composer and the anim exports.", where: ["libs/engine/asset/fixedSheet.ts", "libs/engine/asset/animFolder.ts"] },
          { name: "Iso game 2 pictures drawn by code", what: "Ground, plants, people, beasts, vehicles, tracks, bridges, canals, slopes, viaduct and their scale beside a person.", where: ["libs/engine/asset/isoLife/"] },
        ],
      },
      {
        path: "libs/engine/asset/sheet",
        title: "Sheet Editor model",
        role: "Cell modifiers (move, scale, flip, colour) and the render to <name>_fixed.png.",
        imports: "Engine core, config, iso, raster, asset, asset/tileIso.",
        features: [
          { name: "Modifiers", what: "Sheet / row / cell modifier levels and how they combine; config format.", where: ["libs/engine/asset/sheet/model.ts"] },
          { name: "Render", what: "Pure render of the fixed sheet (Raster), colour adjustment of pixels.", where: ["libs/engine/asset/sheet/render.ts", "libs/engine/asset/sheet/pixels.ts"] },
          { name: "Rename a sheet", what: "Rename a source sheet and every config that names it.", where: ["libs/engine/asset/sheet/rename.ts"] },
        ],
      },
      {
        path: "libs/engine/asset/composer",
        title: "Row Composer model",
        role: "Cut images into 224 px rows, group them, export PNG sheets.",
        imports: "Engine core, config, raster, asset, asset/tileIso.",
        features: [
          { name: "State and config", what: "Composer state, normalization, conf-composer.json format.", where: ["libs/engine/asset/composer/config.ts", "libs/engine/asset/composer/types.ts"] },
          { name: "Layouts", what: "Sheet layouts shared with the Asset Manager and the game (default, anim…).", where: ["libs/engine/asset/composer/layout.ts"] },
          { name: "Groups", what: "Add / rename / move / reorder groups with typed edit errors.", where: ["libs/engine/asset/composer/groups.ts"] },
          { name: "Export", what: "Which PNG each group gives and its pixels; only changed jobs are rebuilt.", where: ["libs/engine/asset/composer/export.ts"] },
        ],
      },
      {
        path: "libs/engine/asset/manager",
        title: "Asset Manager model",
        role: "Pure functions over the sheets and the asset configs being edited.",
        imports: "Engine core, config, asset.",
        features: [
          { name: "Model", what: "Entries from files, dirty / saved / revert, labels, slots.", where: ["libs/engine/asset/manager/model.ts"] },
        ],
      },
      {
        path: "libs/engine/asset/tileIso",
        title: "Tile iso",
        role: "The iso tile guide of the asset tools: forms, masks, auto fit, derived rows.",
        imports: "Engine core, config, iso, asset.",
        features: [
          { name: "Tile iso config", what: "Cell geometry, form kinds, sloped forms, mask modes: everything to tune.", where: ["libs/engine/asset/tileIso/tileIsoConfig.ts", "libs/engine/asset/tileIso/model.ts"] },
          { name: "Auto fit", what: "Find the pixels of a cell and the scale / shift that put them on the form.", where: ["libs/engine/asset/tileIso/fit.ts"] },
          { name: "Derived rows", what: "Rows built from another row's cells (turns, mirrors).", where: ["libs/engine/asset/tileIso/derive.ts"] },
        ],
      },
      {
        path: "libs/engine/asset/voxelEnv",
        title: "Voxel Environment",
        role: "Procedural trees, rocks and plants: a model + a seed → a mesh → 4-direction sprite cells.",
        imports: "Engine core, config, raster, asset, asset/tileIso.",
        features: [
          { name: "Generate a model", what: "Entry point: model + seed → primitives and mesh.", where: ["libs/engine/asset/voxelEnv/generate.ts"] },
          { name: "Archetypes", what: "One generator per family: trees (pine, broadleaf, palm, cactus), rocks, plants.", where: ["libs/engine/asset/voxelEnv/archetypes.ts", "libs/engine/asset/voxelEnv/generators/"] },
          { name: "Parameters", what: "Values or ranges drawn by a seed, one sub-RNG per sub-system.", where: ["libs/engine/asset/voxelEnv/params.ts", "libs/engine/asset/voxelEnv/fields.ts"] },
          { name: "Mesh and render", what: "Primitives → faces → styled mesh → software rasteriser into 192×224 cells.", where: ["libs/engine/asset/voxelEnv/primitives.ts", "libs/engine/asset/voxelEnv/stylize.ts", "libs/engine/asset/voxelEnv/render.ts"] },
          { name: "Sheets and export", what: "Sheet config → PNG, and the composer / asset configs that carry it to the game.", where: ["libs/engine/asset/voxelEnv/sheet.ts", "libs/engine/asset/voxelEnv/exports.ts"] },
          { name: "Config files", what: "Check and format models and sheets; switch a map's flora to voxel assets.", where: ["libs/engine/asset/voxelEnv/conf.ts", "libs/engine/asset/voxelEnv/mapSwitch.ts"] },
        ],
      },
      {
        path: "libs/engine/generator/voxelBuilding",
        title: "Voxel Building",
        role: "3D buildings: a kit per layer of a building config, rendered into sprite sheets.",
        imports: "Engine core, config, raster, asset/voxelEnv, generator/building.",
        features: [
          { name: "Kits", what: "One archetype per kit: house, fence, corridor, yard, hut, camp (and camp_dessin), hameau with its monuments. What each draws.", where: ["libs/engine/generator/voxelBuilding/archetypes.ts", "libs/engine/generator/voxelBuilding/kits/"] },
          { name: "Tile shape", what: "A tile's edges → which sides get a wall, door or opening.", where: ["libs/engine/generator/voxelBuilding/edges.ts"] },
          { name: "Generate", what: "A look + its building + its kits → the tiles in 3D, the whole building.", where: ["libs/engine/generator/voxelBuilding/generate.ts", "libs/engine/generator/voxelBuilding/building.ts"] },
          { name: "Sheet and export", what: "One row per tile type / variant / level slice; the configs that bring it to the game.", where: ["libs/engine/generator/voxelBuilding/sheet.ts", "libs/engine/generator/voxelBuilding/relations.ts"] },
          { name: "Colours and heights", what: "Named sets of colours over a kit; heights read from the 2D drawing.", where: ["libs/engine/generator/voxelBuilding/conf.ts", "libs/engine/generator/voxelBuilding/storeys.ts"] },
          { name: "Materials", what: "What the colour roles of a kit are made of; the 3D world draws the patterns, the 2D sheets ignore them.", where: ["libs/engine/generator/voxelBuilding/materials.ts"] },
          { name: "Kits of the later ages", what: "Town, stone city, caravans and sea, then industry, railway, signal and today; their shared parts and colours.", where: ["libs/engine/generator/voxelBuilding/kits/bourg.ts", "libs/engine/generator/voxelBuilding/kits/ages.ts", "libs/engine/generator/voxelBuilding/kits/industry.ts", "libs/engine/generator/voxelBuilding/kits/railway.ts", "libs/engine/generator/voxelBuilding/kits/signal.ts", "libs/engine/generator/voxelBuilding/kits/today.ts", "libs/engine/generator/voxelBuilding/kits/worksParts.ts", "libs/engine/generator/voxelBuilding/kits/worksPalette.ts"] },
          { name: "Worked kits", what: "One building, one silhouette, one giant tool: forged*.ts hold the builders (rng, fill), the kit of the age (hameau, bourg, caravans, industry, railway, signal, today...) names them in its pieces. Craft houses (Carriers, Makers), works (Workshops, ModernShops, Rails, Power, Space, Roads, Words, Sky) and shared solids (Parts, CraftParts, Round).", where: ["libs/engine/generator/voxelBuilding/kits/forgedParts.ts", "libs/engine/generator/voxelBuilding/kits/forgedCraftParts.ts", "libs/engine/generator/voxelBuilding/kits/forgedRound.ts", "libs/engine/generator/voxelBuilding/kits/forgedCarriers.ts", "libs/engine/generator/voxelBuilding/kits/forgedMakers.ts", "libs/engine/generator/voxelBuilding/kits/forgedWorkshops.ts", "libs/engine/generator/voxelBuilding/kits/forgedModernShops.ts", "libs/engine/generator/voxelBuilding/kits/forgedRails.ts", "libs/engine/generator/voxelBuilding/kits/forgedPower.ts", "libs/engine/generator/voxelBuilding/kits/forgedSpace.ts", "libs/engine/generator/voxelBuilding/kits/forgedRoads.ts", "libs/engine/generator/voxelBuilding/kits/forgedWords.ts", "libs/engine/generator/voxelBuilding/kits/forgedSky.ts"] },
          { name: "Town kit", what: "Small things of a settlement (well, stall, fence, gate, scarecrow, quay, net, crane, port loads); drawn by the towns of apps/game-3d. A new one is a function added to PIECES in town.ts.", where: ["libs/engine/generator/voxelBuilding/kits/town.ts"] },
          { name: "Moving things and rocket", what: "Vehicles of one cell, moving parts of machines, the rocket and its launch pad.", where: ["libs/engine/generator/voxelBuilding/kits/vehicles.ts", "libs/engine/generator/voxelBuilding/kits/worksMoving.ts", "libs/engine/generator/voxelBuilding/kits/todaySpace.ts"] },
          { name: "Models the rules do not name", what: "Street furniture and the rocket on its pad, which the 3D game draws by itself.", where: ["libs/engine/generator/voxelBuilding/placeable/drawnApart.ts"] },
        ],
      },
      {
        path: "libs/engine/map",
        title: "Map model",
        role: "The shared map: tiles in chunks, where terrain comes from, and how changes are saved.",
        imports: "L3: engine core.",
        features: [
          { name: "Tiles and chunks", what: "Tile, Chunk and MapStore (getTile creates a chunk; getTileNoGen does not).", where: ["libs/engine/map/tile.ts", "libs/engine/map/chunk.ts", "libs/engine/map/store.ts"] },
          { name: "Terrain source", what: "ChunkSource, the contract of where terrain comes from, with the flat, bounded and test maps (the generated one is in generator/map).", where: ["libs/engine/map/source.ts"] },
          { name: "Deltas and sync", what: "Tile diffs, and the sync that sends changed chunks to the server.", where: ["libs/engine/map/tileDelta.ts", "libs/engine/map/sync.ts"] },
          { name: "Shared types", what: "Tile info, items box, action fields: plain data read by game, editors and protocol.", where: ["libs/engine/map/types.ts"] },
          { name: "Try on a copy", what: "A copy of a map to try things on: the original chunks are not changed.", where: ["libs/engine/map/copyStore.ts"] },
        ],
      },
      {
        path: "libs/engine/game",
        title: "Game rules",
        role: "The rules of the game as pure functions: (state, action, rules) gives a new state and events. The numbers are in iso-config/game-rules.",
        imports: "Engine core only.",
        features: [
          { name: "Rules file", what: "checkRules / formatRules: the rules JSON checked, repaired and written in a stable text.", where: ["libs/engine/game/rules.ts", "libs/engine/game/types.ts"] },
          { name: "State and reducer", what: "newGame and reduce(state, action, rules): harvest, craft queue, place, work, path, research, deposit, take, tick. Pure, seeded, never changes the old state.", where: ["libs/engine/game/state.ts", "libs/engine/game/inventory.ts"] },
          { name: "Camp graph and citizens", what: "Buildings linked by path tiles; citizens arrive, take a post, pick, carry and drop; each one says why it does not work.", where: ["libs/engine/game/graph.ts", "libs/engine/game/workers.ts"] },
          { name: "Objectives and flows", what: "Three lines of objectives read from the state; per-minute made / used / stock and the blocking link of every item and building.", where: ["libs/engine/game/objectives.ts", "libs/engine/game/flows.ts", "libs/engine/game/stats.ts"] },
          { name: "Save", what: "serialize / parse: a damaged save is repaired and every repair is listed; MIGRATIONS keeps old versions readable.", where: ["libs/engine/game/save.ts"] },
          { name: "One file per age", what: "Each phase holds what it adds and names the phases it needs; merged and checked with only those.", where: ["libs/engine/game/phases.ts", "libs/engine/game/RULES.md"] },
          { name: "Jobs, workshops and porters", what: "Which job a citizen takes, workshops turning inputs into outputs, the carriers of a relay.", where: ["libs/engine/game/jobs.ts", "libs/engine/game/workshops.ts", "libs/engine/game/porters.ts"] },
          { name: "Sites and settings", what: "Work on a building site by the player or a citizen; per-building settings (crew, priority, off, accepted items).", where: ["libs/engine/game/building.ts", "libs/engine/game/conf.ts"] },
          { name: "Food and planting", what: "Cut plants growing back, wild game computed from the seed, nurseries.", where: ["libs/engine/game/nourriture.ts"] },
          { name: "Clock and seasons", what: "Hour and season worked out from the game time alone.", where: ["libs/engine/game/clock.ts"] },
          { name: "Production chain", what: "Who makes what, per minute, raw cost and balance warnings, from the rules only (used by the rules editor).", where: ["libs/engine/game/chain.ts"] },
          { name: "Static analysis", what: "What can be had age by age, unused or unobtainable items, goals and tutorial checked, from the rules only (deno task rules:analyze).", where: ["libs/engine/game/rulesAnalysis/mod.ts", "libs/engine/game/rulesAnalysis/cli.ts"] },
          { name: "Power and belts", what: "Steam and electric grids, fuel; belts that move pieces between buildings without citizens.", where: ["libs/engine/game/power.ts", "libs/engine/game/belts.ts", "libs/engine/game/rulesMachines.ts", "libs/engine/game/saveMachines.ts"] },
          { name: "Underground belts, sorting arm, electric locomotive", what: "A belt goes under what it is dragged straight across; settings copied from a building to another; the Alt detail view; a locomotive with no coal on electric rail.", where: ["libs/engine/game/tunnels.ts", "libs/web/gameUi/build/copyConf.ts", "libs/web/gameUi/play/detailView.ts", "libs/engine/game/trains.ts", "libs/engine/generator/voxelBuilding/kits/trainElectric.ts"] },
          { name: "Traffic, upgrade, robot relays", what: "Crowded paths slow carriers and walked tiles become trails; upgrade or reconvert a building; relays run by robots.", where: ["libs/engine/game/traffic.ts", "libs/engine/game/upgrade.ts", "libs/engine/game/robots.ts"] },
          { name: "Paths and fields of distance", what: "Draw and erase paths of each kind, their pace and bill; distance fields the citizens walk.", where: ["libs/engine/game/paths.ts", "libs/engine/game/roads.ts", "libs/engine/game/field.ts", "libs/engine/game/walking.ts"] },
          { name: "Research", what: "The running research, its queue, automatic milestones.", where: ["libs/engine/game/research.ts", "libs/engine/game/milestones.ts"] },
          { name: "Meals and needs", what: "What the village eats; food, sleep and warmth slow the work.", where: ["libs/engine/game/meals.ts", "libs/engine/game/needs.ts"] },
          { name: "Weather, night, difficulty", what: "Weather from seed and time, night work out of light, difficulty levels.", where: ["libs/engine/game/weather.ts", "libs/engine/game/light.ts", "libs/engine/game/difficulty.ts"] },
          { name: "Builders and prefabs", what: "Ghost sites that builders supply and build; prefabs and saved quarter plans.", where: ["libs/engine/game/builders.ts", "libs/engine/game/blueprint.ts"] },
          { name: "Assistant, far crowds, trades", what: "Suggests up to 3 builds; far workers computed by rate; the trade of a citizen (its look).", where: ["libs/engine/game/assistant.ts", "libs/engine/game/far.ts", "libs/engine/game/trades.ts"] },
          { name: "Capsule orders", what: "Take, drop or refuse an order of the capsule.", where: ["libs/engine/game/orderActions.ts"] },
          { name: "Starting skill, craft levels", what: "The skill chosen for a new game; how many biomes an item asks for.", where: ["libs/engine/game/skills.ts", "libs/engine/game/biomeTiers.ts"] },
          { name: "Rules file parts", what: "Value readers, whole-file checks, default settings and the stable writing, beside rules.ts.", where: ["libs/engine/game/rulesReader.ts", "libs/engine/game/rulesChecks.ts", "libs/engine/game/rulesDefaults.ts", "libs/engine/game/rulesFormat.ts"] },
          { name: "Envoyer du monde", what: "The jobless leave for a neighbour village with food; it grows and sends goods (CITY.md).", where: ["libs/engine/game/settlers.ts", "libs/web/gameUi/build/sendPeople.ts", "apps/game-3d/web/villageView.ts", "libs/engine/game/roadTrips.ts", "libs/engine/game/street.ts", "apps/game-rules/tools/villages.ts"] },
          { name: "World systems", what: "Fog, parts and relics, neighbour villages, second towns; entry points and save.", where: ["libs/engine/game/world.ts", "libs/engine/game/fog.ts", "libs/engine/game/parts.ts", "libs/engine/game/neighbours.ts", "libs/engine/game/towns.ts", "libs/engine/game/worldRules.ts", "libs/engine/game/worldSave.ts", "libs/engine/game/worldTypes.ts"] },
          { name: "The place beside", what: "freeSpot: when the ground under the mouse refuses a building, the nearest place the rules accept (gameView.ts). A new refusal that moving can solve goes in GROUND_REFUSALS.", where: ["libs/engine/game/freeSpot.ts"] },
          { name: "Year of a field", what: "cropStage: bare, sprout, green, ripe, stubble, from the game time alone (nothing saved); the town fields are drawn from it.", where: ["libs/engine/game/crops.ts"] },
          { name: "Ending and book", what: "The launch pad, the countdown, sources of every need, pages of the book of the civilisation.", where: ["libs/engine/game/ending.ts", "libs/engine/game/origin.ts", "libs/engine/game/book.ts", "libs/engine/game/stock.ts"] },
          { name: "Planets", what: "After the launch: travel, cargo flights, one world played and the others frozen.", where: ["libs/engine/game/planets.ts", "libs/engine/game/planetRules.ts"] },
          { name: "Life systems: rules and save", what: "Types, checks and save fields of the life systems.", where: ["libs/engine/game/lifeTypes.ts", "libs/engine/game/lifeRules.ts", "libs/engine/game/lifeSave.ts"] },
          { name: "Reducer internals", what: "The private copy of the state a step works on, shared checks, citizens read back from a save.", where: ["libs/engine/game/ctx.ts", "libs/engine/game/clone.ts", "libs/engine/game/common.ts", "libs/engine/game/saveCitizens.ts"] },
          { name: "Graded land", what: "Game version 2: paths on whole steps, rails on one ramp, flat plots under buildings and towns, with the reasons of a refusal.", where: ["libs/engine/game/grade.ts", "libs/engine/game/plot.ts"] },
          { name: "Canals, high bridges and boat ways", what: "A canal dug from water; the way of a boat, stopped by a low bridge and passing under a high one.", where: ["libs/engine/game/canal.ts", "libs/engine/game/waterway.ts"] },
        ],
      },
      {
        path: "libs/engine/map/actions",
        title: "Tile actions",
        role: "Every map edit as serializable data: actions, shapes, structures and the cmd builder.",
        imports: "Engine core, map.",
        features: [
          { name: "Action registry", what: "One line per action; a typed cmd.<name> is generated from it.", where: ["libs/engine/map/actions/actions/registry.ts", "libs/engine/map/actions/builder/cmd.ts"] },
          { name: "Action families", what: "lvl (raise, flatten, ramp, smooth), color (paint, noise, gradient), item, block (blocked, frise, clear).", where: ["libs/engine/map/actions/actions/"] },
          { name: "Shapes and lines", what: "withShape (square, diamond, circle) and withLine (Bresenham) turn a one-tile action into a brush.", where: ["libs/engine/map/actions/utils/withShape.ts", "libs/engine/map/actions/utils/geometry.ts"] },
          { name: "Structures", what: "Crater, oasis, maze, temple, mine, spawn…: functions returning tile actions at (x, y).", where: ["libs/engine/map/actions/structures/registry.ts"] },
          { name: "Builders", what: "Typed asset keys, compass helpers, TileCommandBuilder for action scripts.", where: ["libs/engine/map/actions/builder/", "libs/engine/map/actions/utils/compass.ts"] },
          { name: "Apply", what: "MapActions runs a list of tile actions on a MapStore.", where: ["libs/engine/map/actions/mapActions.ts"] },
        ],
      },
      {
        path: "libs/engine/generator/map",
        title: "Map generator",
        role: "The terrain generator of the game, driven by a map config (noise, relief, biomes, items).",
        imports: "L4: engine core, config, asset, map.",
        features: [
          { name: "Generate", what: "Compile a config, then noise, relief curves and tiles grids.", where: ["libs/engine/generator/map/generate.ts"] },
          { name: "Config", what: "Defaults, field specs (labels, ranges, hints), checks, stable JSON format.", where: ["libs/engine/generator/map/conf.ts", "libs/engine/generator/map/types.ts"] },
          { name: "Biomes and items", what: "Default biomes and flora; items as placement rules.", where: ["libs/engine/generator/map/defaults/", "libs/engine/generator/map/items.ts"] },
          { name: "Layers and paint", what: "The construction steps a map view can show, and their colours.", where: ["libs/engine/generator/map/layers.ts", "libs/engine/generator/map/paint.ts", "libs/engine/generator/map/view.ts"] },
          { name: "Terrain source", what: "GeneratorSource: the generated map for one tile or one chunk of a MapStore.", where: ["libs/engine/generator/map/source.ts"] },
          { name: "Ore deposits", what: "Patches of ore scattered from the seed, by biome and distance to the camp.", where: ["libs/engine/generator/map/deposits.ts", "libs/engine/generator/map/RULES.md"] },
        ],
      },
      {
        path: "libs/engine/generator/building",
        title: "Building generator",
        role: "Grows a building layout from a config of layers, edge labels and tiles (a constraint solver), then places it on the map.",
        imports: "L4: engine core, asset, map, map/actions.",
        features: [
          { name: "Layout generator", what: "Grow phases then close phases on an infinite grid; trace for replay.", where: ["libs/engine/generator/building/generate/generator.ts", "libs/engine/generator/building/generate/"] },
          { name: "Solver", what: "Places a face and propagates; a contradiction replays the journal backwards; local repair.", where: ["libs/engine/generator/building/generate/solver.ts", "libs/engine/generator/building/generate/repair.ts"] },
          { name: "Place on the map", what: "Runs the solver against the map's blocked cells and returns tile actions.", where: ["libs/engine/generator/building/place.ts"] },
          { name: "Config editing", what: "Normalize, format, mutate, rename / import layers, graph checks.", where: ["libs/engine/generator/building/config/"] },
          { name: "Recipes", what: "Short layout descriptions (modules, axes, rules) compiled to a full config; audit and catalogue.", where: ["libs/engine/generator/building/recipe/compile.ts", "libs/engine/generator/building/recipe/"] },
          { name: "Graph + kits = building", what: "The layers of config of a building (graph, 2D and 3D kits, building) put together; which layers are in 3D; a 3D kit drawn in 2D; a whole building taken apart.", where: ["libs/engine/generator/building/assemble/library.ts", "libs/engine/generator/building/assemble/assemble.ts", "libs/engine/generator/building/assemble/pieces.ts", "libs/engine/generator/building/assemble/kit2d.ts", "libs/engine/generator/building/assemble/split.ts"] },
          { name: "Drawing and checks", what: "Which assets each tile draws, variant pick, health over many seeds, asset usage.", where: ["libs/engine/generator/building/assets/"] },
        ],
      },
      {
        path: "libs/engine/generator/city",
        title: "City generator",
        role: "Roads and buildings of a city on the shared map: the same code in the game and the City editor.",
        imports: "L4: engine core, config, map, map/actions, generator/map.",
        features: [
          { name: "Simulation", what: "map config + region + city config + start → every step and its stats.", where: ["libs/engine/generator/city/sim/run.ts", "libs/engine/generator/city/sim/city.ts"] },
          { name: "Paths and graph", what: "Best-first path search, node graph of the city.", where: ["libs/engine/generator/city/sim/path.ts", "libs/engine/generator/city/sim/graph.ts"] },
          { name: "On the map", what: "MapCityWorld: the city reads a MapStore and writes with MapActions.", where: ["libs/engine/generator/city/mapWorld.ts"] },
          { name: "Config", what: "City config format, defaults and edits.", where: ["libs/engine/generator/city/conf.ts", "libs/engine/generator/city/model.ts"] },
          { name: "Plan", what: "planCity runs the simulation on a copy of the map and lists what it did; the game draws the plan.", where: ["libs/engine/generator/city/plan.ts"] },
          { name: "Districts", what: "Equal slices of the circle round the start.", where: ["libs/engine/generator/city/sim/districts.ts"] },
        ],
      },
      {
        path: "libs/engine/generator/anim",
        title: "Animation variants",
        role: "New character variants from reference animation sheets, by maths only (segment, recolour, restyle).",
        imports: "L4: engine core, config.",
        features: [
          { name: "Segment", what: "Find the body parts of every cell of a sheet.", where: ["libs/engine/generator/anim/segment.ts"] },
          { name: "Clean and palette", what: "Denoise a reference sheet; k-means palette in OKLab.", where: ["libs/engine/generator/anim/clean.ts", "libs/engine/generator/anim/palette.ts", "libs/engine/generator/anim/color.ts"] },
          { name: "Render a variant", what: "Recolour, move, hide parts, then pixelate / posterize / outline.", where: ["libs/engine/generator/anim/render.ts", "libs/engine/generator/anim/tidy.ts"] },
          { name: "Variant model", what: "Defaults and checks of a stored variant.", where: ["libs/engine/generator/anim/model.ts", "libs/engine/generator/anim/types.ts"] },
        ],
      },
      {
        path: "libs/engine/saves",
        title: "Save files",
        role: "A saved game as a file of the project (iso-saves/): its shape, checks, fingerprint and text.",
        imports: "L4: engine core, game.",
        features: [
          { name: "Format and checks", what: "Auto and named saves, the check of a content by the game's parse, the text written for Git.", where: ["libs/engine/saves/format.ts", "libs/engine/saves/check.ts", "libs/engine/saves/text.ts"] },
        ],
      },
      {
        path: "libs/engine/world",
        title: "Saved worlds",
        role: "A world = a map config + the tiles the game changed. Names, metadata and the map API shapes.",
        imports: "L5: engine config, map, generator/map.",
        features: [
          { name: "World model", what: "Valid names, meta table, saved deltas, chunk ranges.", where: ["libs/engine/world/model.ts", "libs/engine/world/types.ts"] },
          { name: "Map API", what: "Routes and bodies shared by the map sync client and the server.", where: ["libs/engine/world/api.ts", "libs/engine/world/const.ts"] },
          { name: "Top-down view", what: "Area limits, packed tiles and the changed-tile rule of the engine's world view.", where: ["libs/engine/world/view.ts"] },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ libs/web, server, 3d
  {
    id: "web",
    title: "libs/web, libs/server, libs/3d",
    lead:
      "Shared code of the apps: browser helpers and CSS, Deno server helpers, three.js helpers. The game worker does not use them.",
    modules: [
      {
        path: "libs/web",
        title: "Browser helpers",
        role: "DOM, HTTP, storage and shared panels of the apps' pages.",
        imports: "Engine core, config, iso, asset, asset/tileIso, asset/voxelEnv, generator/map, generator/building.",
        features: [
          { name: "Building tools", what: "The frame of the tools that edit a folder of configs: list, open files, undo, save, badges; the 2D view of a building.", where: ["libs/web/studio/studio.ts", "libs/web/studio/controls.ts", "libs/web/studio/view2d.ts", "libs/web/studio/steps.ts"] },
          { name: "App shell", what: "App menu (APP_LINKS: add an app here), Help checkbox, remembered sections.", where: ["libs/web/appNav.ts", "libs/web/appShell.ts"] },
          { name: "DOM and HTTP", what: "h() element builder, byId, delegate; fetchJson and error handling.", where: ["libs/web/dom.ts", "libs/web/http.ts"] },
          { name: "Config client", what: "Read, write and hear every change of iso-config/ through the config store.", where: ["libs/web/configClient.ts"] },
          { name: "Endless map views", what: "BlockMap, NavMap, WorldView, filters and position panels, worker pool for map blocks.", where: ["libs/web/map/blockMap.ts", "libs/web/map/navMap.ts", "libs/web/worldView.ts", "libs/web/map/mapGenPool.ts"] },
          { name: "Asset drawing and picking", what: "Draw asset stacks in iso; the asset picker panel; anim preview.", where: ["libs/web/asset/assetStack.ts", "libs/web/asset/assetPicker.ts", "libs/web/anim/animPreview.ts"] },
          { name: "Tile iso panels", what: "Guide drawing and the Tile iso sections of the asset tools.", where: ["libs/web/asset/tileIso/"] },
          { name: "Storage and files", what: "Undo / redo of JSON state, IndexedDB key-value, File System Access, ZIP writer.", where: ["libs/web/history.ts", "libs/web/idb.ts", "libs/web/fsAccess.ts", "libs/web/zip.ts"] },
          { name: "Shared CSS", what: "Theme tokens and the base shell / controls every app uses.", where: ["libs/web/css/theme.css", "libs/web/css/base.css"] },
          { name: "Item icons", what: "One colour and picture per game item, for the game and the rules editor.", where: ["libs/web/itemIcons.ts"] },
          { name: "Undo buttons, item pictures", what: "The undo / redo buttons of the tools; the painted item icons.", where: ["libs/web/undoButtons.ts", "libs/web/itemIconsData.ts"] },
          { name: "Game selector of the asset tools", what: "The choice of the game (kept in the address), its badges, and a sheet shown as its game cuts it.", where: ["libs/web/gameFilter.ts", "libs/web/asset/groupView.ts", "libs/server/asset/gameUse.ts"] },
        ],
      },
      {
        path: "libs/web/saves",
        title: "Saved games",
        role: "The saves of the browser and their files in the project: the API of the save menus, the automatic copy.",
        imports: "Engine saves, game, world; libs/web/gameUi.",
        features: [
          { name: "Saves panel", what: "Three tables (Iso game 2, Iso game, on the server): sync to the project's files, rename, download, duplicate, delete, import. Shown in /game-world/.", where: ["libs/web/saves/panel.ts", "libs/web/saves/entries.ts", "libs/web/saves/sync.ts", "libs/web/saves/manage.ts"] },
          { name: "Save API", what: "gameSaves(game): list, save as a name, load (the game held is kept first). In the browser only.", where: ["libs/web/saves/gameSaves.ts", "libs/web/saves/localSaves.ts", "libs/web/saves/localRecords.ts"] },
          { name: "Game stores", what: "The games in localStorage and IndexedDB; the client of the project's files.", where: ["libs/web/saves/client.ts", "libs/web/saves/browserIso2.ts", "libs/web/saves/browserIso1.ts"] },
        ],
      },
      {
        path: "libs/web/gameUi",
        title: "The game's screen",
        role: "Everything the player reads and clicks, for any version of the game: no 3D here. It asks, the rules decide.",
        imports: "Engine core, game; libs/web.",
        features: [
          { name: "What a page gives it", what: "GameStage (the world drawn), GameHost (the game), pictures of the buildings.", where: ["libs/web/gameUi/stage.ts", "libs/web/gameUi/buildIcons.ts"] },
          { name: "Game in progress", what: "Clock, actions, new game, saves kept and exported, free play.", where: ["libs/web/gameUi/session.ts", "libs/web/gameUi/saves.ts", "libs/web/gameUi/freePlay.ts"] },
          { name: "Play controller", what: "What the controller of a game asks to its view (GameScene), 3D or 2D iso.", where: ["libs/web/gameUi/play/"] },
          { name: "Screen and windows", what: "Bag, build list, workshops, research, journal, flows, orders.", where: ["libs/web/gameUi/hud.ts", "libs/web/gameUi/bagWindow.ts", "libs/web/gameUi/researchWindow.ts", "libs/web/gameUi/journal.ts", "libs/web/gameUi/flowsPanel.ts"] },
          { name: "Menus and settings", what: "Title, pause, settings, the only list of the keys.", where: ["libs/web/gameUi/menus.ts", "libs/web/gameUi/settings.ts"] },
          { name: "Building helpers", what: "Aiming, quick bar, routes of the paths, undo.", where: ["libs/web/gameUi/aim.ts", "libs/web/gameUi/hotbar.ts", "libs/web/gameUi/routing.ts", "libs/web/gameUi/undo.ts"] },
          { name: "Tutorial, book and sound", what: "The first steps, the book of the civilisation, the sounds.", where: ["libs/web/gameUi/tutorial.ts", "libs/web/gameUi/livre.ts", "libs/web/gameUi/sound.ts"] },
          { name: "New game and errors", what: "Difficulty and character of a new game, \"where I was\", the screen shown when something fails.", where: ["libs/web/gameUi/start/"] },
          { name: "Day strip", what: "Speed of the game, season, weather and needs, each with its reason.", where: ["libs/web/gameUi/day/"] },
          { name: "Dock", what: "The row of buttons that opens the windows of the later systems.", where: ["libs/web/gameUi/dock/windows.ts"] },
          { name: "Build windows", what: "Assistant card, machine lines of a building, kinds of path, plans, rates.", where: ["libs/web/gameUi/build/"] },
          { name: "Map and travel", what: "Map window and mini-map (fog, villages, towns, links); travel to another world.", where: ["libs/web/gameUi/map/", "libs/web/gameUi/travel/"] },
          { name: "Launch, book, help", what: "Launch pad window and end screen; book of the civilisation; one card the first time a system opens.", where: ["libs/web/gameUi/launch/", "libs/web/gameUi/book/bookWindow.ts", "libs/web/gameUi/help/helpCards.ts"] },
          { name: "Music and ambience", what: "All sounds made with WebAudio: theme by age, ambience by place and weather, effects, steps.", where: ["libs/web/gameUi/sound/"] },
          { name: "Sounds from the Atelier", what: "One recipe per sound (iso-config/game-sounds), rendered in a worker by the unchanged engine of the Atelier de sons; listening page /game-3d/sons.html.", where: ["libs/web/gameUi/sound/atelier/", "libs/web/gameUi/sound/render.ts", "apps/game-3d/web/sons.ts"] },
          { name: "Bar and objects", what: "The 9 slots of the quick bar, item icons and names, the window of a building and its mood.", where: ["libs/web/gameUi/hotbarView.ts", "libs/web/gameUi/icons.ts", "libs/web/gameUi/names.ts", "libs/web/gameUi/machine.ts", "libs/web/gameUi/status.ts"] },
          { name: "One game for each land", what: "The games kept side by side in the browser, by the code of their land.", where: ["libs/web/gameUi/games.ts"] },
          { name: "Big and turned map", what: "The land as a sheet, far blocks and the map turned as the iso view.", where: ["libs/web/gameUi/map/landSheet.ts", "libs/web/gameUi/map/farBlocks.ts", "libs/web/gameUi/map/turnedMap.ts"] },
          { name: "Spots and cut homes", what: "A free spot near a place; the homes where somebody waits for want of a path.", where: ["libs/web/gameUi/play/clearSpot.ts", "libs/web/gameUi/cutHomes.ts"] },
        ],
      },
      {
        path: "libs/server",
        title: "Server helpers",
        role: "Deno + oak side of the apps: serving pages, the config store, saved worlds.",
        imports: "Engine core, config, registry, raster, asset (and its models), generator/*, world, game; oak, sqlite, esbuild.",
        features: [
          { name: "Buildings", what: "The assembled buildings for the game and the tools; the 2D kit of a 3D kit.", where: ["libs/server/building/buildings.ts", "libs/server/building/kit2d.ts"] },
          { name: "Web app skeleton", what: "defineWebApp: API routes + static files + .ts bundled on request (esbuild).", where: ["libs/server/webApp.ts"] },
          { name: "Config store", what: "The one place that reads / writes iso-config/, checks and formats each domain, emits changes.", where: ["libs/server/config/store.ts", "libs/server/registry.ts", "libs/server/config/routes.ts"] },
          { name: "Config pipeline", what: "When a config or image changes, rebuild what reads it (builders render sheets).", where: ["libs/server/config/pipeline.ts", "libs/server/registry.ts"] },
          { name: "Saved worlds", what: "One SQLite file per world; map and user routers.", where: ["libs/server/world/worldFiles.ts", "libs/server/world/serverDatabase.ts", "libs/server/world/mapRouter.ts"] },
          { name: "Asset and config files", what: "Asset config files, asset image routes, map and voxel config readers.", where: ["libs/server/asset/assetConfigFiles.ts", "libs/server/asset/assetRoutes.ts", "libs/server/map/", "libs/server/voxel/"] },
          { name: "Game rules files", what: "Reads the phase files of iso-config/game-rules and puts them together as the text the game reads.", where: ["libs/server/rules/gameRules.ts"] },
          { name: "Domains", what: "registry.ts lists what the generic config code does for each domain; one configHandler.ts (and builders.ts) per <domain>/.", where: ["libs/server/registry.ts", "libs/server/config/handler.ts", "libs/server/config/builder.ts", "libs/server/anim/configHandler.ts", "libs/server/city/configHandler.ts"] },
          { name: "Asset writes", what: "The one writer of the asset configs; the file helpers the apps' configFiles.ts share.", where: ["libs/server/assetWrites.ts", "libs/server/files.ts"] },
        ],
      },
      {
        path: "libs/server/saves",
        title: "Save files server",
        role: "/api/saves: the files of iso-saves/, written atomically, never over a save not seen.",
        imports: "Engine saves; oak.",
        features: [
          { name: "Store and routes", what: "List, create, update, rename, duplicate, delete.", where: ["libs/server/saves/store.ts", "libs/server/saves/routes.ts"] },
        ],
      },
      {
        path: "libs/3d",
        title: "3D (three.js)",
        role: "The generic 3D: characters, light, voxel models, render config. Only the 3D side and the voxel editors import it.",
        imports: "Engine core (look/season.ts); three.",
        features: [
          { name: "A building in a page", what: "A building in 3D with an orbit camera, for the building tools.", where: ["libs/3d/buildingView.ts"] },
          { name: "Render config", what: "How the 3D is drawn (ground, light, effects): values, limits, check.", where: ["libs/3d/renderConf.ts"] },
          { name: "Voxel env in three.js", what: "EnvMesh → BufferGeometry, orbit view.", where: ["libs/3d/voxelEnvThree.ts"] },
          { name: "Character", what: "Build the voxel astronaut hierarchy; style parts; species (animal variants).", where: ["libs/3d/character/buildCharacter.ts", "libs/3d/character/partStyle.ts", "libs/3d/character/species.ts"] },
          { name: "Poses and presets", what: "Capture, blend, mirror poses; the animation preset library.", where: ["libs/3d/character/pose.ts", "libs/3d/character/presets.ts"] },
          { name: "Player astronaut", what: "The astronaut of the player and the cloth simulation of its fur cape.", where: ["libs/3d/character/astronaut.ts", "libs/3d/character/cape.ts"] },
          { name: "Sculpted characters", what: "Skinned meshes made by sculpt.py (the .data.ts files), bent by the rig joints; drawing shapes by hand.", where: ["libs/3d/character/sculpt/load.ts", "libs/3d/character/sculpt/sculpt.py", "libs/3d/character/shapes.ts"] },
          { name: "Light and sky", what: "Film-like light, hours of the day, sky dome, seasons and snow.", where: ["libs/3d/look/light.ts", "libs/3d/look/daylight.ts", "libs/3d/look/sky.ts", "libs/3d/look/season.ts"] },
          { name: "Nature, fire and cloth", what: "Grass blades, leafy trees, flames and smoke, the characters' cloth material.", where: ["libs/3d/look/grass.ts", "libs/3d/look/leaves.ts", "libs/3d/look/fire.ts", "libs/3d/look/cloth.ts"] },
          { name: "People", what: "The people of the settlements: body, clothes, gear, faces, poses, herds; drapes.ts cuts hoods, capes, straw hat and shoulder pads (used by gear.ts: a new one is a shape there and its use in gear.ts).", where: ["libs/3d/character/people/character.ts", "libs/3d/character/people/gear.ts", "libs/3d/character/people/drapes.ts"] },
          { name: "Far plants", what: "thinned(g, most): the far shape of a spiky plant keeps one triangle in k (flora of the game).", where: ["libs/3d/look/thinned.ts"] },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ iso-game
  {
    id: "game",
    title: "iso-game",
    lead:
      "The running 2D game, in a web worker (alias @iso-game/): map model, tools, features, render, world. No DOM, no Deno. A layer imports only the layers below it.",
    modules: [
      {
        path: "iso-game/protocol",
        title: "Protocol",
        role: "The border with the page: every message type between the worker and the pages, plus the little engine code a page runs.",
        imports: "Game core, map; engine map/actions, world (types). The page imports the game only from here.",
        features: [
          { name: "To the worker", what: "msgToWorker: every message the page sends (derived from the handler lists).", where: ["iso-game/protocol/toWorker.ts"] },
          { name: "To the screen", what: "Every event the worker emits with ctx.emit; add new events here.", where: ["iso-game/protocol/toScreen.ts"] },
          { name: "Input and client", what: "Key bindings sent by the page; the little engine code the page runs.", where: ["iso-game/protocol/input.ts", "iso-game/protocol/client.ts"] },
        ],
      },
      {
        path: "iso-game/runtime",
        title: "Runtime",
        role: "Worker entry, frame loop, services and game state.",
        imports: "Game features, handlers, tools, protocol, render, world, generators, map; engine core, map, map/actions, generator/map.",
        features: [
          { name: "Worker entry", what: "GameWorker: receives messages, dispatches to handlers.", where: ["iso-game/runtime/gameWorker.ts"] },
          { name: "Frame loop", what: "FrameLoop: ticks input, player and render.", where: ["iso-game/runtime/loop.ts"] },
          { name: "Services", what: "createServices(): map model, sync, persistence. Reach them through ctx.services.", where: ["iso-game/runtime/services.ts", "iso-game/runtime/mapModel.ts"] },
          { name: "State", what: "Game state (canvas, speed) and player state (position, climb).", where: ["iso-game/runtime/state/"] },
        ],
      },
      {
        path: "iso-game/core",
        title: "Core and message bus",
        role: "Typed message bus and handler registry; no game knowledge.",
        imports: "Engine core, map (types).",
        features: [
          { name: "Message bus", what: "Handler registry, message map and indexes built from as-const handler lists.", where: ["iso-game/core/bus/handlerCmd.ts", "iso-game/core/bus/messageHandler.ts"] },
          { name: "Shared types", what: "Potion, building face and tile conf types.", where: ["iso-game/core/types.ts"] },
        ],
      },
      {
        path: "iso-game/tools",
        title: "Tools framework",
        role: "How a tool or a feature is declared and how a click becomes tile actions.",
        imports: "Game handlers (types); engine map/actions (types).",
        features: [
          { name: "defineTool / brushTool", what: "A tool = key, name, icon, category, action; the brush size is handled for you.", where: ["iso-game/tools/type.ts"] },
          { name: "defineFeature", what: "A feature bundles tools, handlers and a state slice.", where: ["iso-game/tools/feature.ts"] },
          { name: "Tool service", what: "Active tool, brush, click pipeline.", where: ["iso-game/tools/toolService.ts", "iso-game/tools/toolStates.ts"] },
        ],
      },
      {
        path: "iso-game/features",
        title: "Features (gameplay)",
        role: "One folder per feature: its tools, handlers and state. Listed once in FEATURES.",
        imports: "No feature imports another. Game core, tools, handlers, protocol, runtime (types), map, world, generators; engine core, map, map/actions, world.",
        features: [
          { name: "Feature list", what: "FEATURES: add or remove a feature here (two edits in all).", where: ["iso-game/features/index.ts"] },
          { name: "Terrain", what: "Raise, lower, flatten, by step, smooth, plateau.", where: ["iso-game/features/terrain/terrain.tools.ts"] },
          { name: "Colour", what: "Paint, clear, smooth, random shade, colour picker, eyedropper.", where: ["iso-game/features/color/"] },
          { name: "Assets", what: "Pick and place an asset, clear items.", where: ["iso-game/features/asset/"] },
          { name: "Buildings", what: "Place a building grown from a game building config.", where: ["iso-game/features/building/"] },
          { name: "Layers", what: "Block / unblock, frise / unfrise tiles.", where: ["iso-game/features/layer/layer.tools.ts"] },
          { name: "Items box", what: "Create, select, place and update item boxes on tiles.", where: ["iso-game/features/itemsBox/"] },
          { name: "Potions", what: "Saved lists of actions (inventory), used as a tool, synced to the server.", where: ["iso-game/features/potion/"] },
          { name: "Query and view", what: "Info of a cell; view layer of the iso render.", where: ["iso-game/features/query/", "iso-game/features/view/"] },
          { name: "Headless world view", what: "Regions, cells, edits and city placing with no canvas.", where: ["iso-game/features/worldView/"] },
          { name: "Clock, inspect, minimap, inventory", what: "The world's day clock, cell inspection, the minimap colours, the potion inventory.", where: ["iso-game/features/clock/", "iso-game/features/inspect/", "iso-game/features/minimap/", "iso-game/features/inventory/"] },
        ],
      },
      {
        path: "iso-game/handlers",
        title: "Core handlers",
        role: "The worker's base message handlers: init, render, interaction, tools, player movement.",
        imports: "Game core, features (the list), runtime, render, world, generators, map, protocol, tools (types); engine core, map (types).",
        features: [
          { name: "Handler context", what: "gameAction() and the context every handler gets (services, emit, loop).", where: ["iso-game/handlers/game/contexts.ts", "iso-game/handlers/handlers.ts"] },
          { name: "Init and render", what: "Init the worker and canvas; start / stop render, set centre.", where: ["iso-game/handlers/game/handler/handlersInit.ts", "iso-game/handlers/game/handler/handlersRender.ts"] },
          { name: "Input", what: "Grid click, mouse, keyboard, screen ↔ world tile.", where: ["iso-game/handlers/game/handler/handlersInteraction.ts", "iso-game/handlers/game/handler/tileInput.ts"] },
          { name: "Player movement", what: "Keyboard movement and climbing steps over several frames.", where: ["iso-game/handlers/game/handler/tickUpdateKeyboard.ts", "iso-game/handlers/game/handler/playerClimb.ts"] },
        ],
      },
      {
        path: "iso-game/render",
        title: "Render",
        role: "Canvas drawing of the iso map: tiles, assets, overlays, player and sprite animation.",
        imports: "Game core, runtime, world, handlers, tools and map (mostly types); engine core, config, iso, asset, map.",
        features: [
          { name: "Map drawer", what: "CanvasMapDrawers: the frame, back to front, with a sprite queue.", where: ["iso-game/render/canvasMapDrawer.ts", "iso-game/render/spriteQueue.ts"] },
          { name: "Tiles", what: "Floor, front, back and items of a tile; tile matrices.", where: ["iso-game/render/drawTile.ts", "iso-game/render/utils/drawTileUtils.ts", "iso-game/render/tilesMatrix.ts"] },
          { name: "Overlays", what: "Grid, hover overlays.", where: ["iso-game/render/drawGridOverlay.ts", "iso-game/render/drawHoverOverlay.ts"] },
          { name: "Assets", what: "Optimised asset loader, canvas filters, draw an asset over its tile.", where: ["iso-game/render/asset/assetLoaderOpti.ts", "iso-game/render/utils/drawAsset.ts"] },
          { name: "Sprite animation", what: "Animation state machine and smooth direction turns (player, later entities).", where: ["iso-game/render/anim/spriteAnimator.ts", "iso-game/world/entity/directionTurner.ts"] },
          { name: "Iso config", what: "Draw settings: level scale, view options.", where: ["iso-game/render/type.ts"] },
          { name: "Scene of Iso game 2", what: "The draw list on a 2D canvas: land, sprites, marks, night and weather, veils; beautiful effects on a second canvas, on or off.", where: ["iso-game/render/scene/", "iso-game/render/scene/effects/"] },
        ],
      },
      {
        path: "iso-game/map",
        title: "Game map",
        role: "The game's side of the map model: game tiles, game actions, persistence of changes.",
        imports: "Game core (types); engine core, map, map/actions, generator/map, world.",
        features: [
          { name: "Game tile and actions", what: "GameTile (city node), game-only actions (temporary items).", where: ["iso-game/map/gameTile.ts", "iso-game/map/gameActions.ts"] },
          { name: "Persistence", what: "Memory → IndexedDB → server SQLite; startup sync of chunks.", where: ["iso-game/map/persistence/db/mapSyncManager.ts", "iso-game/map/persistence/map/syncChunks.ts", "iso-game/map/persistence/map/serverSync.ts"] },
          { name: "Items box object", what: "The items box data model.", where: ["iso-game/map/object/itemsBox.ts"] },
          { name: "Map config", what: "Loads the saved map config the game generates its terrain with, the defaults when it cannot.", where: ["iso-game/map/persistence/mapConf.ts"] },
        ],
      },
      {
        path: "iso-game/generators",
        title: "Generator adapters",
        role: "Apply the libs/engine generators to the game map (they never re-implement them).",
        imports: "Game world (types); engine core, map, map/actions, generator/building, generator/city.",
        features: [
          { name: "City", what: "generateCity: runs the engine city sim on the game's map.", where: ["iso-game/generators/city/cityAdapter.ts"] },
          { name: "Buildings", what: "The building configs flagged game: true, and BuildingActions.", where: ["iso-game/generators/building/buildingConfs.ts", "iso-game/generators/building/buildingActions.ts"] },
        ],
      },
      {
        path: "iso-game/world",
        title: "World and entities",
        role: "The World object and the city entities (citizens, behaviours).",
        imports: "Game render, map (types); engine core, map, generator/city.",
        features: [
          { name: "World", what: "World: the map and its entities.", where: ["iso-game/world/world.ts"] },
          { name: "City entities", what: "CityEntity, citizen traits and behaviours.", where: ["iso-game/world/entity/"] },
        ],
      },
      {
        path: "iso-game/3d",
        title: "3D version",
        role: "What only the 3D version of the game needs: it draws the world with three.js, in the page. Nothing outside 3d/ imports it.",
        imports: "libs/3d; engine core, map, asset, generator/*; game world; three.",
        features: [
          { name: "Scene", what: "Free, player and satellite cameras, picking, one frame.", where: ["iso-game/3d/scene.ts", "iso-game/3d/player.ts"] },
          { name: "World by chunks", what: "The window of chunks that follows the view, generated in workers, detail by distance.", where: ["iso-game/3d/chunks.ts", "iso-game/3d/worker.ts", "iso-game/3d/cells.ts"] },
          { name: "Plants, buildings, characters", what: "Models of the voxel editors on the map; the town; who walks.", where: ["iso-game/3d/flora.ts", "iso-game/3d/buildings.ts", "iso-game/3d/city.ts", "iso-game/3d/actors.ts", "iso-game/3d/loadModels.ts"] },
          { name: "Look", what: "Puts a render config on the scene; painted ground and walls, mist, shadows, colours.", where: ["iso-game/3d/render.ts", "iso-game/3d/groundFx.ts", "iso-game/3d/wallFx.ts", "iso-game/3d/effects.ts"] },
          { name: "Placeable buildings", what: "The buildings the player can place, and what stops the player.", where: ["libs/engine/generator/voxelBuilding/placeable/placeableData.ts", "iso-game/3d/placeable.ts", "iso-game/3d/solids.ts"] },
          { name: "Chunk layers", what: "Ground, plants, loading, queries and shared state of a chunk; far blocks fused into a few meshes.", where: ["iso-game/3d/chunkGround.ts", "iso-game/3d/chunkPlants.ts", "iso-game/3d/chunkLoading.ts", "iso-game/3d/chunkQueries.ts", "iso-game/3d/chunkState.ts", "iso-game/3d/chunkTypes.ts", "iso-game/3d/fusion.ts"] },
          { name: "Weather and sky", what: "Rain, fog, snow, falling leaves, mist, night windows, pools of light, fires.", where: ["iso-game/3d/weather.ts", "iso-game/3d/fall.ts", "iso-game/3d/mist.ts", "iso-game/3d/night.ts", "iso-game/3d/lights.ts"] },
          { name: "Ground and materials", what: "Shader patterns of ground, ores and the machine-age walls; the ground palette.", where: ["iso-game/3d/oreFx.ts", "iso-game/3d/wallFxWorks.ts", "iso-game/3d/look/palette.ts"] },
          { name: "No frame waits for a shader", what: "shaderGate.ts leaves out a draw whose program is still linking; shaderWarm.ts draws plain first and gives the paint when it is ready. Both are called by scene.ts.", where: ["iso-game/3d/shaderGate.ts", "iso-game/3d/shaderWarm.ts"] },
          { name: "Fog of war", what: "Clouds over the land not yet revealed.", where: ["iso-game/3d/fogOfWar.ts"] },
          { name: "Moving things", what: "Vehicles, belts, rails and wires along lines of points.", where: ["iso-game/3d/movers.ts", "iso-game/3d/belts.ts", "iso-game/3d/path.ts"] },
          { name: "Rocket launch", what: "Countdown smoke, flame, climb and camera.", where: ["iso-game/3d/launch.ts", "iso-game/3d/launchFx.ts"] },
          { name: "Player feel and saves", what: "Splash when wading, top view, where the inhabitants were.", where: ["iso-game/3d/splash.ts", "iso-game/3d/topview.ts", "iso-game/3d/actorSave.ts"] },
          { name: "Later ages", what: "Buildings of ages 6 to 9 and the things that move (one spec each).", where: ["libs/engine/generator/voxelBuilding/placeable/placeables/"] },
          { name: "First camp", what: "The camp that stands in place of the city in the first age.", where: ["iso-game/3d/camp.ts"] },
        ],
      },
    ],
  },
  // ------------------------------------------------------------------ apps, data, tools
  {
    id: "apps",
    title: "apps, data and tools",
    lead: "What is not shared code: the apps, the JSON they edit, the trials. No file index here.",
    modules: [
      {
        path: "apps",
        title: "Apps",
        role: "One app per folder (serve.ts + web/), mounted by webServer.ts and listed in libs/web/appNav.ts.",
        features: [
          { name: "Game", what: "The game in 3D: page, mouse, paths, buildings drawn, sounds of the place.", where: ["apps/game-3d/web/", "apps/game-3d/README.md"] },
          { name: "Town drawing", what: "Fields, ground, night windows and fishing port of the towns, all assembled by townView.ts. Drawing only: a new element is a builder in one of these files, called by townView.ts, with a test in apps/game-3d/tests.", where: ["apps/game-3d/web/crops.ts", "apps/game-3d/web/townGround.ts", "apps/game-3d/web/townLights.ts", "apps/game-3d/web/townPort.ts"] },
          { name: "Creative mode (2D)", what: "The page of iso-game: menus, HUD, controls.", where: ["apps/game-iso/web/"] },
          { name: "Iso game 2", what: "The full game in 2D iso: a copy of game-iso with its own saves (prefix iso2.) and saved world; its scene answers the play controller shared with the 3D, so the game is played with the same rules and menus.", where: ["apps/game-iso2/serve.ts", "apps/game-iso2/web/", "apps/game-iso2/web/js/play/"] },
          { name: "Worlds and rules", what: "Read-only top view of saved worlds; settings of the 3D render; game rules.", where: ["apps/game-world/", "apps/game-world3d/", "apps/game-rules/", "apps/game-rules-graph/"] },
          { name: "Generators", what: "Map, city, building graph and animation generators.", where: ["apps/generator-map/", "apps/generator-city/", "apps/generator-building-graph/", "apps/generator-animation/"] },
          { name: "Asset tools", what: "Row composer, manager, sheet editor, voxel environment, voxel building (single buildings of the 3D), voxel rigger.", where: ["apps/asset-composer/", "apps/asset-manager/", "apps/asset-sheet-editor/", "apps/asset-voxel-env/", "apps/asset-voxel-building/", "apps/asset-voxel-rigger/"] },
          { name: "Building tools", what: "2D and 3D kits and the buildings that join them.", where: ["apps/asset-building-kit/", "apps/asset-voxel-building-kit/", "apps/building-config/"] },
          { name: "Home and others", what: "Home, docs and big plan pages; old tools kept as they are.", where: ["apps/home/", "apps/other-tools/"] },
          { name: "Iso game 2: network, effects and cards", what: "What runs on paths, rails and water; the switch of the effects (key I); the cards at the left.", where: ["apps/game-iso2/web/js/play/network/", "apps/game-iso2/web/js/play/network/bridgeLook.ts", "apps/game-iso2/web/js/play/niceEffects.ts", "apps/game-iso2/web/js/ui/hud/cardStack.ts", "apps/game-iso2/web/js/menu/dialogs/potion/effectWords.ts"] },
          { name: "Iso game 2: life of the town and length of the game", what: "Optional rules, never on in the 3D: people without work help by themselves and move beside a far post (lively.ts); fewer pieces, faster workshops, a short feast (pace.ts); the button held on a workshop makes it go faster (handHelp.ts); the rocket lands on dry ground (landings.ts); goals after the beacon of a planet; all set by isoRules.ts. A far post is joined or gets its own hut (placeAdvice.ts, extend.ts, repair.ts).", where: ["libs/engine/game/lively.ts", "libs/engine/game/pace.ts", "libs/engine/game/handHelp.ts", "libs/engine/game/landings.ts", "libs/engine/game/placeAdvice.ts", "apps/game-iso2/web/js/play/isoRules.ts"] },
          { name: "Wild wheat and flax near the camp", what: "Meadows added to the lands drawn for Iso game 2 (codes of 9 letters): one of each less than 80 tiles away. Older codes keep their land.", where: ["libs/engine/generator/map/meadows.ts"] },
          { name: "The whole game and the colonies, by a robot", what: "One unbroken game from the wreck to the launch, in pieces, played again at the end from its actions; the waits and the idle people (watch.ts); then the colonies.", where: ["apps/game-rules/tools/whole_game.ts", "apps/game-rules/tools/colony_run.ts", "apps/game-rules/tools/robot/watch.ts", "apps/game-rules/tools/robot/colony.ts", "apps/game-iso2/essai/hands.ts"] },
          { name: "Names of things inside a sentence", what: "de or d', a small letter: used by say() and wordOf() everywhere the player reads.", where: ["libs/engine/game/french.ts"] },
          { name: "Iso game 2: curtain", what: "A bar over the world when a game begins, until its first pictures are there.", where: ["apps/game-iso2/web/js/play/curtain.ts"] },
          { name: "Iso game 2: lift-off and living water", what: "The launch of the rocket with its smoke, the picture of the town for the end screen; reeds and foam along the water.", where: ["apps/game-iso2/web/js/play/launch/", "apps/game-iso2/web/js/play/banks.ts"] },
          { name: "Voxel apps by game", what: "Game choice and code figures or sheets in Voxel Environment, Building and Rigger.", where: ["apps/asset-voxel-env/web/ui/codeSheet.ts", "apps/asset-voxel-building/web/items.ts", "apps/asset-voxel-building/web/ui/stage.ts", "apps/asset-voxel-rigger/web/client/figures/"] },
        ],
      },
      {
        path: "iso-config",
        title: "Data folders",
        role: "The JSON the game reads and the editors write (a domain per folder).",
        features: [
          { name: "Game", what: "One rules file per age; the placeable buildings (written from libs/engine/generator/voxelBuilding/placeable/placeableData.ts); the render of the 3D.", where: ["iso-config/game-rules/", "iso-config/batiments-posables/", "iso-config/3d-render/", "iso-config/3d-rig/"] },
          { name: "Assets", what: "Sheets, rows and labels of the sprites; voxel models and kits.", where: ["iso-config/asset-composer/", "iso-config/asset-manager/", "iso-config/asset-sheet-editor/", "iso-config/asset-voxel-env/", "iso-config/asset-voxel-building-kit/", "iso-config/asset-building-kit/"] },
          { name: "Generators", what: "Maps, cities, buildings (graph, recipes, configs), animations.", where: ["iso-config/generator-map/", "iso-config/generator-city/", "iso-config/generator-building-graph/", "iso-config/generator-building-recipe/", "iso-config/building-config/", "iso-config/generator-animation/"] },
        ],
      },
      {
        path: "apps/game-3d/essai",
        title: "Trials and tools",
        role: "Scripts run by hand: browser trials, checks and writers.",
        features: [
          { name: "Browser trials", what: "The real game played and looked at in Edge; all.ts runs them.", where: ["apps/game-3d/essai/all.ts", "apps/game-3d/essai/README.md"] },
          { name: "Trials of the 2D and tools", what: "Creative mode in a browser; building looks and sheets; every page opens (deno task pages).", where: ["apps/game-iso2/essai/", "apps/building-config/essai/", "apps/home/essai/pages.ts"] },
          { name: "Iso game 2 played with the mouse", what: "What is new in each age, placed and manned from the kept games (newInAge.ts); the first steps on the moon after the launch (colony.ts); spots.ts tells them where the robot would build.", where: ["apps/game-iso2/essai/newInAge.ts", "apps/game-iso2/essai/colony.ts", "apps/game-rules/tools/spots.ts"] },
          { name: "One age at a time", what: "The robot plays one age from its kept game, in pieces: length, people without work, moments without anything new. `iso`: with the rules of Iso game 2.", where: ["apps/game-rules/tools/age_run.ts"] },
          { name: "Game balance", what: "Cost and minutes of each age; a robot that plays the whole game.", where: ["apps/game-rules/tools/balance.ts", "apps/game-rules/tools/playthrough.ts", "apps/game-rules/tools/robot/"] },
          { name: "Writers", what: "Placeable configs from the code, icons cut from a sheet, map files and plants by biome.", where: ["apps/game-3d/tools/", "apps/generator-map/tools/", "apps/generator-building-graph/tools/", "apps/asset-voxel-env/tools/"] },
          { name: "Tasks of deno.json", what: "start, test, check (types, apps/home/tools/checkApps.ts), pages, building:check, building:recipes, building:looks, building:matrix.", where: ["deno.json", "apps/home/tools/checkApps.ts"] },
        ],
      },
    ],
  },
];

/** Recipes: the edits that add something, from iso-game/.agent/AGENT.md. */
export const RECIPES: { name: string; steps: string }[] = [
  { name: "Add a building with its own shape", steps: "A builder (rng, fill) in libs/engine/generator/voxelBuilding/kits/forged*.ts, named in the pieces of the kit of its age (e.g. INDUSTRY_PIECES in industry.ts); its line in libs/engine/generator/voxelBuilding/placeable/placeables/ under the same id, then deno run -A apps/game-3d/tools/writeConfigs.ts. fill goes from 0 to 1 (the game gives 0 to 100): show the output with the shared count(fill, n) or heaped() of worksParts.ts. 6000 triangles at most and inside its cells: iso-game/3d/tests/placeable*_test.ts. A moving part: tagged(part, ...) and its speed in forgedMoving.ts." },
  { name: "Add a game rule", steps: "The number in the age file of iso-config/game-rules/, read and checked in libs/engine/game/rules.ts, a test first; see libs/engine/game/RULES.md." },
  { name: "Add a tool", steps: "In features/<feature>/<feature>.tools.ts: brushTool({ key, name, icon, category, action }) and add it to the feature's tool list." },
  { name: "Add a feature", steps: "features/<id>/index.ts with defineFeature({ id, tools, handlers, state }), then add it to FEATURES in features/index.ts." },
  { name: "Add a tile action", steps: "A *.action.ts in libs/engine/map/actions/actions/<family>/ with defineAction, one line in its registry.ts: cmd.<name> appears." },
  { name: "Add a structure", steps: "A *.structure.ts in libs/engine/map/actions/structures/ and one defineStructure line in its registry.ts." },
  { name: "Send an event to the page", steps: "Type it in iso-game/protocol/toScreen.ts, send it with ctx.emit(name, payload)." },
  { name: "Add an app", steps: "apps/<app>/ (serve.ts + web/), mount it in webServer.ts, add it to APP_LINKS in libs/web/appNav.ts. See apps/.agent/app-builder/AGENT.md." },
];
