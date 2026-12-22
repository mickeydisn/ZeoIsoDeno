/**
 * Map generator config: the game's defaults, the field specs (labels, ranges,
 * hints: used by the inspector and the checks), the checks and the stable
 * JSON format of each file. Pure: runs in the browser, the worker, the server
 * and the tests.
 *
 * Defaults are the values hard-coded in iso-game/map/factory (and its data/):
 * tests/map_test.ts checks that the default config makes the game's tiles.
 */
import { isObject } from "../../core/json.ts";
import { MAP_CONF_VERSION } from "../../config/paths.ts";
import { GAME_BIOMES, GAME_BIOMES_MATRIS } from "./defaults/biomes.ts";
import { GAME_FLORE_ITEMS } from "./defaults/items.ts";
import {
  type BiomeDef,
  type BiomesConf,
  type CurvePoint,
  FOLDS,
  type ItemDef,
  type BanksConf,
  type DepositsConf,
  type ItemsConf,
  MAP_FILES,
  type MapConf,
  type MapFileKey,
  type MapFiles,
  NOISE_KEYS,
  type NoiseConf,
  type NoiseKey,
  type NoiseLayer,
  type ReliefConf,
  sortedPoints,
  SPECIAL_BIOMES,
  type WorldConf,
} from "./types.ts";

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

export const SPECIAL_INFO: Record<string, string> = {
  ocean: "Under the water level",
  mount: "Over the mountain level",
  beach: "Beach band over the water",
  mountEdge: "At the mountain level",
  river: "River beds (peak < 0)",
};

export const LVL_TYPES = ["Hill", "Plat", "Coli", "Plan", "River"];

// ---------- defaults (the game's values) ----------

const oct = (a: number, f: number, t = 0) => ({ a, f, t });

function gameDefaults(): MapConf {
  const v = MAP_CONF_VERSION;
  const world: WorldConf = {
    version: v,
    description: "The game's terrain (iso-game/map/factory).",
    seed: "mickey",
    frequencyScale: 5.2,
    noiseBase: 1 / 4 / 16,
    zoom: 1,
    grain: 0,
    waterLvl: 64,
    mountLvl: 196,
    chunkSize: 32,
    chunkBorder: 2,
    smoothPasses: 2,
  };
  const layer = (
    octaves: NoiseLayer["octaves"],
    big: NoiseLayer["big"] = null,
    fold: NoiseLayer["fold"] = "none",
  ): NoiseLayer => ({
    octaves,
    big,
    fold,
  });
  const noise: NoiseConf = {
    version: v,
    layers: {
      lvl: layer([
        oct(32, 1 / 140),
        oct(20, 1 / 60),
        oct(10, 1 / 25),
        oct(2, 1 / 10),
        oct(.5, 2 / 3),
      ], { period: 432, a: .1, t: 0 }),
      lvl2: layer([
        oct(5, 1 / 25),
        oct(20, 1 / 10),
        oct(10, 2 / 3),
        oct(5, 1),
        oct(20, 16),
        oct(20, 22),
      ]),
      peak: layer(
        [oct(1, 1 / 17), oct(1 / 2, 2 / 17), oct(1 / 4, 3 / 17)],
        null,
        "abs",
      ),
      erosion: layer([
        oct(1, 1 / 100),
        oct(1 / 8, 1 / 50),
        oct(1 / 16, 1 / 25),
      ]),
      temperature: layer(
        [
          oct(15, 1 / 264, 42),
          oct(25, 1 / 54, 42),
          oct(10, 1 / 43, 42),
          oct(2, 1 / 6),
          oct(.5, 25),
        ],
        { period: 500, a: .1, t: 1042 },
      ),
      hydro: layer(
        [
          oct(20, 1 / 47.5, -150),
          oct(25, 1 / 17.5, -150),
          oct(15, 1 / 7.5, -150),
          oct(3, 1 / .75, -150),
          oct(.5, 35),
        ],
        { period: 387, a: .3, t: -10042 },
      ),
      flore: layer([oct(4, 1 / 15), oct(1, .75)]),
      density: layer(
        [oct(16, 1 / 40), oct(8, 1 / 40), oct(1, 1 / 2)],
        null,
        "up",
      ),
      buildTile: layer([oct(1, 42)]),
    },
  };

  // genLvlScale's bands (LvlX -> Lvl2) as one curve per relief type: the game's
  // levels at 0 32 64 | 64 96 160 196 | 196 224 500, exact at 64 (80) and 196 (196).
  const pt = (byte: number, lvl: number, pin = false): CurvePoint => ({
    byte,
    lvl,
    pin,
  });
  const sea = [pt(0, -144), pt(32, -32), pt(64, 79), pt(64, 80, true)];
  const mount = [
    pt(196, 196, true),
    pt(224, 196 + 128),
    pt(500, 196 + 256 * 5),
  ];
  const relief: ReliefConf = {
    version: v,
    peak: {
      riverPeak: .003,
      riverErosion: .55,
      riverDepth: 3,
      riverBase: 1,
      riverWarp: 0,
      riverWarpSize: 48,
      riverWidth: 0,
      riverBank: 0,
      riverSand: 0,
      riverFord: 0,
      talusPeak: .04,
      talusErosion: .55,
      talusHeight: 10,
      hillPeak: .4,
      hillPow: 6,
      hillHeight: 40,
      hillBase: 2,
    },
    curve: { pivot: 80, sea: 0.0008, land: 0.05, base: 70, waterGap: 1 / 3 },
    types: {
      Hill: [...sea, ...mount],
      Plat: [...sea, pt(160, 128), ...mount],
      Coli: [...sea, pt(96, 96), pt(160, 128), ...mount],
      Plan: [...sea, ...mount],
      // The game's add -5 on the land: a line from 75 to 191, the coast and the foot still pinned.
      River: [...sea, pt(64, 75), pt(196, 191), ...mount],
    },
    ridgeMountain: 200,
    ridgeAll: 50,
    gain: 1.1,
  };

  const seen = new Set<string>();
  const biomeList: BiomeDef[] = [];
  for (const b of GAME_BIOMES) {
    if (seen.has(b.id)) continue;
    seen.add(b.id);
    biomeList.push({
      id: b.id,
      name: b.name,
      lvlType: b.lvlType,
      rgb: [b.rgb[0].trim(), b.rgb[1].trim(), b.rgb[2].trim()],
    });
  }
  const biomes: BiomesConf = {
    version: v,
    saturation: 0.3,
    beachBand: 2,
    special: {
      ocean: "ocean",
      mount: "mont1",
      beach: "beach",
      mountEdge: "mountL",
      river: "river",
    },
    matrix: Array.from(
      { length: 8 },
      (_, t) => GAME_BIOMES_MATRIS.slice(t * 8, t * 8 + 8),
    ),
    biomes: biomeList,
  };

  const items: ItemsConf = {
    version: v,
    items: GAME_FLORE_ITEMS.map((f) => ({
      b: f.b.map(String),
      l: [f.l.min, f.l.max],
      flore: {
        mod: f.flore.mod,
        eq: f.flore.eq,
        min: f.flore.min,
        max: f.flore.max,
      },
      key: f.key,
      cFilter: f.cFilter ?? "",
    })),
  };
  return { world, noise, relief, biomes, items };
}

const DEFAULTS = gameDefaults();

/** A fresh copy of the game's values. */
export const defaultMapConf = (): MapConf => structuredClone(DEFAULTS);

// ---------- checks ----------

type Raw = Record<string, unknown>;

class Checker {
  problems: string[] = [];
  constructor(private readonly where: string) {}

  note(path: string, msg: string): void {
    this.problems.push(`${this.where}.${path}: ${msg}`);
  }

  num(
    raw: Raw,
    key: string,
    path: string,
    fallback: number,
    range?: { min?: number; max?: number; int?: boolean },
  ): number {
    const v = raw[key];
    if (v === undefined) {
      this.note(path, "missing, set to the default");
      return fallback;
    }
    if (typeof v !== "number" || !Number.isFinite(v)) {
      this.note(
        path,
        `not a number (${JSON.stringify(v)}), set to the default`,
      );
      return fallback;
    }
    if (range?.int && !Number.isInteger(v)) {
      this.note(path, `not a whole number (${v}), set to the default`);
      return fallback;
    }
    if (
      (range?.min !== undefined && v < range.min) ||
      (range?.max !== undefined && v > range.max)
    ) {
      this.note(
        path,
        `${v} out of [${range?.min ?? "-∞"}, ${
          range?.max ?? "∞"
        }], set to the default`,
      );
      return fallback;
    }
    return v;
  }

  str(
    raw: Raw,
    key: string,
    path: string,
    fallback: string,
    allowEmpty = true,
  ): string {
    const v = raw[key];
    if (typeof v === "string" && (allowEmpty || v.trim())) return v;
    this.note(
      path,
      v === undefined
        ? "missing, set to the default"
        : `not a text (${JSON.stringify(v)}), set to the default`,
    );
    return fallback;
  }

  field(
    raw: Raw,
    f: MapField,
    path: string,
    fallback: unknown,
  ): number | string {
    if (f.kind === "text") {
      return this.str(raw, f.key, path, fallback as string, false);
    }
    return this.num(raw, f.key, path, fallback as number, {
      min: f.min,
      max: f.max,
      int: f.kind === "int",
    });
  }

  unknown(raw: Raw, known: readonly string[], path: string): void {
    for (const k of Object.keys(raw)) {
      if (!known.includes(k)) {
        this.note(path ? `${path}.${k}` : k, "unknown key, dropped");
      }
    }
  }

  version(raw: Raw): number {
    const v = raw.version;
    if (v !== MAP_CONF_VERSION) {
      this.note("version", `${JSON.stringify(v)}, set to ${MAP_CONF_VERSION}`);
    }
    return MAP_CONF_VERSION;
  }
}

function fields<T>(
  c: Checker,
  raw: Raw,
  specs: MapField[],
  fallback: T,
  prefix: string,
): T {
  const out = { ...fallback } as Record<string, unknown>;
  for (const f of specs) {
    out[f.key] = c.field(
      raw,
      f,
      prefix + f.key,
      (fallback as Record<string, unknown>)[f.key],
    );
  }
  return out as T;
}

export function checkWorld(
  raw: unknown,
): { conf: WorldConf; problems: string[] } {
  const c = new Checker("world");
  const d = DEFAULTS.world;
  if (!isObject(raw)) {
    return {
      conf: structuredClone(d),
      problems: ["world: not a JSON object, set to the defaults"],
    };
  }
  const conf: WorldConf = {
    ...fields(c, raw, WORLD_FIELDS, d, ""),
    version: c.version(raw),
    description: typeof raw.description === "string" ? raw.description : "",
  };
  c.unknown(
    raw,
    ["version", "description", ...WORLD_FIELDS.map((f) => f.key)],
    "",
  );
  return { conf, problems: c.problems };
}

function checkLayer(c: Checker, raw: unknown, key: NoiseKey): NoiseLayer {
  const d = DEFAULTS.noise.layers[key];
  const p = `layers.${key}`;
  if (!isObject(raw)) {
    c.note(p, "missing or not an object, set to the default");
    return structuredClone(d);
  }
  let octaves = structuredClone(d.octaves);
  // An empty list is a flat layer: 0.5 everywhere (noiseAt).
  if (!Array.isArray(raw.octaves)) {
    c.note(`${p}.octaves`, "not a list of octaves, set to the default");
  } else {
    octaves = raw.octaves.map((o, i) => {
      const op = `${p}.octaves[${i}]`;
      if (!isObject(o)) {
        c.note(op, "not an object, set to a=1 f=1 t=0");
        return { a: 1, f: 1, t: 0 };
      }
      c.unknown(o, ["a", "f", "t"], op);
      return {
        a: c.num(o, "a", `${op}.a`, 1, { min: -1e6, max: 1e6 }),
        f: c.num(o, "f", `${op}.f`, 1, { min: 0, max: 1e6 }),
        t: c.num(o, "t", `${op}.t`, 0, { min: -1e9, max: 1e9 }),
      };
    });
    if (octaves.length && octaves.reduce((s, o) => s + o.a, 0) === 0) {
      c.note(`${p}.octaves`, "amplitudes add up to 0, set to the default");
      octaves = structuredClone(d.octaves);
    }
  }
  let big: NoiseLayer["big"] = null;
  if (raw.big !== null && raw.big !== undefined) {
    if (!isObject(raw.big)) c.note(`${p}.big`, "not an object or null, dropped");
    else {
      c.unknown(raw.big, ["period", "a", "t"], `${p}.big`);
      big = {
        period: c.num(raw.big, "period", `${p}.big.period`, 400, {
          min: 0.0001,
          max: 1e9,
        }),
        a: c.num(raw.big, "a", `${p}.big.a`, 0.1, { min: -100, max: 100 }),
        t: c.num(raw.big, "t", `${p}.big.t`, 0, { min: -1e9, max: 1e9 }),
      };
    }
  } else if (raw.big === undefined) c.note(`${p}.big`, "missing, set to null");
  let fold = d.fold;
  if ((FOLDS as readonly unknown[]).includes(raw.fold)) {
    fold = raw.fold as NoiseLayer["fold"];
  } else {c.note(
      `${p}.fold`,
      `${JSON.stringify(raw.fold)} is not one of ${
        FOLDS.join(", ")
      }, set to the default`,
    );}
  c.unknown(raw, ["octaves", "big", "fold"], p);
  return { octaves, big, fold };
}

export function checkNoise(
  raw: unknown,
): { conf: NoiseConf; problems: string[] } {
  const c = new Checker("noise");
  if (!isObject(raw)) {
    return {
      conf: structuredClone(DEFAULTS.noise),
      problems: ["noise: not a JSON object, set to the defaults"],
    };
  }
  const version = c.version(raw);
  const layersRaw = isObject(raw.layers) ? raw.layers : {};
  if (!isObject(raw.layers)) c.note("layers", "missing, set to the defaults");
  const layers = {} as Record<NoiseKey, NoiseLayer>;
  for (const k of NOISE_KEYS) layers[k] = checkLayer(c, layersRaw[k], k);
  c.unknown(layersRaw, NOISE_KEYS, "layers");
  c.unknown(raw, ["version", "layers"], "");
  return { conf: { version, layers }, problems: c.problems };
}

export function checkRelief(
  raw: unknown,
): { conf: ReliefConf; problems: string[] } {
  const c = new Checker("relief");
  const d = DEFAULTS.relief;
  if (!isObject(raw)) {
    return {
      conf: structuredClone(d),
      problems: ["relief: not a JSON object, set to the defaults"],
    };
  }
  const version = c.version(raw);
  const sub = <T>(key: string, specs: MapField[], fb: T): T => {
    if (!isObject(raw[key])) {
      c.note(key, "missing, set to the defaults");
      return structuredClone(fb);
    }
    // the river settings added later are optional: an old file keeps the straight river without a note
    const old = Object.fromEntries(
      PEAK_OPTIONAL.map((k) => [k, (fb as Record<string, unknown>)[k]]),
    );
    const given = key === "peak" ? { ...old, ...(raw[key] as Raw) } : raw[key] as Raw;
    c.unknown(raw[key] as Raw, specs.map((f) => f.key), key);
    return fields(c, given as Raw, specs, fb, `${key}.`);
  };
  const peak = sub("peak", PEAK_FIELDS, d.peak);
  const curve = sub("curve", CURVE_FIELDS, d.curve);
  const types: ReliefConf["types"] = {};
  const rawTypes = isObject(raw.types) ? raw.types : null;
  if (!rawTypes || Object.keys(rawTypes).length === 0) {
    c.note("types", "missing, set to the defaults");
    Object.assign(types, structuredClone(d.types));
  } else {
    // Before version 2 of the relief file: breaks, levels and 7 band segments per type.
    const legacy = Object.values(rawTypes).some((v) => isObject(v));
    if (legacy) {
      c.note(
        "types",
        "band segments (breaks, levels) converted to curve points",
      );
    }
    for (const [name, typeRaw] of Object.entries(rawTypes)) {
      const tp = `types.${name}`;
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(name)) {
        c.note(tp, "bad name (letters, digits, _ and -), dropped");
        continue;
      }
      const fb = d.types[name] ?? d.types.Coli;
      const pts = legacy && isObject(typeRaw)
        ? legacyCurve(raw, typeRaw)
        : typeRaw;
      types[name] = checkCurve(c, pts, tp, fb);
    }
  }
  const conf: ReliefConf = {
    version,
    peak,
    curve,
    types,
    ...fields(c, raw, RELIEF_FIELDS, {
      ridgeMountain: d.ridgeMountain,
      ridgeAll: d.ridgeAll,
      gain: d.gain,
    }, ""),
  };
  c.unknown(raw, [
    "version",
    "peak",
    "curve",
    "types",
    ...(Object.values(rawTypes ?? {}).some(isObject) ? ["breaks", "levels"] : []),
    ...RELIEF_FIELDS.map((f) => f.key),
  ], "");
  return { conf, problems: c.problems };
}

/** A relief curve read: at least two points at two bytes, sorted by byte. */
function checkCurve(
  c: Checker,
  raw: unknown,
  path: string,
  fb: CurvePoint[],
): CurvePoint[] {
  if (!Array.isArray(raw)) {
    c.note(path, "not a list of points, set to the default");
    return structuredClone(fb);
  }
  const out: CurvePoint[] = [];
  raw.forEach((p, i) => {
    const pp = `${path}[${i}]`;
    if (!isObject(p)) return c.note(pp, "not a point { byte, lvl }, dropped");
    const byte = c.num(p, "byte", `${pp}.byte`, NaN, { min: -1e4, max: 1e4 });
    const lvl = c.num(p, "lvl", `${pp}.lvl`, NaN, { min: -1e6, max: 1e6 });
    if (Number.isNaN(byte) || Number.isNaN(lvl)) return c.note(pp, "dropped");
    if (p.pin !== undefined && typeof p.pin !== "boolean") {
      c.note(`${pp}.pin`, "not true or false, set to false");
    }
    c.unknown(p, ["byte", "lvl", "pin"], pp);
    out.push({ byte, lvl, pin: p.pin === true });
  });
  if (new Set(out.map((p) => p.byte)).size < 2) {
    c.note(path, "needs points at two bytes at least, set to the default");
    return structuredClone(fb);
  }
  const sorted = sortedPoints(out);
  if (sorted.some((p, i) => p !== out[i])) {
    c.note(path, "points sorted by byte");
  }
  return sorted;
}

/**
 * A type of the old relief file as curve points: each run of bands with the
 * same segment becomes one line (its levels at the band ends), and the
 * game's exact levels at W2 and M1 become pinned points.
 */
function legacyCurve(raw: Raw, segs: Raw): CurvePoint[] {
  const KEYS = ["Z", "W1", "W2", "P0", "P1", "P2", "M1", "M2", "T"];
  const OLD = [0, 32, 64, 64, 96, 160, 196, 224, 500];
  const OLD_LVL = [-144, -32, 79, 80, 96, 128, 196, 324, 1476];
  const table = (key: string, fb: number[]) =>
    Object.fromEntries(KEYS.map((k, i) => {
      const v = isObject(raw[key]) ? (raw[key] as Raw)[k] : undefined;
      return [k, typeof v === "number" && Number.isFinite(v) ? v : fb[i]];
    }));
  const X = table("breaks", OLD), Y = table("levels", OLD_LVL);
  // Band, its first and last byte as genLvlScale picks it.
  const bands: [string, string, string][] = [
    ["Z_W1", "Z", "W1"],
    ["W1_W2", "W1", "W2"],
    ["P0_P1", "W2", "P1"],
    ["P1_P2", "P1", "P2"],
    ["P2_M1", "P2", "M1"],
    ["M1_M2", "M1", "M2"],
    ["M2_T", "M2", "T"],
  ];
  const seg = (k: string) => {
    const s = isObject(segs[k]) ? segs[k] as Raw : {};
    const pair = (v: unknown, fb: [string, string]): [string, string] =>
      Array.isArray(v) && v.length === 2 && KEYS.includes(v[0]) &&
        KEYS.includes(v[1])
        ? [v[0], v[1]]
        : fb;
    const band = bands.find((b) => b[0] === k)!;
    const own: [string, string] = [band[1] === "W2" ? "P0" : band[1], band[2]];
    return {
      from: pair(s.from, own),
      to: pair(s.to, own),
      add: typeof s.add === "number" ? s.add : 0,
    };
  };
  const out: CurvePoint[] = [];
  const push = (byte: number, lvl: number, pin = false) => {
    const last = out[out.length - 1];
    if (last && last.byte === byte && last.lvl === lvl) last.pin ||= pin;
    else out.push({ byte, lvl, pin });
  };
  let i = 0;
  while (i < bands.length) {
    const s = seg(bands[i][0]);
    let j = i;
    // A run never crosses the coast (band 2) or the mountain foot (band 5): their pins go between.
    while (
      j + 1 < bands.length && j + 1 !== 2 && j + 1 !== 5 &&
      JSON.stringify(seg(bands[j + 1][0])) === JSON.stringify(s)
    ) j++;
    const d0 = X[s.from[0]],
      d1 = X[s.from[1]],
      r0 = Y[s.to[0]],
      r1 = Y[s.to[1]];
    const line = (x: number) =>
      (d1 === d0 ? r0 : r0 + (r1 - r0) * ((x - d0) / (d1 - d0))) + s.add;
    if (i === 2) push(X.W2, Y.P0, true);
    if (i === 5) push(X.M1, Y.M1, true);
    push(X[bands[i][1]], line(X[bands[i][1]]));
    push(X[bands[j][2]], line(X[bands[j][2]]));
    i = j + 1;
  }
  return out;
}

/** Identifiers allowed in a colour expression. */
const EXPR_NAMES = new Set(["lvl", "flore"]);

/** null when `expr` is a valid colour expression, else why not. */
export function checkColorExpr(expr: string): string | null {
  if (!expr.trim()) return "empty";
  if (!/^[\w\s.+\-*/%()&|^<>?:=!~]*$/.test(expr)) {
    return "only numbers, lvl, flore and + - * / % ( ) & | ^ < > ? : = ! ~";
  }
  for (const m of expr.matchAll(/[A-Za-z_]\w*/g)) {
    if (!EXPR_NAMES.has(m[0]) && !/^\d/.test(m[0])) {
      return `unknown name "${m[0]}" (lvl and flore only)`;
    }
  }
  try {
    const fn = new Function("lvl", "flore", `return (${expr});`) as (
      l: number,
      f: number,
    ) => number;
    for (const lvl of [0, 64, 128, 255]) {
      const v = fn(lvl, 0);
      if (typeof v !== "number" || Number.isNaN(v)) {
        return `gives ${String(v)} for lvl ${lvl}`;
      }
    }
  } catch (e) {
    return (e as Error).message;
  }
  return null;
}

export function checkBiomes(
  raw: unknown,
  lvlTypes: readonly string[],
): { conf: BiomesConf; problems: string[] } {
  const c = new Checker("biomes");
  const d = DEFAULTS.biomes;
  if (!isObject(raw)) {
    return {
      conf: structuredClone(d),
      problems: ["biomes: not a JSON object, set to the defaults"],
    };
  }
  const version = c.version(raw);
  const scal = fields(c, raw, BIOME_FIELDS, {
    saturation: d.saturation,
    beachBand: d.beachBand,
  }, "");

  let list: BiomeDef[] = [];
  if (!Array.isArray(raw.biomes) || !raw.biomes.length) {
    c.note("biomes", "not a list of biomes, set to the defaults");
    list = structuredClone(d.biomes);
  } else {
    const ids = new Set<string>();
    raw.biomes.forEach((b, i) => {
      const p = `biomes[${i}]`;
      if (!isObject(b)) return c.note(p, "not an object, dropped");
      const id = typeof b.id === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(b.id)
        ? b.id
        : null;
      if (!id) {
        return c.note(
          `${p}.id`,
          `bad id ${JSON.stringify(b.id)} (letters, digits, _ and -), dropped`,
        );
      }
      if (ids.has(id)) return c.note(`${p}.id`, `"${id}" twice, dropped`);
      ids.add(id);
      let lvlType = typeof b.lvlType === "string" ? b.lvlType : "";
      if (!lvlTypes.includes(lvlType)) {
        c.note(
          `${p}.lvlType`,
          `"${lvlType}" is not a relief type (${lvlTypes.join(", ")}), set to ${
            lvlTypes[0]
          }`,
        );
        lvlType = lvlTypes[0];
      }
      const rgb =
        (Array.isArray(b.rgb) && b.rgb.length === 3 ? b.rgb : ["0", "0", "0"])
          .map((e, k) => {
            const expr = typeof e === "number"
              ? String(e)
              : typeof e === "string"
              ? e
              : "";
            const err = checkColorExpr(expr);
            if (err) {
              c.note(
                `${p}.rgb[${k}]`,
                `${JSON.stringify(e)}: ${err}, set to 0`,
              );
              return "0";
            }
            return expr;
          }) as [string, string, string];
      if (!Array.isArray(b.rgb) || b.rgb.length !== 3) {
        c.note(`${p}.rgb`, "not three expressions, set to black");
      }
      c.unknown(b, ["id", "name", "lvlType", "rgb"], p);
      list.push({
        id,
        name: typeof b.name === "string" ? b.name : id,
        lvlType,
        rgb,
      });
    });
    if (!list.length) list = structuredClone(d.biomes);
  }
  const ids = list.map((b) => b.id);
  const pick = (v: unknown, path: string, fb: string): string => {
    if (typeof v === "string" && ids.includes(v)) return v;
    const to = ids.includes(fb) ? fb : ids[0];
    c.note(path, `${JSON.stringify(v)} is not a biome id, set to ${to}`);
    return to;
  };
  const sr = isObject(raw.special) ? raw.special : {};
  if (!isObject(raw.special)) c.note("special", "missing, set to the defaults");
  const special = {} as BiomesConf["special"];
  for (const k of SPECIAL_BIOMES) {
    special[k] = pick(sr[k], `special.${k}`, d.special[k]);
  }
  c.unknown(sr, SPECIAL_BIOMES, "special");

  const mr = Array.isArray(raw.matrix) && raw.matrix.length === 8
    ? raw.matrix
    : null;
  if (!mr) c.note("matrix", "not 8 rows, set to the default");
  const matrix = Array.from({ length: 8 }, (_, t) => {
    const row = mr && Array.isArray(mr[t]) && mr[t].length === 8
      ? mr[t] as unknown[]
      : null;
    if (mr && !row) {
      c.note(`matrix[${t}]`, "not 8 biome ids, set to the default");
    }
    return Array.from(
      { length: 8 },
      (_, h) =>
        row
          ? pick(row[h], `matrix[${t}][${h}]`, d.matrix[t][h])
          : (ids.includes(d.matrix[t][h]) ? d.matrix[t][h] : ids[0]),
    );
  });
  c.unknown(raw, [
    "version",
    "special",
    "matrix",
    "biomes",
    ...BIOME_FIELDS.map((f) => f.key),
  ], "");
  return {
    conf: { version, ...scal, special, matrix, biomes: list },
    problems: c.problems,
  };
}

function checkDeposits(c: Checker, raw: unknown, biomeIds: readonly string[]): DepositsConf | undefined {
  if (!isObject(raw)) return void c.note("deposits", "not an object, dropped");
  const p = "deposits", list = (v: unknown, name: string): Raw[] => (Array.isArray(v) ? v.filter(isObject) : (c.note(`${p}.${name}`, "not a list, set to empty"), []));
  const size = Array.isArray(raw.size) ? raw.size : [];
  const lo = Math.min(60, Math.max(1, Number(size[0]) || 4)), hi = Math.min(60, Math.max(lo, Number(size[1]) || lo));
  if (lo !== size[0] || hi !== size[1]) c.note(`${p}.size`, `not [min, max] from 1 to 60, set to [${lo}, ${hi}]`);
  const cell = c.num(raw, "cell", `${p}.cell`, 64, { min: 8, max: 1024, int: true });
  // a patch reaches the cells next to its own, not farther
  if (hi * 1.5 > cell) c.note(`${p}.size`, "a patch is larger than its cell: it will be cut");
  return {
    cell,
    chance: c.num(raw, "chance", `${p}.chance`, 0.6, { min: 0, max: 1 }),
    size: [lo, hi],
    clear: c.num(raw, "clear", `${p}.clear`, 0, { min: 0, max: 1e4 }),
    kinds: list(raw.kinds, "kinds").map((k, i) => ({
      ore: String(k.ore ?? ""),
      b: (Array.isArray(k.b) ? k.b : []).map(String).filter((id) => biomeIds.includes(id) || (c.note(`${p}.kinds[${i}].b`, `"${id}" is not a biome id, dropped`), false)),
      weight: c.num(k, "weight", `${p}.kinds[${i}].weight`, 1, { min: 0, max: 1000 }),
      ...(k.chance !== undefined && { chance: c.num(k, "chance", `${p}.kinds[${i}].chance`, 1, { min: 0, max: 1 }) }),
      ...(Array.isArray(k.size) && { size: [Math.max(1, Math.min(60, Number(k.size[0]) || 4)), Math.max(1, Math.min(60, Number(k.size[1]) || 4))] as [number, number] }),
      ...(Array.isArray(k.amount) && { amount: [Math.max(20, Math.min(1e5, Number(k.amount[0]) || 60)), Math.max(20, Math.min(1e5, Number(k.amount[1]) || 600))] as [number, number] }),
      ...(Array.isArray(k.total) && { total: [Math.max(1, Math.min(1e7, Number(k.total[0]) || 200)), Math.max(1, Math.min(1e7, Number(k.total[1]) || 2000))] as [number, number] }),
      ...(k.from !== undefined && { from: c.num(k, "from", `${p}.kinds[${i}].from`, 0, { min: 0, max: 1e4 }) }),
    })),
    start: list(raw.start, "start").map((s, i) => ({
      ore: String(s.ore ?? ""),
      x: c.num(s, "x", `${p}.start[${i}].x`, 0, { min: -200, max: 200, int: true }),
      y: c.num(s, "y", `${p}.start[${i}].y`, 0, { min: -200, max: 200, int: true }),
      r: c.num(s, "r", `${p}.start[${i}].r`, 6, { min: 1, max: 60 }),
    })),
  };
}

export function checkItems(
  raw: unknown,
  biomeIds: readonly string[],
): { conf: ItemsConf; problems: string[] } {
  const c = new Checker("items");
  if (!isObject(raw)) {
    return {
      conf: structuredClone(DEFAULTS.items),
      problems: ["items: not a JSON object, set to the defaults"],
    };
  }
  const version = c.version(raw);
  const items: ItemDef[] = [];
  if (!Array.isArray(raw.items)) c.note("items", "not a list, set to empty");
  else {
    raw.items.forEach((it, i) => {
      const p = `items[${i}]`;
      if (!isObject(it)) return c.note(p, "not an object, dropped");
      const key = typeof it.key === "string" ? it.key.trim() : "";
      if (!key) return c.note(`${p}.key`, "missing item key, dropped");
      const b = (Array.isArray(it.b) ? it.b : []).map(String).filter((id) => {
        if (biomeIds.includes(id)) return true;
        c.note(`${p}.b`, `"${id}" is not a biome id, dropped`);
        return false;
      });
      const l: [number, number] =
        Array.isArray(it.l) && it.l.length === 2 && it.l.every((v) =>
            typeof v === "number" && Number.isFinite(v)
          )
          ? [it.l[0], it.l[1]]
          : (c.note(`${p}.l`, "not [min, max], set to [0, 255]"), [0, 255]);
      const fr = isObject(it.flore) ? it.flore : {};
      if (!isObject(it.flore)) c.note(`${p}.flore`, "missing, set to mod 32 eq 0");
      const flore = {
        mod: c.num(fr, "mod", `${p}.flore.mod`, 32, {
          min: 1,
          max: 1e6,
          int: true,
        }),
        eq: c.num(fr, "eq", `${p}.flore.eq`, 0, {
          min: 0,
          max: 1e6,
          int: true,
        }),
        min: c.num(fr, "min", `${p}.flore.min`, 0, { min: -1e6, max: 1e6 }),
        max: c.num(fr, "max", `${p}.flore.max`, 255, { min: -1e6, max: 1e6 }),
      };
      c.unknown(fr, ["mod", "eq", "min", "max"], `${p}.flore`);
      c.unknown(it, ["b", "l", "flore", "key", "cFilter"], p);
      items.push({
        b,
        l,
        flore,
        key,
        cFilter: typeof it.cFilter === "string" ? it.cFilter : "",
      });
    });
  }
  c.unknown(raw, ["version", "items", "deposits", "banks"], "");
  const deposits = raw.deposits === undefined ? undefined : checkDeposits(c, raw.deposits, biomeIds);
  let banks: BanksConf | undefined;
  if (isObject(raw.banks)) {
    banks = {
      river: c.num(raw.banks, "river", "banks.river", 1, { min: 0, max: 20 }),
      sea: c.num(raw.banks, "sea", "banks.sea", 0, { min: 0, max: 100 }),
      keep: (Array.isArray(raw.banks.keep) ? raw.banks.keep : []).map(String).filter(Boolean),
    };
  } else if (raw.banks !== undefined) c.note("banks", "not an object, dropped");
  return { conf: { version, items, ...(deposits && { deposits }), ...(banks && { banks }) }, problems: c.problems };
}

/** Each file checked in turn (biomes need the relief types, items the biome ids). */
export function checkMapConf(
  raw: Partial<Record<MapFileKey, unknown>>,
): { conf: MapConf; problems: string[] } {
  const world = checkWorld(raw.world);
  const noise = checkNoise(raw.noise);
  const relief = checkRelief(raw.relief);
  const biomes = checkBiomes(raw.biomes, Object.keys(relief.conf.types));
  const items = checkItems(raw.items, biomes.conf.biomes.map((b) => b.id));
  return {
    conf: {
      world: world.conf,
      noise: noise.conf,
      relief: relief.conf,
      biomes: biomes.conf,
      items: items.conf,
    },
    problems: [
      ...world.problems,
      ...noise.problems,
      ...relief.problems,
      ...biomes.problems,
      ...items.problems,
    ],
  };
}

/** Parses the files of a config folder (a missing or broken file takes the defaults) and checks them. */
export function parseMapFiles(
  files: Partial<MapFiles>,
): { conf: MapConf; problems: string[] } {
  const raw: Partial<Record<MapFileKey, unknown>> = {};
  const parseProblems: string[] = [];
  for (const k of MAP_FILES) {
    const text = files[k];
    if (text === undefined) {
      parseProblems.push(`${k}.json: missing, made from the defaults`);
      raw[k] = structuredClone(DEFAULTS[k]);
      continue;
    }
    try {
      raw[k] = JSON.parse(text);
    } catch (e) {
      parseProblems.push(
        `${k}.json: invalid JSON (${
          (e as Error).message
        }), set to the defaults`,
      );
      raw[k] = structuredClone(DEFAULTS[k]);
    }
  }
  const { conf, problems } = checkMapConf(raw);
  return { conf, problems: [...parseProblems, ...problems] };
}

// ---------- stable format ----------

/** One-line JSON with spaces: { "a": 1, "b": [1, 2] }. */
export function inline(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(inline).join(", ")}]`;
  if (isObject(v)) {
    const parts = Object.entries(v).map(([k, x]) =>
      `${JSON.stringify(k)}: ${inline(x)}`
    );
    return parts.length ? `{ ${parts.join(", ")} }` : "{}";
  }
  return JSON.stringify(v);
}

/** `"key": value` lines at an indent, comma-separated. */
const block = (entries: [string, string][], indent: string): string =>
  entries.map(([k, v]) => `${indent}${JSON.stringify(k)}: ${v}`).join(",\n");

function formatWorld(w: WorldConf): string {
  const keys = ["version", "description", ...WORLD_FIELDS.map((f) => f.key)];
  return `{\n${
    block(keys.map((k) => [k, JSON.stringify((w as unknown as Raw)[k])]), "  ")
  }\n}\n`;
}

function formatNoise(n: NoiseConf): string {
  const layers = NOISE_KEYS.map((k): [string, string] => {
    const l = n.layers[k];
    const octs = l.octaves.map((o) =>
      `        ${inline({ a: o.a, f: o.f, t: o.t })}`
    ).join(",\n");
    const big = l.big
      ? inline({ period: l.big.period, a: l.big.a, t: l.big.t })
      : "null";
    return [
      k,
      `{\n      "fold": ${
        JSON.stringify(l.fold)
      },\n      "big": ${big},\n      "octaves": ${
        octs ? `[\n${octs}\n      ]` : "[]"
      }\n    }`,
    ];
  });
  return `{\n  "version": ${n.version},\n  "layers": {\n${
    block(layers, "    ")
  }\n  }\n}\n`;
}

function formatRelief(r: ReliefConf): string {
  const pick = <T extends object>(o: T, specs: MapField[]) =>
    Object.fromEntries(specs.map((f) => [f.key, (o as Raw)[f.key]]));
  const point = (p: CurvePoint) =>
    inline(
      p.pin
        ? { byte: p.byte, lvl: p.lvl, pin: true }
        : { byte: p.byte, lvl: p.lvl },
    );
  const types = Object.entries(r.types).map(([name, pts]): [string, string] => [
    name,
    `[\n${pts.map((p) => `      ${point(p)}`).join(",\n")}\n    ]`,
  ]);
  const entries: [string, string][] = [
    ["version", JSON.stringify(r.version)],
    [
      "peak",
      `{\n${
        block(
          PEAK_FIELDS.map((
            f,
          ) => [f.key, JSON.stringify(pick(r.peak, PEAK_FIELDS)[f.key])]),
          "    ",
        )
      }\n  }`,
    ],
    ["curve", inline(pick(r.curve, CURVE_FIELDS))],
    ["types", `{\n${block(types, "    ")}\n  }`],
    ...RELIEF_FIELDS.map((
      f,
    ): [string, string] => [
      f.key,
      JSON.stringify((r as unknown as Raw)[f.key]),
    ]),
  ];
  return `{\n${block(entries, "  ")}\n}\n`;
}

function formatBiomes(b: BiomesConf): string {
  const entries: [string, string][] = [
    ["version", JSON.stringify(b.version)],
    ...BIOME_FIELDS.map((
      f,
    ): [string, string] => [
      f.key,
      JSON.stringify((b as unknown as Raw)[f.key]),
    ]),
    [
      "special",
      inline(Object.fromEntries(SPECIAL_BIOMES.map((k) => [k, b.special[k]]))),
    ],
    [
      "matrix",
      `[\n${b.matrix.map((row) => `    ${inline(row)}`).join(",\n")}\n  ]`,
    ],
    [
      "biomes",
      `[\n${
        b.biomes.map((x) =>
          `    ${
            inline({ id: x.id, name: x.name, lvlType: x.lvlType, rgb: x.rgb })
          }`
        ).join(",\n")
      }\n  ]`,
    ],
  ];
  return `{\n${block(entries, "  ")}\n}\n`;
}

function formatItems(i: ItemsConf): string {
  const rows = i.items.map((x) =>
    `    ${
      inline({
        b: x.b,
        l: x.l,
        flore: {
          mod: x.flore.mod,
          eq: x.flore.eq,
          min: x.flore.min,
          max: x.flore.max,
        },
        key: x.key,
        cFilter: x.cFilter,
      })
    }`
  );
  return `{\n  "version": ${i.version},\n  "items": [\n${
    rows.join(",\n")
  }\n  ]${i.deposits ? `,\n  "deposits": ${formatDeposits(i.deposits)}` : ""}${i.banks ? `,\n  "banks": ${inline(i.banks)}` : ""}\n}\n`;
}

function formatDeposits(d: DepositsConf): string {
  const rows = (l: unknown[]) => (l.length ? `[\n${l.map((x) => `      ${inline(x)}`).join(",\n")}\n    ]` : "[]");
  return `{\n    "cell": ${d.cell},\n    "chance": ${d.chance},\n    "size": ${inline(d.size)},\n    "clear": ${d.clear},\n    "kinds": ${rows(d.kinds)},\n    "start": ${rows(d.start)}\n  }`;
}

export function formatMapFile(key: MapFileKey, conf: MapConf): string {
  switch (key) {
    case "world":
      return formatWorld(conf.world);
    case "noise":
      return formatNoise(conf.noise);
    case "relief":
      return formatRelief(conf.relief);
    case "biomes":
      return formatBiomes(conf.biomes);
    case "items":
      return formatItems(conf.items);
  }
}

export function formatMapFiles(conf: MapConf): MapFiles {
  return Object.fromEntries(
    MAP_FILES.map((k) => [k, formatMapFile(k, conf)]),
  ) as MapFiles;
}
