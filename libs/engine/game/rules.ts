/**
 * The rules file (iso-config/game-rules/<name>.json): read, checked, written.
 *
 *   checkRules(raw)    -> { rules, problems }  rules is always usable: a bad entry is
 *                         dropped and listed, a missing number takes its default and is listed.
 *   formatRules(rules) -> the stable JSON text (fixed key order, short lines), so saving
 *                         an unchanged file rewrites the same bytes.
 *   say(rules, code, vars) -> the text shown to the player (French, from the file).
 *
 * Same pattern as the city config (@iso-engine/generator/city/conf.ts).
 * Pure: the editor app, the server and the game share it.
 */
import { isObject } from "../core/json.ts";
import { PATH_KINDS } from "./roads.ts";
import { checkMachineLinks, checkMachines, checkMachineSettings } from "./rulesMachines.ts";
import { checkPlanetRules } from "./planetRules.ts";
import { checkWorldRules } from "./worldRules.ts";
import {
  type AgeDef,
  type BuildDef,
  type BuildRole,
  type Condition,
  type ExtractorDef,
  type HarvestRule,
  type ItemDef,
  type ObjectiveDef,
  type OrderDef,
  OBJECTIVE_LINES,
  type ObjectiveLine,
  type Recipe,
  type Rules,
  type Settings,
  type Stack,
  type UnlockDef,
  type WorkshopDef,
} from "./types.ts";

// life systems
import { lifeRules, lifeSettings } from "./lifeRules.ts";

export const RULES_VERSION = 1;

/** The fields of a rules file, in the order they are written. */
export const RULES_KEYS = ["version", "description", "age", "ages", "settings", "items", "recipes", "harvest", "builds", "objectives", "unlocks", "orders", "texts", "start", "biomes", "parts", "relics", "neighbours", "links", "townLevels", "launch", "planets", "travel", "difficulties", "weather", "prefabs"] as const;

/** Every code the game can show, so a file that forgets one is reported. */
export const REQUIRED_TEXTS: readonly string[] = [
  // refusals
  "far",
  "gesture_busy",
  "nothing_here",
  "already_cut",
  "bag_full",
  "not_enough",
  "unknown",
  "no_table",
  "far_table",
  "have_tool",
  "age_low",
  "ground_taken",
  "too_many",
  "few_trees",
  "already_built",
  "path_nothing",
  "depot_full",
  "depot_empty",
  "no_depot",
  "researching",
  "researched",
  "no_job",
  // why a citizen or a building does not work
  "no_citizen",
  "no_post",
  "post_taken",
  "no_path_home",
  "no_depot_built",
  "no_path_depot",
  "under_construction",
  "research_wait",
  "input_empty",
  "output_full",
  // why a workshop or a carrier does not work
  "no_relay",
  "no_porter",
  "no_path_reserve",
  "nothing_to_carry",
  "not_input",
  // paths on water, researches
  "need_bridge",
  "too_much_water",
  "needs_first",
  // a post with no plant left
  "plants_regrow",
  "plants_gone",
];

export const DEFAULT_SETTINGS: Settings = {
  bagSize: 12,
  harvestReach: 2.2,
  placeReach: 6,
  tableReach: 3,
  workReach: 3,
  gestureSeconds: 0.8,
  citizenSpeed: 1.2,
  pathKinds: PATH_KINDS,
  carry: 4,
  dropSeconds: 1,
  arrivalFirst: 8,
  arrivalEvery: 120,
  appealCap: 0.3,
  arrivalDistance: 24,
  windowSeconds: 60,
  bridgeMax: 16,
  teachSeconds: 6,
  mealSeconds: 180,
  dayMinutes: 24,
  monthDays: 1,
  startMonth: 3,
  startHour: 9,
  winterRegrow: 1.6,
  monthNames: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
  seasonNames: ["Printemps", "Été", "Automne", "Hiver"],
  names: ["Ama", "Tolo"],
  // machines
  upgradeBack: 0.5,
  fuelCap: 10,
  beltPerMin: 480,
  beltPower: 1,
};

const ROLES: readonly BuildRole[] = ["table", "fire", "home", "depot", "post", "totem", "house", "workshop", "relay", "school", "nursery", "decor", "launchpad", "other"];

// ---------- small readers ----------


export class Reader {
  problems: string[] = [];

  bad(where: string, why: string) {
    this.problems.push(`${where}: ${why}`);
  }

  num(v: unknown, where: string, def: number, min = -Infinity, max = Infinity): number {
    if (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max) return v;
    this.bad(where, `expected a number between ${min} and ${max}, got ${JSON.stringify(v)}; using ${def}`);
    return def;
  }

  str(v: unknown, where: string, def = ""): string {
    if (typeof v === "string" && v.length > 0) return v;
    this.bad(where, `expected a text, got ${JSON.stringify(v)}`);
    return def;
  }

  /** A text that may be missing (kept as ""). */
  optStr(v: unknown, where: string): string {
    if (v === undefined || v === "") return "";
    return typeof v === "string" ? v : this.str(v, where);
  }

  list(v: unknown, where: string): unknown[] {
    if (Array.isArray(v)) return v;
    this.bad(where, "expected a list");
    return [];
  }

  /** A list of `{ id, n }` whose ids are known (`ids`) and n is a whole number >= 1. */
  stacks(v: unknown, where: string, ids: Set<string>): Stack[] {
    const out: Stack[] = [];
    this.list(v, where).forEach((e, i) => {
      const w = `${where}[${i}]`;
      if (!isObject(e)) return this.bad(w, "expected { id, n }");
      const id = this.str(e.id, `${w}.id`);
      if (!ids.has(id)) return this.bad(w, `unknown item "${id}"`);
      const n = this.num(e.n, `${w}.n`, 1, 1, 100000);
      out.push({ id, n: Math.floor(n) });
    });
    return out;
  }
}

// ---------- check ----------

export function checkRules(raw: unknown): { rules: Rules; problems: string[] } {
  const r = new Reader();
  const src = isObject(raw) ? raw : {};
  if (!isObject(raw)) r.bad("file", "not a JSON object");

  const rules: Rules = {
    version: RULES_VERSION,
    description: r.optStr(src.description, "description"),
    age: 1,
    ages: [],
    settings: { ...DEFAULT_SETTINGS, names: [...DEFAULT_SETTINGS.names] },
    items: [],
    recipes: [],
    harvest: [],
    builds: [],
    objectives: [],
    unlocks: [],
    texts: {},
  };
  if (src.version !== RULES_VERSION) r.bad("version", `expected ${RULES_VERSION}, got ${JSON.stringify(src.version)}`);

  // settings
  if (isObject(src.settings)) {
    const s = src.settings;
    const d = DEFAULT_SETTINGS;
    rules.settings = {
      // life: night, weather, needs, far crowds (the items are not read yet: kept by name)
      ...lifeSettings(r, s, () => new Set((Array.isArray(src.items) ? src.items : []).map((i) => isObject(i) ? String(i.id) : ""))),
      pathKinds: isObject(s.pathKinds) ? { ...d.pathKinds, ...(s.pathKinds as typeof d.pathKinds) } : d.pathKinds,
      bagSize: Math.floor(r.num(s.bagSize, "settings.bagSize", d.bagSize, 1, 200)),
      harvestReach: r.num(s.harvestReach, "settings.harvestReach", d.harvestReach, 0.5, 50),
      placeReach: r.num(s.placeReach, "settings.placeReach", d.placeReach, 0.5, 100),
      tableReach: r.num(s.tableReach, "settings.tableReach", d.tableReach, 0.5, 50),
      workReach: r.num(s.workReach, "settings.workReach", d.workReach, 0.5, 50),
      gestureSeconds: r.num(s.gestureSeconds, "settings.gestureSeconds", d.gestureSeconds, 0.05, 30),
      citizenSpeed: r.num(s.citizenSpeed, "settings.citizenSpeed", d.citizenSpeed, 0.1, 20),
      carry: Math.floor(r.num(s.carry, "settings.carry", d.carry, 1, 1000)),
      dropSeconds: r.num(s.dropSeconds, "settings.dropSeconds", d.dropSeconds, 0, 60),
      arrivalFirst: r.num(s.arrivalFirst, "settings.arrivalFirst", d.arrivalFirst, 0, 3600),
      arrivalEvery: r.num(s.arrivalEvery, "settings.arrivalEvery", d.arrivalEvery, 0, 3600),
      arrivalDistance: r.num(s.arrivalDistance, "settings.arrivalDistance", d.arrivalDistance, 1, 500),
      windowSeconds: r.num(s.windowSeconds, "settings.windowSeconds", d.windowSeconds, 5, 3600),
      bridgeMax: Math.floor(r.num(s.bridgeMax, "settings.bridgeMax", d.bridgeMax, 1, 500)),
      // these came later: a file without them takes the default quietly
      appealCap: s.appealCap === undefined ? d.appealCap : r.num(s.appealCap, "settings.appealCap", d.appealCap, 0, 0.3),
      teachSeconds: s.teachSeconds === undefined ? d.teachSeconds : r.num(s.teachSeconds, "settings.teachSeconds", d.teachSeconds, 0.5, 600),
      mealSeconds: s.mealSeconds === undefined ? d.mealSeconds : r.num(s.mealSeconds, "settings.mealSeconds", d.mealSeconds, 10, 36000),
      // the clock came later too
      dayMinutes: s.dayMinutes === undefined ? d.dayMinutes : r.num(s.dayMinutes, "settings.dayMinutes", d.dayMinutes, 1, 120),
      monthDays: Math.floor(s.monthDays === undefined ? d.monthDays : r.num(s.monthDays, "settings.monthDays", d.monthDays, 1, 100)),
      startMonth: Math.floor(s.startMonth === undefined ? d.startMonth : r.num(s.startMonth, "settings.startMonth", d.startMonth, 1, 12)),
      startHour: s.startHour === undefined ? d.startHour : r.num(s.startHour, "settings.startHour", d.startHour, 0, 24),
      winterRegrow: s.winterRegrow === undefined ? d.winterRegrow : r.num(s.winterRegrow, "settings.winterRegrow", d.winterRegrow, 1, 10),
      seasonNames: Array.isArray(s.seasonNames) && s.seasonNames.length === 4 && s.seasonNames.every((n) => typeof n === "string" && n)
        ? s.seasonNames as string[]
        : [...d.seasonNames],
      monthNames: Array.isArray(s.monthNames) && s.monthNames.length === 12 && s.monthNames.every((n) => typeof n === "string" && n)
        ? s.monthNames as string[]
        : [...d.monthNames],
      names: Array.isArray(s.names) && s.names.length && s.names.every((n) => typeof n === "string" && n)
        ? s.names as string[]
        : (r.bad("settings.names", "expected a list of names"), [...d.names]),
      upgradeBack: d.upgradeBack, fuelCap: d.fuelCap, beltPerMin: d.beltPerMin, beltPower: d.beltPower, // machines
    };
    checkMachineSettings(r, s, rules.settings, d);
  } else r.bad("settings", "missing");

  // ages
  const ageIds = new Set<number>();
  r.list(src.ages, "ages").forEach((e, i) => {
    const w = `ages[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = Math.floor(r.num(e.id, `${w}.id`, 1, 1, 99));
    if (ageIds.has(id)) return r.bad(w, `age ${id} twice`);
    ageIds.add(id);
    const def: AgeDef = { id, name: r.str(e.name, `${w}.name`), text: r.optStr(e.text, `${w}.text`) };
    rules.ages.push(def);
  });
  rules.age = Math.floor(r.num(src.age, "age", 1, 1, 99));
  if (ageIds.size && !ageIds.has(rules.age)) r.bad("age", `age ${rules.age} is not in "ages"`);

  // items
  const itemIds = new Set<string>();
  r.list(src.items, "items").forEach((e, i) => {
    const w = `items[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || itemIds.has(id)) return r.bad(w, `item id "${id}" empty or twice`);
    itemIds.add(id);
    const tool = e.tool === true;
    const item: ItemDef = {
      id,
      name: r.str(e.name, `${w}.name`, id),
      stack: tool ? 1 : Math.floor(r.num(e.stack, `${w}.stack`, 20, 1, 9999)),
      ...(tool ? { tool } : {}),
    };
    if (e.color !== undefined) {
      if (typeof e.color === "string" && /^#[0-9A-Fa-f]{6}$/.test(e.color)) item.color = e.color;
      else r.bad(`${w}.color`, `expected a colour like "#C9772B", got ${JSON.stringify(e.color)}`);
    }
    rules.items.push(item);
  });

  // builds (before recipes: a recipe may be made at a build)
  const buildIds = new Set<string>();
  r.list(src.builds, "builds").forEach((e, i) => {
    const w = `builds[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || buildIds.has(id)) return r.bad(w, `build id "${id}" empty or twice`);
    buildIds.add(id);
    const role = (ROLES as readonly string[]).includes(e.role as string) ? e.role as BuildRole : "other";
    if (role !== e.role) r.bad(`${w}.role`, `unknown role ${JSON.stringify(e.role)}`);
    const b: BuildDef = {
      id,
      name: r.str(e.name, `${w}.name`, id),
      building: r.str(e.building, `${w}.building`, id),
      look: r.str(e.look, `${w}.look`, id),
      cost: r.stacks(e.cost ?? [], `${w}.cost`, itemIds),
      role,
      age: Math.floor(r.num(e.age ?? 1, `${w}.age`, 1, 1, 99)),
      seconds: r.num(e.seconds, `${w}.seconds`, 3, 0.1, 600),
    };
    if (e.houses !== undefined) b.houses = Math.floor(r.num(e.houses, `${w}.houses`, 1, 1, 100));
    if (e.porters !== undefined) b.porters = Math.floor(r.num(e.porters, `${w}.porters`, 1, 1, 100));
    if (e.places !== undefined) b.places = Math.floor(r.num(e.places, `${w}.places`, 1, 1, 20));
    if (e.capacity !== undefined) b.capacity = Math.floor(r.num(e.capacity, `${w}.capacity`, 50, 1, 100000));
    if (e.max !== undefined) b.max = Math.floor(r.num(e.max, `${w}.max`, 1, 1, 1000));
    if (e.ageUp !== undefined) b.ageUp = Math.floor(r.num(e.ageUp, `${w}.ageUp`, 2, 1, 99));
    if (e.extractor !== undefined) {
      const x = isObject(e.extractor) ? e.extractor : {};
      if (!isObject(e.extractor)) r.bad(`${w}.extractor`, "expected an object");
      const item = r.str(x.item, `${w}.extractor.item`);
      if (!itemIds.has(item)) r.bad(`${w}.extractor.item`, `unknown item "${item}"`);
      const ex: ExtractorDef = {
        item,
        perMin: r.num(x.perMin, `${w}.extractor.perMin`, 6, 0.1, 10000),
        ...(x.regrowPerMin !== undefined ? { regrowPerMin: r.num(x.regrowPerMin, `${w}.extractor.regrowPerMin`, 4, 0.1, 10000) } : {}),
        need: Math.floor(r.num(x.need, `${w}.extractor.need`, 1, 0, 1000)),
        radius: r.num(x.radius, `${w}.extractor.radius`, 5, 1, 100),
        ...(x.vein !== undefined ? { vein: r.str(x.vein, `${w}.extractor.vein`) } : {}),
        ...(x.fewCode !== undefined ? { fewCode: r.str(x.fewCode, `${w}.extractor.fewCode`) } : {}),
      };
      b.extractor = ex;
    }
    if (e.planter !== undefined) {
      const x = isObject(e.planter) ? e.planter : {};
      if (!isObject(e.planter)) r.bad(`${w}.planter`, "expected an object");
      const item = r.str(x.item, `${w}.planter.item`);
      if (!itemIds.has(item)) r.bad(`${w}.planter.item`, `unknown item "${item}"`);
      b.planter = {
        item,
        sheet: r.str(x.sheet, `${w}.planter.sheet`),
        label: r.str(x.label, `${w}.planter.label`),
        perMin: r.num(x.perMin, `${w}.planter.perMin`, 3, 0.1, 600),
        radius: r.num(x.radius, `${w}.planter.radius`, 5, 1, 100),
        ...(x.winterStop === true ? { winterStop: true } : {}),
        grow: r.num(x.grow, `${w}.planter.grow`, 180, 1, 1e7),
      };
    }
    if (e.workshop !== undefined) {
      const x = isObject(e.workshop) ? e.workshop : {};
      if (!isObject(e.workshop)) r.bad(`${w}.workshop`, "expected an object");
      const ws: WorkshopDef = {
        in: r.stacks(x.in, `${w}.workshop.in`, itemIds),
        out: r.stacks(x.out, `${w}.workshop.out`, itemIds),
        seconds: r.num(x.seconds, `${w}.workshop.seconds`, 10, 0.1, 3600),
        inCap: Math.floor(r.num(x.inCap, `${w}.workshop.inCap`, 20, 1, 10000)),
        outCap: Math.floor(r.num(x.outCap, `${w}.workshop.outCap`, 20, 1, 10000)),
        ...(x.byCap !== undefined ? { byCap: Math.floor(r.num(x.byCap, `${w}.workshop.byCap`, 8, 1, 10000)) } : {}),
      };
      if (x.aux !== undefined) {
        const a = isObject(x.aux) ? x.aux : {};
        const item = r.str(a.item, `${w}.workshop.aux.item`);
        const saves = r.str(a.saves, `${w}.workshop.aux.saves`);
        if (!itemIds.has(item)) r.bad(`${w}.workshop.aux.item`, `unknown item "${item}"`);
        if (!ws.in.some((i) => i.id === saves)) r.bad(`${w}.workshop.aux.saves`, `"${saves}" is not an input`);
        ws.aux = { item, saves, n: Math.floor(r.num(a.n, `${w}.workshop.aux.n`, 1, 1, 100)) };
      }
      b.workshop = ws;
    }
    if (e.school !== undefined) {
      const x = isObject(e.school) ? e.school : {};
      if (!isObject(e.school)) r.bad(`${w}.school`, "expected an object");
      b.school = {
        seconds: r.num(x.seconds, `${w}.school.seconds`, 3, 0.1, 3600),
        inCap: Math.floor(r.num(x.inCap, `${w}.school.inCap`, 10, 1, 10000)),
      };
    }
    if (e.boost !== undefined) {
      const x = isObject(e.boost) ? e.boost : {};
      if (!isObject(e.boost)) r.bad(`${w}.boost`, "expected an object");
      b.boost = {
        radius: r.num(x.radius, `${w}.boost.radius`, 5, 1, 100),
        bonus: r.num(x.bonus, `${w}.boost.bonus`, 0.5, 0.01, 10),
      };
    }
    if (Array.isArray(e.stages)) {
      b.stages = e.stages.map((st, i) => {
        const x = isObject(st) ? st : {};
        return { name: r.str(x.name, `${w}.stages[${i}].name`, `${i + 1}`), cost: r.stacks(x.cost ?? [], `${w}.stages[${i}].cost`, itemIds) };
      });
    }
    if (e.near !== undefined) {
      const x = isObject(e.near) ? e.near : {};
      b.near = { of: r.str(x.of, `${w}.near.of`), radius: r.num(x.radius, `${w}.near.radius`, 12, 1, 200) };
    }
    if (e.aura !== undefined) {
      const x = isObject(e.aura) ? e.aura : {};
      b.aura = { radius: r.num(x.radius, `${w}.aura.radius`, 12, 1, 200), bonus: r.num(x.bonus, `${w}.aura.bonus`, 0.15, 0.01, 10) };
    }
    if (e.rite !== undefined) {
      const x = isObject(e.rite) ? e.rite : {};
      b.rite = { every: r.num(x.every, `${w}.rite.every`, 120, 5, 3600) };
    }
    if (e.appeal !== undefined) b.appeal = r.num(e.appeal, `${w}.appeal`, 1, 1, 100);
    if (e.light !== undefined) b.light = { radius: r.num(isObject(e.light) ? e.light.radius : undefined, `${w}.light.radius`, 10, 1, 200) };
    if (e.needWater !== undefined) b.needWater = e.needWater === true;
    if (e.salvage !== undefined) b.salvage = r.stacks(e.salvage, `${w}.salvage`, itemIds);
    checkMachines(r, e, w, b, itemIds);
    if (role === "school" && !b.school) r.bad(w, "a school needs `school`");
    if (b.school && role !== "school") r.bad(w, "`school` belongs to the role \"school\"");
    if (role === "home" || role === "house") {
      if (!b.houses) r.bad(w, "a home needs `houses`");
    }
    if (role === "relay" && !b.porters) r.bad(w, "a relay needs `porters`");
    if (role === "workshop" && !b.workshop) r.bad(w, "a workshop needs `workshop`");
    if (b.workshop && role !== "workshop") r.bad(w, "`workshop` belongs to the role \"workshop\"");
    if (role === "depot" && !b.capacity) r.bad(w, "a depot needs `capacity`");
    if (role === "nursery" && !b.planter) r.bad(w, "a nursery needs `planter`");
    if (b.planter && role !== "nursery") r.bad(w, "`planter` belongs to the role \"nursery\"");
    if (role === "post" && !b.extractor) r.bad(w, "a post needs `extractor`");
    rules.builds.push(b);
  });
  const tableIds = new Set(rules.builds.filter((b) => b.role === "table").map((b) => b.id));

  // recipes
  const recipeIds = new Set<string>();
  r.list(src.recipes, "recipes").forEach((e, i) => {
    const w = `recipes[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || recipeIds.has(id)) return r.bad(w, `recipe id "${id}" empty or twice`);
    const at = r.str(e.at, `${w}.at`, "hand");
    if (at !== "hand" && !tableIds.has(at)) return r.bad(`${w}.at`, `"${at}" is not "hand" or a table build`);
    const inn = r.stacks(e.in, `${w}.in`, itemIds);
    const out = r.stacks([e.out], `${w}.out`, itemIds)[0];
    if (!out) return;
    recipeIds.add(id);
    const rec: Recipe = {
      id,
      name: r.str(e.name, `${w}.name`, id),
      at,
      in: inn,
      out,
      seconds: r.num(e.seconds, `${w}.seconds`, 1, 0, 3600),
    };
    rules.recipes.push(rec);
  });

  // harvest
  const seen = new Set<string>();
  r.list(src.harvest, "harvest").forEach((e, i) => {
    const w = `harvest[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const sheet = r.str(e.sheet, `${w}.sheet`);
    const label = e.label === undefined ? undefined : r.str(e.label, `${w}.label`);
    const key = `${sheet}/${label ?? ""}`;
    if (seen.has(key)) return r.bad(w, `rule "${key}" twice`);
    seen.add(key);
    const gives = e.gives === null ? null : r.stacks([e.gives], `${w}.gives`, itemIds)[0] ?? null;
    const rule: HarvestRule = {
      sheet,
      ...(label !== undefined ? { label } : {}),
      gives,
      hits: Math.floor(r.num(e.hits, `${w}.hits`, 1, 1, 1000)),
      regrow: e.regrow === null ? null : r.num(e.regrow, `${w}.regrow`, 60, 1, 1e7),
    };
    if (e.wild !== undefined) rule.wild = e.wild === null ? null : r.num(e.wild, `${w}.wild`, 60, 1, 1e7);
    if (e.bonus !== undefined) {
      const bo = isObject(e.bonus) ? e.bonus : {};
      const id = r.str(bo.id, `${w}.bonus.id`);
      if (!itemIds.has(id)) r.bad(`${w}.bonus.id`, `unknown item "${id}"`);
      rule.bonus = { id, n: Math.floor(r.num(bo.n, `${w}.bonus.n`, 1, 1, 100)), needs: r.str(bo.needs, `${w}.bonus.needs`) };
      if (bo.most !== undefined) rule.bonus.most = Math.floor(r.num(bo.most, `${w}.bonus.most`, 20, 1, 1e6));
    }
    if (e.tool !== undefined) {
      const t = isObject(e.tool) ? e.tool : {};
      const item = r.str(t.item, `${w}.tool.item`);
      if (!itemIds.has(item)) r.bad(`${w}.tool.item`, `unknown item "${item}"`);
      rule.tool = { item, speed: r.num(t.speed, `${w}.tool.speed`, 2, 1, 100) };
    }
    rules.harvest.push(rule);
  });

  // unlocks
  const unlockIds = new Set<string>();
  r.list(src.unlocks, "unlocks").forEach((e, i) => {
    const w = `unlocks[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || unlockIds.has(id)) return r.bad(w, `unlock id "${id}" empty or twice`);
    unlockIds.add(id);
    const fx = isObject(e.effects) ? e.effects : {};
    if (!isObject(e.effects)) r.bad(`${w}.effects`, "expected an object");
    const effects: UnlockDef["effects"] = {};
    if (fx.carry !== undefined) effects.carry = Math.floor(r.num(fx.carry, `${w}.effects.carry`, 4, 1, 1000));
    if (fx.bag !== undefined) effects.bag = Math.floor(r.num(fx.bag, `${w}.effects.bag`, 12, 1, 200));
    if (fx.bridge !== undefined) effects.bridge = Math.floor(r.num(fx.bridge, `${w}.effects.bridge`, 2, 0, 100));
    if (fx.bridgeMax !== undefined) effects.bridgeMax = Math.floor(r.num(fx.bridgeMax, `${w}.effects.bridgeMax`, 16, 1, 500));
    if (fx.houses !== undefined) effects.houses = Math.floor(r.num(fx.houses, `${w}.effects.houses`, 1, 1, 100));
    if (fx.builders !== undefined) effects.builders = Math.floor(r.num(fx.builders, `${w}.effects.builders`, 1, 1, 100));
    if (fx.fed !== undefined) {
      const f = isObject(fx.fed) ? fx.fed : {};
      const item = r.str(f.item, `${w}.effects.fed.item`);
      if (!itemIds.has(item)) r.bad(`${w}.effects.fed.item`, `unknown item "${item}"`);
      effects.fed = { item, bonus: r.num(f.bonus, `${w}.effects.fed.bonus`, 0.25, 0.01, 10) };
      if (f.slow !== undefined) effects.fed.slow = r.num(f.slow, `${w}.effects.fed.slow`, 0.1, 0.01, 0.9);
    }
    if (fx.stamp !== undefined) effects.stamp = fx.stamp === true;
    if (fx.ores !== undefined) {
      effects.ores = r.list(fx.ores, `${w}.effects.ores`).filter((i): i is string => {
        const ok = typeof i === "string" && itemIds.has(i);
        if (!ok) r.bad(`${w}.effects.ores`, `unknown item ${JSON.stringify(i)}`);
        return ok;
      });
    }
    if (fx.walk !== undefined) effects.walk = r.num(fx.walk, `${w}.effects.walk`, 0.4, 0.01, 10);
    if (fx.posts !== undefined) effects.posts = r.num(fx.posts, `${w}.effects.posts`, 0.5, 0.01, 10);
    if (fx.builds !== undefined) {
      effects.builds = r.list(fx.builds, `${w}.effects.builds`).filter((b): b is string => {
        const ok = typeof b === "string" && buildIds.has(b);
        if (!ok) r.bad(`${w}.effects.builds`, `unknown build ${JSON.stringify(b)}`);
        return ok;
      });
    }
    const needs = e.needs === undefined ? [] : r.list(e.needs, `${w}.needs`).filter((n): n is string => typeof n === "string");
    rules.unlocks.push({
      id,
      name: r.str(e.name, `${w}.name`, id),
      text: r.optStr(e.text, `${w}.text`),
      cost: r.stacks(e.cost, `${w}.cost`, itemIds),
      ...(needs.length ? { needs } : {}),
      ...(e.age !== undefined ? { age: Math.floor(r.num(e.age, `${w}.age`, 1, 1, 99)) } : {}),
      seconds: r.num(e.seconds, `${w}.seconds`, 3, 0.1, 600),
      effects,
    });
    if (e.auto !== undefined) {
      // a production milestone (a build or an unlock it names must come before in the file)
      const when = checkCondition(r, e.auto, `${w}.auto`, { itemIds, recipeIds: new Set(), buildIds, unlockIds });
      if (when) rules.unlocks[rules.unlocks.length - 1].auto = when;
    }
  });

  // the researches that a research needs must exist, and not loop
  for (const u of rules.unlocks) {
    for (const n of u.needs ?? []) {
      if (!unlockIds.has(n)) r.bad(`unlock ${u.id}`, `needs "${n}", which does not exist`);
      else if (n === u.id) r.bad(`unlock ${u.id}`, "needs itself");
    }
  }
  for (const u of rules.unlocks) {
    const seen = new Set<string>();
    for (const todo = [...(u.needs ?? [])]; todo.length;) {
      const id = todo.pop()!;
      if (id === u.id) {
        r.bad(`unlock ${u.id}`, "needs itself through other researches (a loop)");
        break;
      }
      if (seen.has(id)) continue;
      seen.add(id);
      todo.push(...(rules.unlocks.find((x) => x.id === id)?.needs ?? []));
    }
  }

  // objectives
  const objIds = new Set<string>();
  const condCtx = { itemIds, recipeIds, buildIds, unlockIds };
  r.list(src.objectives, "objectives").forEach((e, i) => {
    const w = `objectives[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || objIds.has(id)) return r.bad(w, `objective id "${id}" empty or twice`);
    const line = e.line as ObjectiveLine;
    if (!OBJECTIVE_LINES.includes(line)) return r.bad(`${w}.line`, `expected ${OBJECTIVE_LINES.join(", ")}`);
    const when = checkCondition(r, e.when, `${w}.when`, condCtx);
    if (!when) return;
    objIds.add(id);
    const o: ObjectiveDef = { id, line, text: r.str(e.text, `${w}.text`, id), when };
    if (e.next !== undefined) o.next = r.str(e.next, `${w}.next`);
    rules.objectives.push(o);
  });

  // orders of the capsule (optional)
  if (src.orders !== undefined) {
    const orders: OrderDef[] = [];
    const ids = new Set<string>();
    r.list(src.orders, "orders").forEach((e, i) => {
      const w = `orders[${i}]`;
      if (!isObject(e)) return r.bad(w, "expected an object");
      const id = r.str(e.id, `${w}.id`);
      if (!id || ids.has(id)) return r.bad(w, `order id "${id}" empty or twice`);
      ids.add(id);
      const item = typeof e.item === "string" && itemIds.has(e.item) ? e.item : "";
      if (!item) r.bad(`${w}.item`, `unknown item ${JSON.stringify(e.item)}`);
      const plans = r.list(e.plans, `${w}.plans`).filter((p): p is string => {
        const ok = typeof p === "string" && unlockIds.has(p);
        if (!ok) r.bad(`${w}.plans`, `unknown unlock ${JSON.stringify(p)}`);
        return ok;
      });
      orders.push({
        id,
        text: r.str(e.text, `${w}.text`, id),
        age: Math.floor(r.num(e.age, `${w}.age`, 1, 1, 100)),
        item,
        perMin: r.num(e.perMin, `${w}.perMin`, 1, 0.1, 1e6),
        seconds: r.num(e.seconds, `${w}.seconds`, 60, 1, 36000),
        plans,
      });
    });
    rules.orders = orders;
    for (const code of orders.length ? ["order_unknown", "order_busy", "order_none", "order_choose", "plan_unknown"] : []) {
      if (!isObject(src.texts) || !(code in src.texts)) r.bad(`texts.${code}`, "missing (the file has orders)");
    }
  }

  // texts
  if (isObject(src.texts)) {
    for (const [k, v] of Object.entries(src.texts)) {
      if (typeof v === "string") rules.texts[k] = v;
      else r.bad(`texts.${k}`, "expected a text");
    }
  } else r.bad("texts", "missing");
  // start: the wreck beside the player
  if (src.start !== undefined) {
    const st = isObject(src.start) ? src.start : {};
    if (!isObject(src.start)) r.bad("start", "expected an object");
    const wr = isObject(st.wreck) ? st.wreck : null;
    if (wr) {
      const build = typeof wr.build === "string" && buildIds.has(wr.build) ? wr.build : null;
      if (!build) r.bad("start.wreck.build", "unknown build");
      else rules.start = { wreck: { build, dx: Math.floor(r.num(wr.dx, "start.wreck.dx", 2, -50, 50)), dy: Math.floor(r.num(wr.dy, "start.wreck.dy", 0, -50, 50)) } };
    }
  }
  for (const code of REQUIRED_TEXTS) if (!(code in rules.texts)) r.bad(`texts.${code}`, "missing");
  for (const b of rules.builds) {
    const code = b.extractor?.fewCode;
    if (code && !(code in rules.texts)) r.bad(`texts.${code}`, `missing (used by ${b.id})`);
    if (b.extractor?.vein && !("vein_empty" in rules.texts)) r.bad("texts.vein_empty", `missing (used by ${b.id})`);
  }

  // an ore that a research opens: in one research only, and the refusal needs its text
  const oreOf = new Map<string, string>();
  for (const u of rules.unlocks) {
    for (const item of u.effects.ores ?? []) {
      const other = oreOf.get(item);
      if (other) r.bad(`unlock ${u.id}`, `ore "${item}" is already opened by "${other}"`);
      else oreOf.set(item, u.id);
    }
  }
  if (rules.builds.some((b) => b.workshop?.byCap !== undefined) && !("byproduct_full" in rules.texts)) r.bad("texts.byproduct_full", "missing (some workshop has a by-product)");
  if (rules.builds.some((b) => b.workshop?.byCap !== undefined) && !("byproduct_near" in rules.texts)) r.bad("texts.byproduct_near", "missing (some workshop has a by-product)");
  if (oreOf.size && !("ore_unknown" in rules.texts)) r.bad("texts.ore_unknown", "missing (some research opens an ore)");

  checkWorldRules(r, src, rules, itemIds); // World systems, before the dead-end guard (parts)
  checkPlanetRules(r, src, rules, itemIds);
  for (const planet of new Set(rules.objectives.map((o) => o.planet))) checkChains(r, rules.objectives.filter((o) => o.planet === planet));
  lifeRules(r, src, rules);
  checkNoDeadEnd(r, rules);
  checkKnowledgeCircle(r, rules);
  checkMachineLinks(r, rules); // machines: the names and the texts of upgrades and power
  return { rules, problems: r.problems };
}

interface CondCtx {
  itemIds: Set<string>;
  recipeIds: Set<string>;
  buildIds: Set<string>;
  unlockIds: Set<string>;
}

function checkCondition(r: Reader, v: unknown, where: string, c: CondCtx): Condition | null {
  if (!isObject(v)) return (r.bad(where, "expected an object"), null);
  const n = () => Math.floor(r.num(v.n ?? 1, `${where}.n`, 1, 0, 1e6));
  const known = (id: unknown, set: Set<string>, what: string): string | null => {
    const s = r.str(id, `${where}.${what}`);
    if (!set.has(s)) return (r.bad(`${where}.${what}`, `unknown ${what} "${s}"`), null);
    return s;
  };
  switch (v.type) {
    case "produced": {
      const item = known(v.item, c.itemIds, "item");
      return item ? { type: "produced", item, n: n() } : null;
    }
    case "crafted": {
      const recipe = known(v.recipe, c.recipeIds, "recipe");
      return recipe ? { type: "crafted", recipe, n: n() } : null;
    }
    case "built": {
      const build = known(v.build, c.buildIds, "build");
      return build ? { type: "built", build, n: n() } : null;
    }
    case "population":
      return { type: "population", n: n() };
    case "employed":
      return { type: "employed", n: n() };
    case "unlocked": {
      const unlock = known(v.unlock, c.unlockIds, "unlock");
      return unlock ? { type: "unlocked", unlock } : null;
    }
    case "seen": {
      const item = known(v.item, c.itemIds, "item");
      return item ? { type: "seen", item } : null;
    }
    case "salvaged": {
      const build = known(v.build, c.buildIds, "build");
      return build ? { type: "salvaged", build } : null;
    }
    case "age":
      return { type: "age", n: n() };
    case "rate": {
      const item = known(v.item, c.itemIds, "item");
      return item ? { type: "rate", item, perMin: r.num(v.perMin, `${where}.perMin`, 1, 0, 1e6) } : null;
    }
    case "automated": {
      const items = r.list(v.items, `${where}.items`).filter((i): i is string => {
        const ok = typeof i === "string" && c.itemIds.has(i);
        if (!ok) r.bad(`${where}.items`, `unknown item ${JSON.stringify(i)}`);
        return ok;
      });
      return items.length ? { type: "automated", items, perMin: r.num(v.perMin, `${where}.perMin`, 1, 0, 1e6) } : null;
    }
  }
  return (r.bad(`${where}.type`, `unknown condition ${JSON.stringify(v.type)}`), null);
}

/** Each line is one chain: one head, `next` stays in the line, no loop. */
function checkChains(r: Reader, objectives: ObjectiveDef[]) {
  const byId = new Map(objectives.map((o) => [o.id, o]));
  const referenced = new Set<string>();
  for (const o of objectives) {
    if (!o.next) continue;
    const t = byId.get(o.next);
    if (!t) r.bad(`objective ${o.id}`, `next "${o.next}" does not exist`);
    else if (t.line !== o.line) r.bad(`objective ${o.id}`, `next "${o.next}" is in another line`);
    else referenced.add(o.next);
  }
  for (const line of OBJECTIVE_LINES) {
    const mine = objectives.filter((o) => o.line === line);
    const heads = mine.filter((o) => !referenced.has(o.id));
    if (mine.length && heads.length !== 1) r.bad(`objectives line "${line}"`, `needs exactly one first objective, found ${heads.length}`);
    for (const h of heads) {
      const walked = new Set<string>();
      for (let cur: ObjectiveDef | undefined = h; cur; cur = cur.next ? byId.get(cur.next) : undefined) {
        if (walked.has(cur.id)) {
          r.bad(`objective ${cur.id}`, "loop in the chain");
          break;
        }
        walked.add(cur.id);
      }
    }
  }
}

/**
 * The game must never be stuck: everything a recipe, a build or a research asks for
 * must be possible to get again, from something that comes back (a plant that regrows,
 * or a recipe made only of such things). A rock that never comes back is fine as long
 * as the same item also comes from something that does.
 */
function checkNoDeadEnd(r: Reader, rules: Rules) {
  const renewable = new Set<string>();
  // an ore deposit (`vox_ore_*`) never grows back, but the map scatters deposits without end: the next one is farther away, never missing
  for (const h of [...rules.harvest, ...(rules.planets ?? []).flatMap((p) => p.harvest ?? [])]) if (h.gives && (h.regrow !== null || h.label?.startsWith("vox_ore_"))) renewable.add(h.gives.id);
  // a part of the capsule is found on the map, once
  for (const p of rules.parts ?? []) renewable.add(p.item);
  // and the villages and the second towns bring theirs for ever
  for (const f of [...rules.neighbours ?? [], ...(rules.biomes ?? []).filter((b) => !b.world)]) for (const g of f.gives) renewable.add(g.id);
  // what a recipe or a workshop makes from things that come back comes back too
  const makers: { in: Stack[]; out: Stack[] }[] = [
    ...rules.recipes.map((rec) => ({ in: rec.in, out: [rec.out] })),
    ...rules.builds.filter((b) => b.workshop).map((b) => b.workshop!),
  ];
  for (let changed = true; changed;) {
    changed = false;
    for (const m of makers) {
      if (!m.in.every((s) => renewable.has(s.id))) continue;
      for (const o of m.out) {
        if (!renewable.has(o.id)) {
          renewable.add(o.id);
          changed = true;
        }
      }
    }
  }
  // what is needed to build, to craft, or to open a build by research. The inputs of a workshop and
  // the cost of a research that opens no build are not: a mine that runs dry only stops its chain.
  const needed = new Set<string>();
  for (const rec of rules.recipes) rec.in.forEach((s) => needed.add(s.id));
  for (const b of rules.builds) b.cost.forEach((s) => needed.add(s.id));
  for (const u of rules.unlocks) if (u.effects.builds?.length) u.cost.forEach((s) => needed.add(s.id));
  for (const id of needed) {
    if (!renewable.has(id)) r.bad(`item ${id}`, "is needed but nothing that comes back gives it: the game could get stuck");
  }
}

/**
 * "Savoir sans cercle": the vials a research asks for must be makeable without that research and
 * without the ones that need it. Otherwise the research could never start.
 */
function checkKnowledgeCircle(r: Reader, rules: Rules) {
  for (const u of rules.unlocks) {
    // the research itself and everything that (through `needs`) comes after it
    const closed = new Set([u.id]);
    for (let changed = true; changed;) {
      changed = false;
      for (const x of rules.unlocks) {
        if (!closed.has(x.id) && (x.needs ?? []).some((n) => closed.has(n))) {
          closed.add(x.id);
          changed = true;
        }
      }
    }
    const shut = rules.unlocks.filter((x) => closed.has(x.id));
    const lockedBuilds = new Set(shut.flatMap((x) => x.effects.builds ?? []));
    const lockedOres = new Set(shut.flatMap((x) => x.effects.ores ?? []));
    // what can be had with all the rest of the game
    const have = new Set<string>();
    for (const h of rules.harvest) if (h.gives && !lockedOres.has(h.gives.id)) have.add(h.gives.id);
    const tables = new Set(rules.builds.filter((b) => b.role === "table" && !lockedBuilds.has(b.id)).map((b) => b.id));
    const makers: { in: Stack[]; out: Stack[] }[] = [
      ...rules.recipes.filter((x) => x.at === "hand" || tables.has(x.at)).map((x) => ({ in: x.in, out: [x.out] })),
      ...rules.builds.filter((b) => b.workshop && !lockedBuilds.has(b.id)).map((b) => b.workshop!),
    ];
    for (const b of rules.builds) {
      if (b.extractor && !lockedBuilds.has(b.id) && !lockedOres.has(b.extractor.item)) have.add(b.extractor.item);
    }
    for (let changed = true; changed;) {
      changed = false;
      for (const m of makers) {
        if (!m.in.every((st) => have.has(st.id))) continue;
        for (const o of m.out) {
          if (!have.has(o.id)) {
            have.add(o.id);
            changed = true;
          }
        }
      }
    }
    for (const st of u.cost) {
      if (!have.has(st.id)) r.bad(`unlock ${u.id}`, `asks for "${st.id}", which cannot be made without this research (a circle)`);
    }
  }
}

// ---------- readers of the rules ----------

export const itemOf = (rules: Rules, id: string) => rules.items.find((i) => i.id === id);
export const nameOf = (rules: Rules, id: string) => itemOf(rules, id)?.name ?? id;
export const buildOf = (rules: Rules, id: string) => rules.builds.find((b) => b.id === id);
export const recipeOf = (rules: Rules, id: string) => rules.recipes.find((x) => x.id === id);
export const unlockOf = (rules: Rules, id: string) => rules.unlocks.find((u) => u.id === id);
export const orderOf = (rules: Rules, id: string) => rules.orders?.find((o) => o.id === id);
export const objectiveOf = (rules: Rules, id: string) => rules.objectives.find((o) => o.id === id);

/** The rule of a plant when this post can take from it, else undefined. */
export function postRule(rules: Rules, ex: ExtractorDef, sheet: string, label: string): HarvestRule | undefined {
  if (ex.vein && !label.startsWith(ex.vein)) return undefined;
  const rule = harvestRuleFor(rules, sheet, label);
  return rule?.gives?.id === ex.item ? rule : undefined;
}

/** The reason of a post that will never find anything again. */
export function goneCode(ex: ExtractorDef): "plants_gone" | "vein_empty" {
  return ex.vein ? "vein_empty" : "plants_gone";
}

/**
 * The rule for a plant: the exact label, else the longest `prefix*`, else the sheet.
 * undefined: nothing can be taken from it.
 */
export function harvestRuleFor(rules: Rules, sheet: string, label: string): HarvestRule | undefined {
  let best: HarvestRule | undefined;
  let bestScore = -1;
  for (const h of rules.harvest) {
    if (h.sheet !== sheet) continue;
    let score = -1;
    if (h.label === undefined) score = 0;
    else if (h.label === label) score = 10000;
    else if (h.label.endsWith("*") && label.startsWith(h.label.slice(0, -1))) score = h.label.length;
    if (score > bestScore) {
      best = h;
      bestScore = score;
    }
  }
  return best;
}

/** The text of a code with its `{name}` holes filled. A code the file lacks shows as itself. */
export function say(rules: Rules, code: string, vars: Record<string, string | number> = {}): string {
  const text = rules.texts[code] ?? code;
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : ""));
}

// ---------- format ----------

/** One line when it is short enough, else one entry per line. */
export function pretty(v: unknown, indent = ""): string {
  const flat = inline(v);
  if (flat.length + indent.length <= 100 || v === null || typeof v !== "object") return flat;
  const pad = indent + "  ";
  if (Array.isArray(v)) return `[\n${v.map((e) => pad + pretty(e, pad)).join(",\n")}\n${indent}]`;
  const entries = Object.entries(v as Record<string, unknown>).filter(([, e]) => e !== undefined);
  return `{\n${entries.map(([k, e]) => `${pad}${JSON.stringify(k)}: ${pretty(e, pad)}`).join(",\n")}\n${indent}}`;
}

function inline(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return v.length ? `[${v.map(inline).join(", ")}]` : "[]";
  const entries = Object.entries(v as Record<string, unknown>).filter(([, e]) => e !== undefined);
  return entries.length ? `{ ${entries.map(([k, e]) => `${JSON.stringify(k)}: ${inline(e)}`).join(", ")} }` : "{}";
}

/** The machine settings and path kinds that are still the default are not written: an old file stays the same. */
function writtenSettings(set: Rules["settings"]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...set };
  for (const key of ["upgradeBack", "fuelCap", "beltPerMin", "beltPower"] as const) if (set[key] === DEFAULT_SETTINGS[key]) delete out[key];
  const kinds: Record<string, unknown> = { ...set.pathKinds };
  for (const k of ["rail", "erail", "belt"] as const) if (JSON.stringify(set.pathKinds[k]) === JSON.stringify(PATH_KINDS[k])) delete kinds[k];
  out.pathKinds = kinds;
  return out;
}

/** The stable text of a rules file. Lists of rules are one entry per line. */
export function formatRules(rules: Rules): string {
  const body: Record<string, unknown> = {
    version: rules.version,
    description: rules.description,
    age: rules.age,
    ages: rules.ages,
    settings: writtenSettings(rules.settings),
    items: rules.items,
    recipes: rules.recipes,
    harvest: rules.harvest.map((h) => ({
      sheet: h.sheet,
      label: h.label,
      gives: h.gives,
      hits: h.hits,
      regrow: h.regrow,
      wild: h.wild,
      bonus: h.bonus,
      tool: h.tool,
    })),
    builds: rules.builds.map((b) => ({
      id: b.id,
      name: b.name,
      building: b.building,
      look: b.look,
      role: b.role,
      age: b.age,
      seconds: b.seconds,
      cost: b.cost,
      houses: b.houses,
      porters: b.porters,
      places: b.places,
      capacity: b.capacity,
      max: b.max,
      ageUp: b.ageUp,
      needWater: b.needWater,
      extractor: b.extractor,
      planter: b.planter,
      workshop: b.workshop,
      school: b.school,
      boost: b.boost,
      stages: b.stages,
      near: b.near,
      aura: b.aura,
      rite: b.rite,
      appeal: b.appeal,
      salvage: b.salvage,
      power: b.power,
      pole: b.pole,
      robots: b.robots,
      upgrades: b.upgrades,
      reconvert: b.reconvert,
      scout: b.scout,
      trader: b.trader,
      light: b.light,
      planet: b.planet,
      flag: b.flag,
    })),
    objectives: rules.objectives,
    unlocks: rules.unlocks,
    orders: rules.orders,
    texts: rules.texts,
    start: rules.start,
    // World systems
    biomes: rules.biomes,
    parts: rules.parts,
    relics: rules.relics,
    neighbours: rules.neighbours,
    links: rules.links,
    townLevels: rules.townLevels,
    launch: rules.launch,
    planets: rules.planets,
    travel: rules.travel,
    difficulties: rules.difficulties,
    weather: rules.weather,
    prefabs: rules.prefabs,
  };
  return pretty(body) + "\n";
}
