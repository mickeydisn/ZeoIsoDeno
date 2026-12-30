/**
 * City generator config files: iso-config/generator-city/<name>.json.
 *
 * A file is a CityPathParam (params.ts) plus `version` and an optional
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
import { type CityDistrict, type CityPathParam, DEFAULT_CITY_PARAM, DISTRICTS_MAX } from "./params.ts";
import { CITY_COUNT_FIELD, CITY_SECTIONS, type CityField } from "./fields.ts";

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
