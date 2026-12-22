/** The checks of a map config: the collector of problems, the world and the noise. */
import { isObject } from "../../../core/json.ts";
import { MAP_CONF_VERSION } from "../../../config/paths.ts";
import { FOLDS, NOISE_KEYS, type NoiseConf, type NoiseKey, type NoiseLayer, type WorldConf } from "../types.ts";
import { type MapField, WORLD_FIELDS } from "./fields.ts";
import { DEFAULTS } from "./defaults.ts";

// ---------- checks ----------

export type Raw = Record<string, unknown>;

export class Checker {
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

export function fields<T>(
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
