/** What the tool shows of each field of a map config: names, bounds, help. */
import { type NoiseKey } from "../types.ts";

// ---------- field specs ----------

export interface MapField {
  key: string;
  label: string;
  kind: "int" | "num" | "text";
  min?: number;
  max?: number;
  hint: string;
}

export const WORLD_FIELDS: MapField[] = [
  {
    key: "seed",
    label: "Seed",
    kind: "text",
    hint:
      "Seed of the simplex noise. The game uses World.seed (iso-game/word.ts).",
  },
  {
    key: "frequencyScale",
    label: "Frequency scale",
    kind: "num",
    min: 0.01,
    max: 100,
    hint:
      "Multiplies the frequency of every octave (F in factoryTileRawGenerator.ts). Higher = smaller lands, hills and biomes.",
  },
  {
    key: "noiseBase",
    label: "Noise base",
    kind: "num",
    min: 0.0001,
    max: 10,
    hint:
      "Frequency inside each simplex call (1/4/16 in _noise). Same effect as the frequency scale.",
  },
  {
    key: "zoom",
    label: "Zoom",
    kind: "num",
    min: 0.01,
    max: 100,
    hint:
      "Tile coordinates are multiplied by the zoom before any noise (FactoryGenerator._zoom_and_grain). 1 = the game's tiles.",
  },
  {
    key: "grain",
    label: "Grain",
    kind: "num",
    min: 0,
    max: 1000,
    hint:
      "After the zoom, coordinates snap to a grid of this size: blocks of equal tiles. 0 = off (the game's tiles).",
  },
  {
    key: "waterLvl",
    label: "Water level",
    kind: "int",
    min: 0,
    max: 255,
    hint: "Level byte (fLvl) under which a tile is sea.",
  },
  {
    key: "mountLvl",
    label: "Mountain level",
    kind: "int",
    min: 0,
    max: 255,
    hint: "Level byte (fLvl) over which a tile is mountain.",
  },
  {
    key: "chunkSize",
    label: "Chunk size",
    kind: "int",
    min: 4,
    max: 256,
    hint:
      "Tiles per chunk side (CHUNK_SIZE). The game smooths each chunk on its own: the seams follow the chunks.",
  },
  {
    key: "chunkBorder",
    label: "Chunk border",
    kind: "int",
    min: 1,
    max: 16,
    hint: "Tiles generated around a chunk for its smoothing (sizeBorder).",
  },
  {
    key: "smoothPasses",
    label: "Smooth passes",
    kind: "int",
    min: 0,
    max: 10,
    hint:
      "Passes of the 8-neighbour level average (the old chunk smoothing). The game does 2.",
  },
];

export const NOISE_INFO: Record<
  NoiseKey,
  { label: string; field: string; hint: string }
> = {
  lvl: {
    label: "Height",
    field: "rLvl",
    hint: "Main height: lands, seas and mountains. Its byte is fLvl.",
  },
  lvl2: {
    label: "Detail",
    field: "rLvl2",
    hint: "Small relief added to the level (ridges), and to the mountains.",
  },
  peak: {
    label: "Peak",
    field: "rPeak",
    hint: "Ridges (folded): rivers in the valleys, taluses and hills.",
  },
  erosion: {
    label: "Erosion",
    field: "rErosion",
    hint: "Flattens the peaks; high erosion makes rivers, low erosion taluses.",
  },
  temperature: {
    label: "Temperature",
    field: "rTemp",
    hint: "Rows of the climate matrix (byte / 32).",
  },
  hydro: {
    label: "Humidity",
    field: "rHydro",
    hint: "Columns of the climate matrix (byte / 32).",
  },
  flore: {
    label: "Flora",
    field: "rFlore",
    hint: "Chooses the item of a tile (rFlore * 255 in the item rules).",
  },
  density: {
    label: "Density",
    field: "rDensity",
    hint:
      "Folded up (values under .5 mirrored). Not used by the terrain yet (fDensity).",
  },
  buildTile: {
    label: "Build tile",
    field: "rBuildTile",
    hint: "High-frequency noise for buildings. Not used by the terrain.",
  },
};

/** Peak settings that an older file may lack: the default (no effect) is used without a note. */
export const PEAK_OPTIONAL = ["riverWarp", "riverWarpSize", "riverWidth", "riverBank", "riverSand", "riverFord"];

export const PEAK_FIELDS: MapField[] = [
  {
    key: "riverPeak",
    label: "River peak <",
    kind: "num",
    min: 0,
    max: 1,
    hint:
      "Local peak ((1 - erosion) * peak) under this value, with high erosion: river.",
  },
  {
    key: "riverErosion",
    label: "River erosion >",
    kind: "num",
    min: 0,
    max: 1,
    hint: "Erosion over this value for a river.",
  },
  {
    key: "riverDepth",
    label: "River depth",
    kind: "num",
    min: 0,
    max: 100,
    hint:
      "River value: -(depth * factor + base), factor 1 at the river's centre.",
  },
  {
    key: "riverBase",
    label: "River base",
    kind: "num",
    min: 0,
    max: 100,
    hint: "Depth on the river's banks.",
  },
  {
    key: "riverWarp",
    label: "River meander",
    kind: "num",
    min: 0,
    max: 200,
    hint: "Tiles the river is pushed sideways by a slow noise: 0 = straight, 30 = meanders.",
  },
  {
    key: "riverWarpSize",
    label: "Meander length",
    kind: "num",
    min: 4,
    max: 500,
    hint: "Wavelength (tiles) of the meanders.",
  },
  {
    key: "riverWidth",
    label: "Width change",
    kind: "num",
    min: 0,
    max: 0.9,
    hint: "How much the river's width changes along its way (0: constant).",
  },
  {
    key: "riverBank",
    label: "Bank roughness",
    kind: "num",
    min: 0,
    max: 0.9,
    hint: "Small irregularities of the banks (0: smooth).",
  },
  {
    key: "riverSand",
    label: "Sand bars",
    kind: "num",
    min: 0,
    max: 3,
    hint: "Width of the sand bars on the banks, in river widths (0: none).",
  },
  {
    key: "riverFord",
    label: "Fords",
    kind: "num",
    min: 0,
    max: 0.5,
    hint: "Share of the river that is a shallow gravel ford, walkable (0: none).",
  },
  {
    key: "talusPeak",
    label: "Talus peak <",
    kind: "num",
    min: 0,
    max: 1,
    hint: "Local peak under this value, with low erosion: talus.",
  },
  {
    key: "talusErosion",
    label: "Talus erosion <",
    kind: "num",
    min: 0,
    max: 1,
    hint: "Erosion under this value for a talus.",
  },
  {
    key: "talusHeight",
    label: "Talus height",
    kind: "num",
    min: -100,
    max: 100,
    hint: "Talus value: height * factor.",
  },
  {
    key: "hillPeak",
    label: "Hill peak >",
    kind: "num",
    min: 0,
    max: 1,
    hint: "Local peak over this value: hill.",
  },
  {
    key: "hillPow",
    label: "Hill power",
    kind: "num",
    min: 0.1,
    max: 20,
    hint: "Roundness of the hill top: 1 - (1 - factor)^power.",
  },
  {
    key: "hillHeight",
    label: "Hill height",
    kind: "num",
    min: -200,
    max: 200,
    hint: "Hill value: height * factor + base.",
  },
  {
    key: "hillBase",
    label: "Hill base",
    kind: "num",
    min: -100,
    max: 100,
    hint: "Hill value at its foot.",
  },
];

export const CURVE_FIELDS: MapField[] = [
  {
    key: "pivot",
    label: "Pivot",
    kind: "num",
    min: 0,
    max: 255,
    hint: "Level byte where the curve turns from cubic (sea) to square (land).",
  },
  {
    key: "sea",
    label: "Sea coefficient",
    kind: "num",
    min: 0,
    max: 1,
    hint: "Cubic under the pivot: 0.001 deep sea, 0.0001 flat sea.",
  },
  {
    key: "land",
    label: "Land coefficient",
    kind: "num",
    min: 0,
    max: 1,
    hint: "Square over the pivot: 0.01 flat mountains, 0.05 high mountains.",
  },
  {
    key: "base",
    label: "Base",
    kind: "num",
    min: -500,
    max: 500,
    hint: "Level at the pivot.",
  },
  {
    key: "waterGap",
    label: "Water gap",
    kind: "num",
    min: 0,
    max: 10,
    hint: "Taken off the sea tiles and the river beds.",
  },
];

export const RELIEF_FIELDS: MapField[] = [
  {
    key: "ridgeMountain",
    label: "Mountain ridge",
    kind: "num",
    min: -1000,
    max: 1000,
    hint: "Detail ridge added over the mountain level (World tab).",
  },
  {
    key: "ridgeAll",
    label: "Ridge",
    kind: "num",
    min: -1000,
    max: 1000,
    hint: "Detail ridge added on every tile.",
  },
  {
    key: "gain",
    label: "Gain",
    kind: "num",
    min: 0,
    max: 10,
    hint: "Final level multiplier (height differences).",
  },
];

export const BIOME_FIELDS: MapField[] = [
  {
    key: "saturation",
    label: "Saturation",
    kind: "num",
    min: 0,
    max: 1,
    hint:
      "Saturation kept in the tile colour (genColor): 1 = the biome colour.",
  },
  {
    key: "beachBand",
    label: "Beach band",
    kind: "int",
    min: 0,
    max: 64,
    hint: "Level bytes over the water level that are beach.",
  },
];

/** `biomes.climate` (climate.ts): all 0 = off. */
export const CLIMATE_FIELDS: MapField[] = ([
  ["patch", "Patch size", 0, 600, "Size of the climate patches, in tiles. 0: everything below is off."],
  ["strength", "Patch strength", 0, 255, "How far a patch moves temperature and humidity (0 to 255)."],
  ["bend", "Bent borders", 0, 80, "Tiles the borders are pushed aside, at two scales."],
  ["mix", "Mixed edges", 0, 64, "Small lumps and single tiles of both biomes along a border."],
  ["cool", "Cold heights", 0, 64, "Temperature lost every 10 levels over the water."],
  ["wet", "Wet banks", 0, 128, "Humidity added along the rivers."],
  ["warm", "Warmer", -128, 128, "Added to the temperature everywhere."],
  ["damp", "Wetter", -128, 128, "Added to the humidity everywhere."],
  ["clearing", "Clearing size", 0, 200, "Round clearings of plain, in tiles. 0: none."],
] as const).map(([key, label, min, max, hint]): MapField => ({ key, label, kind: "int", min, max, hint }));

export const SPECIAL_INFO: Record<string, string> = {
  ocean: "Under the water level",
  mount: "Over the mountain level",
  beach: "Beach band over the water",
  mountEdge: "At the mountain level",
  river: "River beds (peak < 0)",
};

export const LVL_TYPES = ["Hill", "Plat", "Coli", "Plan", "River"];
