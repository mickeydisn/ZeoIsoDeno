/** Checking and writing the rules of the life systems (difficulties, weather, prefabs, their settings). All optional. */
import { isObject } from "../core/json.ts";
import type { DifficultyDef, LifeSettings, PathPoint, PrefabDef, WeatherRules } from "./lifeTypes.ts";
import type { Rules } from "./types.ts";
import type { Reader as RulesReader } from "./rulesReader.ts";
import { readLevelCosts, readLevels, setLevels } from "./levels.ts";
import { readSkills } from "./skills.ts";

/** The reader of rules.ts (what this file needs of it). */
interface Reader {
  bad(where: string, why: string): void;
  num(v: unknown, where: string, def: number, min?: number, max?: number): number;
  str(v: unknown, where: string, def?: string): string;
  list(v: unknown, where: string): unknown[];
}

const NUMBERS: readonly [Exclude<keyof LifeSettings, "foods">, number, number, number][] = [
  // key, default, min, max
  ["nightFrom", 2, 1, 99],
  ["nightWork", 0.5, 0.05, 1],
  ["weatherFrom", 2, 1, 99],
  ["weatherHours", 6, 1, 240],
  ["needsFrom", 3, 1, 99],
  ["winterFood", 1.5, 1, 10],
  ["sleepReach", 40, 1, 1000],
  ["leaveEvery", 120, 5, 36000],
  ["nearCitizens", 150, 0, 100000],
  ["nearRadius", 48, 1, 10000],
];

export function lifeSettings(r: Reader, s: Record<string, unknown>, itemIds: () => Set<string>): LifeSettings {
  const out: LifeSettings = {};
  for (const [key, def, min, max] of NUMBERS) if (s[key] !== undefined) out[key] = r.num(s[key], `settings.${key}`, def, min, max);
  if (s.foods !== undefined) {
    out.foods = r.list(s.foods, "settings.foods").filter((id): id is string => typeof id === "string" && itemIds().has(id));
  }
  return out;
}

/** Difficulties, weather and prefabs, once items, builds and unlocks are read. */
export function lifeRules(r: Reader, src: Record<string, unknown>, rules: Rules) {
  if (src.difficulties !== undefined) {
    const list: DifficultyDef[] = [];
    r.list(src.difficulties, "difficulties").forEach((e, i) => {
      const w = `difficulties[${i}]`;
      if (!isObject(e)) return r.bad(w, "expected an object");
      if (!["easy", "normal", "hard", "expert"].includes(e.id as string)) return r.bad(`${w}.id`, "expected easy, normal, hard or expert");
      list.push({
        id: e.id as DifficultyDef["id"],
        name: r.str(e.name, `${w}.name`),
        text: r.str(e.text, `${w}.text`),
        cost: r.num(e.cost, `${w}.cost`, 1, 0.1, 10),
        hunger: r.num(e.hunger, `${w}.hunger`, 1, 0, 10),
        winter: r.num(e.winter, `${w}.winter`, 1, 0, 10),
        leave: e.leave === true,
      });
    });
    rules.difficulties = list;
  }
  if (src.skills !== undefined) rules.skills = readSkills(r as RulesReader, src.skills, new Set(rules.items.map((i) => i.id)));
  rules.levels = readLevels(r as RulesReader, src.levels);
  if (src.levelCosts !== undefined) rules.levelCosts = readLevelCosts(r as RulesReader, src.levelCosts, new Set(rules.items.map((i) => i.id)));
  setLevels(rules.builds, rules.levels, rules.levelCosts ?? []);
  if (src.weather !== undefined) {
    const x = isObject(src.weather) ? src.weather : {};
    if (!isObject(src.weather)) r.bad("weather", "expected an object");
    const out: WeatherRules = {};
    for (const kind of ["rain", "fog", "snow"] as const) {
      const e = x[kind];
      if (!isObject(e)) continue;
      const w = `weather.${kind}`;
      out[kind] = {
        field: r.num(e.field ?? 1, `${w}.field`, 1, 0, 5),
        walk: r.num(e.walk ?? 1, `${w}.walk`, 1, 0.1, 2),
        chance: r.num(e.chance, `${w}.chance`, 0.1, 0, 1),
      };
    }
    rules.weather = out;
  }
  if (src.prefabs !== undefined) rules.prefabs = prefabs(r, src.prefabs, rules);
}

function prefabs(r: Reader, v: unknown, rules: Rules): PrefabDef[] {
  const out: PrefabDef[] = [];
  const builds = new Set(rules.builds.map((b) => b.id));
  r.list(v, "prefabs").forEach((e, i) => {
    const w = `prefabs[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const p: PrefabDef = { id: r.str(e.id, `${w}.id`), name: r.str(e.name, `${w}.name`), builds: [], paths: [] };
    if (out.some((q) => q.id === p.id)) return r.bad(w, `prefab "${p.id}" twice`);
    if (e.age !== undefined) p.age = Math.floor(r.num(e.age, `${w}.age`, 1, 1, 99));
    if (e.needs !== undefined) {
      p.needs = r.str(e.needs, `${w}.needs`);
      if (!rules.unlocks.some((u) => u.id === p.needs)) r.bad(`${w}.needs`, `unknown unlock "${p.needs}"`);
    }
    const n = (x: unknown, where: string, def: number) => Math.floor(r.num(x ?? def, where, def, -50, 50));
    r.list(e.builds ?? [], `${w}.builds`).forEach((b, j) => {
      const at = `${w}.builds[${j}]`;
      if (!isObject(b) || !builds.has(b.build as string)) return r.bad(at, "unknown build");
      p.builds.push({
        build: b.build as string,
        dx: n(b.dx, `${at}.dx`, 0),
        dy: n(b.dy, `${at}.dy`, 0),
        ...(b.r !== undefined ? { r: n(b.r, `${at}.r`, 0) } : {}),
        ...(b.w !== undefined ? { w: n(b.w, `${at}.w`, 1) } : {}),
        ...(b.h !== undefined ? { h: n(b.h, `${at}.h`, 1) } : {}),
      });
    });
    r.list(e.paths ?? [], `${w}.paths`).forEach((t, j) => {
      const at = `${w}.paths[${j}]`;
      if (!isObject(t)) return r.bad(at, "expected { x, y }");
      const kind = t.kind as PathPoint["kind"];
      p.paths.push({ x: n(t.x, `${at}.x`, 0), y: n(t.y, `${at}.y`, 0), ...(kind ? { kind } : {}) });
    });
    out.push(p);
  });
  return out;
}
