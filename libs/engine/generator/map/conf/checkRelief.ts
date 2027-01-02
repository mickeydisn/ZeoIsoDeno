/** The checks of the relief of a map config. */
import { isObject } from "../../../core/json.ts";
import { type CurvePoint, type ReliefConf, sortedPoints } from "../types.ts";
import { CURVE_FIELDS, type MapField, PEAK_FIELDS, PEAK_OPTIONAL, RELIEF_FIELDS } from "./fields.ts";
import { DEFAULTS } from "./defaults.ts";
import { Checker, type Raw, fields } from "./checker.ts";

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
