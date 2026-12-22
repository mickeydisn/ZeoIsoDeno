/**
 * City generator config files: iso-config/generator-city/<name>.json.
 *
 * A file is a CityPathParam (below) plus `version` and an optional
 * `description`. This module is pure and browser-safe: the City Config Editor
 * (apps/generator-city), its server and the game share it, so they read
 * and write the same format.
 *
 *   checkCityConf(raw)   -> { conf, problems }  (conf always usable: missing or
 *                           bad values fall back to the defaults, and are listed)
 *   formatCityConf(conf) -> stable JSON text: fixed key order, so saving an
 *                           unchanged config rewrites the same bytes.
 */
import { isObject } from "../../core/json.ts";
import { CITY_CONF_VERSION } from "../../config/paths.ts";

// ---------- the city parameters (was iso-game/map/generator/city/pathConfig.ts) ----------

export type CityPathParam = {
  count: number;
  mainRoad: CityPathParamSection_MainRoad;
  crossingRoad: CityPathParamSection_Cross;
  connectRoad: CityPathParamSection_Connect;
  mainBuilding: CityPathParamSection_Building;
  /** Themed parts of the city (sim/districts.ts). None: `mainBuilding.buildList` everywhere. */
  districts?: CityDistrict[];
};

/** A slice of the city round its start, with its own buildings (stone, tech, colony...). */
export type CityDistrict = {
  name: string;
  /** Building ids, used in turn. */
  buildList: string[];
};

/** How many districts a city can hold. */
export const DISTRICTS_MAX = 8;

export type CityPathParamSection = {
  length: number;
  minDist: number;
  color: [number, number, number];
  color2: [number, number, number];

  powerCost: number;
  powerIter: number;
};

export type CityPathParamSectionGrow = CityPathParamSection & {
  alphaStep: number;
  crossDist: number;
  extend: boolean;
  fareKeep: number;
  fareDepthLimit: number;
};

export type CityPathParamSection_MainRoad = CityPathParamSectionGrow;

export type CityPathParamSection_Cross = CityPathParamSectionGrow & {
  powerCondition: number;
};
export type CityPathParamSection_Building = CityPathParamSectionGrow & {
  count: number;
  powerCondition: number;
  buildList: string[];
};

export type CityPathParamSection_Connect = CityPathParamSection;

export const DEFAULT_CITY_PARAM: CityPathParam = {
  count: 40,
  mainRoad: {
    length: 18,
    crossDist: 20,
    minDist: 15,
    color: [64, 64, 64],
    color2: [46, 46, 46],

    alphaStep: 5,
    extend: true,
    fareKeep: 3,
    fareDepthLimit: 2,

    powerCost: 1,
    powerIter: 10,
  },
  crossingRoad: {
    length: 18,
    crossDist: 20,
    minDist: 14,
    color: [64, 64, 64],
    color2: [50, 50, 64],

    alphaStep: 4,
    extend: false,
    fareKeep: 1,
    fareDepthLimit: 3,

    powerCondition: 3,
    powerCost: -2,
    powerIter: 5,
  },
  connectRoad: {
    length: 20,
    minDist: 12,

    color: [64, 64, 64],
    color2: [50, 64, 50],

    powerCost: 1,
    powerIter: 10,
  },

  mainBuilding: {
    buildList: ["shed_a", "homestead_a", "homestead_b", "townhouse_a", "greenhouse_farm_a", "cargo_depot_a"],

    count: 60,
    length: 8,
    crossDist: 0,
    minDist: 2,
    color: [256, 256, 256],
    color2: [64, 64, 64],

    alphaStep: 4,
    extend: false,
    fareKeep: 4,
    fareDepthLimit: 3,

    powerCondition: 3,
    powerCost: -1000,
    powerIter: 0,
  },
};

// ---------- the config file ----------

export type CityConf = CityPathParam & {
  version: number;
  description: string;
  /** A ring of huts round a fire instead of roads and streets (the first age); the city's own steps are not run. */
  camp?: CampConf;
};

/** The camp of the first age (no hut: a bare clearing): its huts, and their distance from the fire (tiles). */
export interface CampConf {
  huts: number;
  radius: number;
}

export type CitySectionKey =
  | "mainRoad"
  | "crossingRoad"
  | "connectRoad"
  | "mainBuilding";
export type CityFieldKind = "int" | "num" | "bool" | "color" | "list";

export interface CityField {
  key: string;
  label: string;
  kind: CityFieldKind;
  min?: number;
  max?: number;
  step?: number;
  hint: string;
  /** Read by nothing in city.ts: kept for the file format only. */
  unused?: boolean;
}

export interface CitySection {
  key: CitySectionKey;
  label: string;
  hint: string;
  fields: CityField[];
}

// ---------- fields ----------

const f = (
  key: string,
  label: string,
  kind: CityFieldKind,
  hint: string,
  range: { min?: number; max?: number; step?: number } = {},
  unused = false,
): CityField => ({
  key,
  label,
  kind,
  hint,
  ...range,
  ...(unused ? { unused } : {}),
});

const LENGTH = f(
  "length",
  "Length",
  "int",
  "Distance in tiles from a node to the points tried around it.",
  { min: 1, max: 200 },
);
const MIN_DIST = f(
  "minDist",
  "Min distance",
  "num",
  "A point closer than this to any node of the graph is dropped.",
  { min: 0, max: 200 },
);
const CROSS_DIST = f(
  "crossDist",
  "Cross distance",
  "num",
  "Joins a node 40+ links away when it is this close (closes a loop). 0 = off.",
  { min: 0, max: 200 },
);
const ALPHA_STEP = f(
  "alphaStep",
  "Directions",
  "int",
  "Points tried around a node, spread over 360°.",
  { min: 1, max: 64 },
);
const EXTEND = f(
  "extend",
  "Extend",
  "bool",
  "On: prefer points far from the far graph (spread out). Off: stay close (fill in).",
);
const FARE_KEEP = f(
  "fareKeep",
  "Keep",
  "int",
  "Points kept after sorting by distance to the near graph.",
  { min: 1, max: 64 },
);
const FARE_DEPTH = f(
  "fareDepthLimit",
  "Near depth",
  "int",
  "Links from the node that still count as the near graph.",
  { min: 0, max: 40 },
);
const POWER_COST = f(
  "powerCost",
  "Power",
  "num",
  "Power added to the new node, then spread along the graph.",
  { min: -10000, max: 10000 },
);
const POWER_ITER = f(
  "powerIter",
  "Power links",
  "int",
  "How many links the power spreads.",
  { min: 0, max: 100 },
);
const COLOR = f(
  "color",
  "Colour",
  "color",
  "Road colour, 3×3 tiles along the path.",
);
const COLOR2 = f(
  "color2",
  "Centre colour",
  "color",
  "Centre line colour (1 tile), and the 5×5 end platform of a road.",
);

export const CITY_SECTIONS: readonly CitySection[] = [
  {
    key: "mainRoad",
    label: "Main road",
    hint:
      "Grows the network from its open ends (nodes with fewer than 2 links).",
    fields: [
      LENGTH,
      MIN_DIST,
      CROSS_DIST,
      ALPHA_STEP,
      EXTEND,
      FARE_KEEP,
      FARE_DEPTH,
      POWER_COST,
      POWER_ITER,
      COLOR,
      COLOR2,
    ],
  },
  {
    key: "crossingRoad",
    label: "Crossing road",
    hint: "Branches off a node with enough power. Tried first at each step.",
    fields: [
      f(
        "powerCondition",
        "Min power",
        "int",
        "A node needs this much power to branch.",
        { min: -10000, max: 10000 },
      ),
      LENGTH,
      MIN_DIST,
      CROSS_DIST,
      ALPHA_STEP,
      EXTEND,
      FARE_KEEP,
      FARE_DEPTH,
      POWER_COST,
      POWER_ITER,
      COLOR,
      COLOR2,
    ],
  },
  {
    key: "connectRoad",
    label: "Connecting road",
    hint:
      "After each road, links its end to a graph node 5+ links away, when one is close enough.",
    fields: [
      f(
        "length",
        "Reach",
        "int",
        "Max distance in tiles to the node it links to.",
        { min: 0, max: 200 },
      ),
      f("minDist", "Min distance", "num", "Not read by the generator.", {
        min: 0,
        max: 200,
      }, true),
      POWER_COST,
      POWER_ITER,
      COLOR,
      COLOR2,
    ],
  },
  {
    key: "mainBuilding",
    label: "Buildings",
    hint:
      "Placed after the roads, next to nodes with 1 to 3 links; a small path joins each one.",
    fields: [
      f("count", "Count", "int", "Buildings placed after the roads.", {
        min: 0,
        max: 500,
      }),
      f(
        "buildList",
        "Types",
        "list",
        "Used in turn. Ids of the game building configs (iso-config/building-config, game: true).",
      ),
      LENGTH,
      MIN_DIST,
      CROSS_DIST,
      ALPHA_STEP,
      EXTEND,
      FARE_KEEP,
      FARE_DEPTH,
      f("powerCondition", "Min power", "int", "Not read by the generator.", {
        min: -10000,
        max: 10000,
      }, true),
      f("powerCost", "Power", "num", "Not read for buildings.", {
        min: -10000,
        max: 10000,
      }, true),
      f("powerIter", "Power links", "int", "Not read for buildings.", {
        min: 0,
        max: 100,
      }, true),
      f(
        "color",
        "Path colour",
        "color",
        "Colour of the path to the building, 3×3 tiles.",
      ),
      f(
        "color2",
        "Path centre",
        "color",
        "Centre line of the path to the building.",
      ),
    ],
  },
];

export const CITY_COUNT_FIELD: CityField = f(
  "count",
  "Road steps",
  "int",
  "Each step adds a crossing road or a main road, then maybe a connecting road.",
  { min: 0, max: 500 },
);

// ---------- defaults ----------

/** The game's DEFAULT_CITY_PARAM as a config (colours clamped to 0..255). */
export function defaultCityConf(): CityConf {
  return checkCityConf({
    ...structuredClone(DEFAULT_CITY_PARAM),
    version: CITY_CONF_VERSION,
    description: "",
  }).conf;
}

/** The CityPathParam the game's City takes (drops version and description). */
export function cityParamOf(conf: CityConf): CityPathParam {
  const { version: _v, description: _d, camp: _c, ...param } = structuredClone(conf);
  return param;
}

// ---------- check ----------


function checkField(
  field: CityField,
  value: unknown,
  fallback: unknown,
  where: string,
  problems: string[],
): unknown {
  const bad = (why: string) => {
    problems.push(`${where}: ${why}`);
    return structuredClone(fallback);
  };
  if (value === undefined) return bad("missing");
  switch (field.kind) {
    case "bool":
      return typeof value === "boolean" ? value : bad("must be true or false");
    case "int":
    case "num": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return bad("must be a number");
      }
      if (field.kind === "int" && !Number.isInteger(value)) {
        return bad("must be a whole number");
      }
      if (field.min !== undefined && value < field.min) {
        return bad(`must be ≥ ${field.min}`);
      }
      if (field.max !== undefined && value > field.max) {
        return bad(`must be ≤ ${field.max}`);
      }
      return value;
    }
    case "color": {
      if (!Array.isArray(value) || value.length !== 3) {
        return bad("must be [r, g, b]");
      }
      if (value.some((c) => typeof c !== "number" || !Number.isFinite(c))) {
        return bad("must be [r, g, b]");
      }
      const clamped = value.map((c: number) =>
        Math.max(0, Math.min(255, Math.round(c)))
      );
      if (clamped.some((c, i) => c !== value[i])) {
        problems.push(`${where}: clamped to 0..255`);
      }
      return clamped;
    }
    case "list": {
      if (
        !Array.isArray(value) ||
        value.some((s) => typeof s !== "string" || !s.trim())
      ) {
        return bad("must be a list of names");
      }
      if (value.length === 0) return bad("needs at least one name");
      return value.map((s: string) => s.trim());
    }
  }
}

/**
 * Checks a parsed file. `conf` is always complete: a missing or bad value
 * takes the default and adds a line to `problems`. Unknown keys are dropped
 * and listed too. The server refuses to save when `problems` is not empty.
 */
export function checkCityConf(
  raw: unknown,
): { conf: CityConf; problems: string[] } {
  const problems: string[] = [];
  const src = isObject(raw) ? raw : (problems.push("not a JSON object"), {});
  const def = DEFAULT_CITY_PARAM as unknown as Record<
    string,
    Record<string, unknown>
  >;

  const version = src.version === CITY_CONF_VERSION
    ? CITY_CONF_VERSION
    : (problems.push(`version: expected ${CITY_CONF_VERSION}`),
      CITY_CONF_VERSION);
  const description = typeof src.description === "string"
    ? src.description
    : (src.description !== undefined &&
      problems.push("description: must be text"),
      "");
  const count = checkField(
    CITY_COUNT_FIELD,
    src.count,
    DEFAULT_CITY_PARAM.count,
    "count",
    problems,
  ) as number;

  const out: Record<string, unknown> = { version, description, count };
  for (const section of CITY_SECTIONS) {
    const rawSec = src[section.key];
    if (!isObject(rawSec)) problems.push(`${section.key}: missing`);
    const secIn = isObject(rawSec) ? rawSec : {};
    const sec: Record<string, unknown> = {};
    for (const field of section.fields) {
      sec[field.key] = checkField(
        field,
        secIn[field.key],
        def[section.key][field.key],
        `${section.key}.${field.key}`,
        problems,
      );
    }
    for (const k of Object.keys(secIn)) {
      if (!section.fields.some((fl) => fl.key === k)) {
        problems.push(`${section.key}.${k}: unknown key, dropped`);
      }
    }
    out[section.key] = sec;
  }
  if (src.camp !== undefined) {
    const c = isObject(src.camp) ? src.camp : {};
    const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
    if (int(c.huts, 0, 16) && int(c.radius, 4, 20)) out.camp = { huts: c.huts, radius: c.radius };
    else problems.push("camp: must be {huts: 0 to 16, radius: 4 to 20}, dropped");
  }
  if (src.districts !== undefined) {
    const list = Array.isArray(src.districts) ? src.districts.slice(0, DISTRICTS_MAX) : [];
    const districts = list.filter((d): d is CityDistrict =>
      isObject(d) && typeof d.name === "string" && Array.isArray(d.buildList) && d.buildList.length > 0 &&
      d.buildList.every((t) => typeof t === "string" && t !== "")
    ).map((d) => ({ name: d.name, buildList: [...d.buildList] }));
    if (!Array.isArray(src.districts) || districts.length !== src.districts.length) {
      problems.push(`districts: each needs a name and a list of buildings (${DISTRICTS_MAX} at most), bad ones dropped`);
    }
    if (districts.length) out.districts = districts;
  }
  const known = new Set([
    "districts",
    "camp",
    "version",
    "description",
    "count",
    ...CITY_SECTIONS.map((s) => s.key),
  ]);
  for (const k of Object.keys(src)) {
    if (!known.has(k)) problems.push(`${k}: unknown key, dropped`);
  }
  return { conf: out as CityConf, problems };
}

// ---------- format ----------

const IND = "  ";

/** Stable JSON: fixed key order, colours on one line, one building type per line. */
export function formatCityConf(conf: CityConf): string {
  const lines: string[] = ["{"];
  const top: string[] = [
    `${IND}"version": ${JSON.stringify(conf.version)}`,
    `${IND}"description": ${JSON.stringify(conf.description ?? "")}`,
    `${IND}"count": ${JSON.stringify(conf.count)}`,
  ];
  if (conf.camp) {
    top.push(`${IND}"camp": { "huts": ${conf.camp.huts}, "radius": ${conf.camp.radius} }`);
  }
  for (const section of CITY_SECTIONS) {
    const sec = conf[section.key] as unknown as Record<string, unknown>;
    const body = section.fields.map((field) => {
      const v = sec[field.key];
      let text: string;
      if (field.kind === "color") text = `[${(v as number[]).join(", ")}]`;
      else if (field.kind === "list") {
        const items = (v as string[]).map((s) =>
          `${IND}${IND}${IND}${JSON.stringify(s)}`
        );
        text = items.length ? `[\n${items.join(",\n")}\n${IND}${IND}]` : "[]";
      } else text = JSON.stringify(v);
      return `${IND}${IND}"${field.key}": ${text}`;
    });
    top.push(`${IND}"${section.key}": {\n${body.join(",\n")}\n${IND}}`);
  }
  if (conf.districts?.length) {
    const rows = conf.districts.map((d) =>
      `${IND}${IND}{ "name": ${JSON.stringify(d.name)}, "buildList": [${d.buildList.map((t) => JSON.stringify(t)).join(", ")}] }`
    );
    top.push(`${IND}"districts": [\n${rows.join(",\n")}\n${IND}]`);
  }
  lines.push(top.join(",\n"), "}");
  return lines.join("\n") + "\n";
}
