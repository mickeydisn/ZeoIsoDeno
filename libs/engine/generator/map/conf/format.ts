/** The stable format of a map config's five files. */
import { isObject } from "../../../core/json.ts";
import { type BiomesConf, type CurvePoint, type DepositsConf, type ItemsConf, MAP_FILES, type MapConf, type MapFileKey, type MapFiles, NOISE_KEYS, type NoiseConf, type ReliefConf, SPECIAL_BIOMES, type WorldConf } from "../types.ts";
import { BIOME_FIELDS, CLIMATE_FIELDS, CURVE_FIELDS, type MapField, PEAK_FIELDS, RELIEF_FIELDS, WORLD_FIELDS } from "./fields.ts";
import { type Raw } from "./checker.ts";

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
    // written only when it does something: the files of before stay byte for byte
    ...(b.climate && Object.values(b.climate).some((v) => v) ? [["climate", inline(Object.fromEntries(CLIMATE_FIELDS.map((f) => [f.key, (b.climate as unknown as Raw)[f.key]])))] as [string, string]] : []),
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
