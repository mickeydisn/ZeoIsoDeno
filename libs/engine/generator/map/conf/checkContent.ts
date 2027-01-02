/** The checks of the biomes and items, and of a whole map config. */
import { isObject } from "../../../core/json.ts";
import { type BiomeDef, type BiomesConf, type ItemDef, type BanksConf, type DepositsConf, type ItemsConf, MAP_FILES, type MapConf, type MapFileKey, type MapFiles, SPECIAL_BIOMES } from "../types.ts";
import { BIOME_FIELDS, CLIMATE_FIELDS } from "./fields.ts";
import { NO_CLIMATE } from "../terrain/climate.ts";
import { DEFAULTS } from "./defaults.ts";
import { Checker, type Raw, checkNoise, checkWorld, fields } from "./checker.ts";
import { checkRelief } from "./checkRelief.ts";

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
    "climate",
  ], "");
  return {
    conf: { version, ...scal, special, matrix, biomes: list, ...(isObject(raw.climate) && { climate: fields(c, raw.climate, CLIMATE_FIELDS, NO_CLIMATE, "climate.") }) },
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
