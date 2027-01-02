/**
 * The first blocks of a rules file: settings, ages, items, recipes and harvest (checked in this order by rules.ts).
 */
import type { HistorySettings } from "../history/types.ts";
import { PATH_ORDER, type PathKinds } from "../roads/roads.ts";
import type { RulesCtx } from "./context.ts";
import { TOOL_FAMILIES, GROUND_TOOLS, type GroundTool } from "../work/toolKinds.ts";
import { isObject } from "../../core/json.ts";
import { checkMachineSettings } from "./machines.ts";
import { type AgeDef, type HarvestRule, type ItemDef, type Recipe, type Stack } from "../types.ts";
import { habitProblems, type MayorSettings } from "../mayor/know/habits.ts";
import { configProblems, type MayorDef } from "../mayor/config.ts";
import { lifeSettings } from "./life.ts";
import { DEFAULT_SETTINGS } from "./defaults.ts";
import { quarterSettings } from "./quarters.ts";
import type { TradeSettings } from "../trade/types.ts";
import type { MonoSettings } from "../mono/types.ts";
import type { AgeWorkSettings, CurrentSettings, HaulChoice, HaulSettings } from "../types/rulesGoals.ts";

/** The kinds of path as listed (PATH_ORDER), whatever the order of the age files. */
const inOrder = (given: PathKinds): PathKinds => ({ ...Object.fromEntries(PATH_ORDER.flatMap((k) => given[k] ? [[k, given[k]]] : [])), ...given }) as PathKinds;

/** The settings of the file: reaches, speeds, the clock, arrivals and the machines' settings. */
export function checkSettings(ctx: RulesCtx): void {
  const { r, src, rules } = ctx;
  if (isObject(src.settings)) {
    const s = src.settings;
    const d = DEFAULT_SETTINGS;
    if (s.townTransport !== undefined && typeof s.townTransport !== "boolean") r.bad("settings.townTransport", "expected true or false");
    rules.settings = {
      // off when absent: only an explicit true or false is kept
      ...(typeof s.townTransport === "boolean" ? { townTransport: s.townTransport } : {}),
      // life: night, weather, needs, far crowds (the items are not read yet: kept by name)
      ...lifeSettings(r, s, () => new Set((Array.isArray(src.items) ? src.items : []).map((i) => isObject(i) ? String(i.id) : ""))),
      pathKinds: isObject(s.pathKinds) ? inOrder(s.pathKinds as typeof d.pathKinds) : d.pathKinds,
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
      history: s.history === undefined ? d.history : historySettings(r, s.history),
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
      upgradeBack: d.upgradeBack, fuelCap: d.fuelCap, beltPerMin: d.beltPerMin, underMax: d.underMax, // machines
    };
    checkMachineSettings(r, s, rules.settings, d);
    if (s.quarters !== undefined) rules.settings.quarters = quarterSettings(r, s.quarters, "settings.quarters");
    if (s.trade !== undefined) rules.settings.trade = tradeSettings(r, s.trade, new Set((Array.isArray(src.items) ? src.items : []).map((i) => isObject(i) ? String(i.id) : "")));
    if (s.workshopStock !== undefined) rules.settings.workshopStock = stockSettings(r, s.workshopStock);
    if (s.ageWork !== undefined) rules.settings.ageWork = ageWorkSettings(r, s.ageWork);
    if (s.haul !== undefined) rules.settings.haul = haulSettings(r, s.haul);
    if (s.carriers !== undefined) rules.settings.carriers = carrierSettings(r, s.carriers);
    if (s.mayor !== undefined) {
      for (const p of habitProblems(s.mayor)) r.bad(`settings.mayor.${p.split(":")[0]}`, p.slice(p.indexOf(":") + 2));
      rules.settings.mayor = s.mayor as MayorSettings;
    }
    if (s.mayors !== undefined) {
      for (const p of configProblems(s.mayors, rules.settings.mayor)) r.bad(`settings.mayors.${p.split(":")[0]}`, p.slice(p.indexOf(":") + 2));
      rules.settings.mayors = s.mayors as Record<string, MayorDef>;
    }
    if (s.mono !== undefined) rules.settings.mono = monoSettings(r, s.mono, new Set((Array.isArray(src.items) ? src.items : []).map((i) => isObject(i) ? String(i.id) : "")));
    if (s.current !== undefined) rules.settings.current = currentSettings(r, s.current, new Set((Array.isArray(src.items) ? src.items : []).map((i) => isObject(i) ? String(i.id) : "")));
  } else r.bad("settings", "missing");
}

function monoSettings(r: RulesCtx["r"], raw: unknown, items: Set<string>): MonoSettings {
  const s = isObject(raw) ? raw : {}, w = "settings.mono";
  const price = (key: string) => r.stacks(s[key], `${w}.${key}`, items);
  const num = (key: string, min: number, max: number) => r.num(s[key], `${w}.${key}`, min, min, max);
  return {
    needs: r.str(s.needs, `${w}.needs`),
    ground: price("ground"), raised: price("raised"), signal: price("signal"), station: price("station"), stop: price("stop"), depot: price("depot"), train: price("train"), wagon: price("wagon"),
    maxWagons: Math.floor(num("maxWagons", 0, 20)), wagonCap: Math.floor(num("wagonCap", 1, 10000)), loadRate: num("loadRate", 0.1, 1000),
    speed: num("speed", 0.1, 100), reach: Math.floor(num("reach", 1, 100)), perQuarter: Math.floor(num("perQuarter", 1, 20)), depotAway: Math.floor(num("depotAway", 0, 100)),
    ...(s.stopStock === undefined ? {} : { stopStock: Math.floor(num("stopStock", 1, 10000)) }),
    ...(s.quayStock === undefined ? {} : { quayStock: Math.floor(num("quayStock", 1, 100)) }),
  };
}

function currentSettings(r: RulesCtx["r"], raw: unknown, items: Set<string>): CurrentSettings {
  const s = isObject(raw) ? raw : {}, w = "settings.current";
  const from = Math.floor(r.num(s.from, `${w}.from`, 5, 1, 100));
  if (!isObject(s.need)) r.bad(`${w}.need`, "expected { age: need }");
  const need = Object.fromEntries(Object.entries(isObject(s.need) ? s.need : {}).map(([age, n]) => [age, r.num(n, `${w}.need.${age}`, 1, 0.1, 100000)]));
  return { from, need, needs: r.str(s.needs, `${w}.needs`), line: r.stacks(s.line, `${w}.line`, items) };
}

function historySettings(r: RulesCtx["r"], raw: unknown): HistorySettings {
  const s = isObject(raw) ? raw : {}, num = (key: string, min: number) => r.num(s[key], `settings.history.${key}`, min, min, 1e6);
  return { step: num("step", 0), fine: num("fine", 0), group: num("group", 1) };
}

function stockSettings(r: RulesCtx["r"], raw: unknown): { perWorkshop: number; most: number } {
  const s = isObject(raw) ? raw : {};
  return { perWorkshop: r.num(s.perWorkshop, "settings.workshopStock.perWorkshop", 1, 0, 100), most: Math.floor(r.num(s.most, "settings.workshopStock.most", 60, 1, 10000)) };
}

function ageWorkSettings(r: RulesCtx["r"], raw: unknown): AgeWorkSettings {
  const w = "settings.ageWork", s = isObject(raw) ? raw : {}, speed = isObject(s.speed) ? s.speed : {};
  if (!isObject(raw)) r.bad(w, "expected { below, above, speed }");
  const share = (v: unknown, key: string) => r.num(v, `${w}.speed.${key}`, 0, -0.9, 2);
  return {
    below: Math.floor(r.num(s.below, `${w}.below`, 2, 0, 10)),
    above: Math.floor(r.num(s.above, `${w}.above`, 1, 0, 10)),
    speed: { same: share(speed.same, "same"), above: share(speed.above, "above"), below: r.list(speed.below, `${w}.speed.below`).map((v, i) => share(v, `below[${i}]`)) },
  };
}

function haulSettings(r: RulesCtx["r"], raw: unknown): HaulSettings {
  const w = "settings.haul", s = isObject(raw) ? raw : {};
  if (!isObject(raw)) r.bad(w, "expected { most, bonusMost, half, outStock }");
  for (const key of ["half", "outStock"]) if (typeof s[key] !== "boolean") r.bad(`${w}.${key}`, "expected true or false");
  return { most: Math.floor(r.num(s.most, `${w}.most`, 60, 1, 10000)), bonusMost: r.num(s.bonusMost, `${w}.bonusMost`, 0.4, 0, 10), half: s.half === true, outStock: s.outStock === true, ...(s.choice !== undefined ? { choice: haulChoice(r, s.choice) } : {}) };
}

function haulChoice(r: RulesCtx["r"], raw: unknown): HaulChoice {
  const w = "settings.haul.choice", s = isObject(raw) ? raw : {};
  if (!isObject(raw)) r.bad(w, "expected { distance, fill, wait }");
  return { distance: r.num(s.distance, `${w}.distance`, 1, 0.01, 1000), fill: r.num(s.fill, `${w}.fill`, 40, 0, 10000), wait: r.num(s.wait, `${w}.wait`, 0.1, 0, 1000) };
}

function carrierSettings(r: RulesCtx["r"], raw: unknown): { name: string; load: number; cost: Stack[] }[] {
  return r.list(raw, "settings.carriers").map((e, i) => {
    const w = `settings.carriers[${i}]`, s = isObject(e) ? e : {};
    const cost = (Array.isArray(s.cost) ? s.cost : []).filter(isObject).map((c) => ({ id: String(c.id), n: Math.floor(Number(c.n)) }));
    return { name: r.str(s.name, `${w}.name`), load: r.num(s.load, `${w}.load`, 0.25, 0, 5), cost };
  });
}

function tradeSettings(r: RulesCtx["r"], raw: unknown, items: Set<string>): TradeSettings {
  const s = isObject(raw) ? raw : {};
  const num = (key: string, def: number, min: number, max: number) => s[key] === undefined ? def : r.num(s[key], `settings.trade.${key}`, def, min, max);
  return {
    stacks: num("stacks", 1, 0, 1000), most: num("most", 4, 1, 100), postMost: num("postMost", 6, 1, 100), rankMore: num("rankMore", 0.1, 0, 1), craftMore: num("craftMore", 0.1, 0, 1),
    speed: num("speed", 2, 0.1, 100), stay: num("stay", 10, 0, 36000),
    growFrom: num("growFrom", 3, 1, 99), railRest: num("railRest", 600, 0, 36000),
    grow: r.list(s.grow ?? [], "settings.trade.grow").map((v, i) => r.stacks(v, `settings.trade.grow[${i}]`, items)),
  };
}

/** The ages of the file: their ids and names, and the age the game starts in. */
export function checkAges(ctx: RulesCtx): void {
  const { r, src, rules } = ctx;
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
}

/** The items: their names, stacks, tools and colours. */
export function checkItems(ctx: RulesCtx): void {
  const { r, src, rules, itemIds } = ctx;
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
    if (e.age !== undefined) item.age = Math.floor(r.num(e.age, `${w}.age`, 1, 1, 99));
    if (e.fileAge !== undefined) item.fileAge = Math.floor(r.num(e.fileAge, `${w}.fileAge`, 1, 1, 99));
    if (e.use !== undefined) {
      const u = isObject(e.use) ? e.use : {};
      const family = TOOL_FAMILIES.find((x) => x === u.family);
      if (!family || !tool) r.bad(`${w}.use`, `a tool needs a family among ${TOOL_FAMILIES.join(", ")}`);
      else {
        item.use = { family, tier: Math.floor(r.num(u.tier, `${w}.use.tier`, 1, 1, 20)), speed: r.num(u.speed, `${w}.use.speed`, 2, 1, 100) };
        if (u.more !== undefined) item.use.more = Math.floor(r.num(u.more, `${w}.use.more`, 1, 0, 100));
        if (u.reach !== undefined) item.use.reach = r.num(u.reach, `${w}.use.reach`, 1, 0, 20);
      }
    }
    if (e.ground !== undefined) {
      const does = r.list(e.ground, `${w}.ground`).filter((t): t is GroundTool => GROUND_TOOLS.includes(t as GroundTool));
      if (!tool || !does.length) r.bad(`${w}.ground`, `a ground tool is a tool that does some of ${GROUND_TOOLS.join(", ")}`);
      else item.ground = does;
    }
    if (e.color !== undefined) {
      if (typeof e.color === "string" && /^#[0-9A-Fa-f]{6}$/.test(e.color)) item.color = e.color;
      else r.bad(`${w}.color`, `expected a colour like "#C9772B", got ${JSON.stringify(e.color)}`);
    }
    rules.items.push(item);
  });
}

/** The recipes: what goes in, what comes out, and whether hand or a table makes them. */
export function checkRecipes(ctx: RulesCtx): void {
  const { r, src, rules, itemIds, recipeIds } = ctx;
  // the tables: a recipe is made at hand or at one of them
  const tableIds = new Set(rules.builds.filter((b) => b.role === "table").map((b) => b.id));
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
    if (e.needs !== undefined) rec.needs = r.str(e.needs, `${w}.needs`);
    if (e.optional === true) rec.optional = true;
    rules.recipes.push(rec);
  });
}

/** The harvest rules: what a plant or a rock gives, how often, when it grows back, and what it asks for. */
export function checkHarvest(ctx: RulesCtx): void {
  const { r, src, rules, itemIds } = ctx;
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
    if (e.also !== undefined) {
      const also = r.stacks([e.also], `${w}.also`, itemIds)[0], back = isObject(e.also) ? e.also.regrow : undefined;
      if (e.gives === null) r.bad(`${w}.also`, "a plant that gives nothing has nothing more to give");
      if (also) rule.also = back === undefined ? also : { ...also, regrow: r.num(back, `${w}.also.regrow`, 60, 1, 1e7) };
    }
    if (e.bonus !== undefined) {
      const bo = isObject(e.bonus) ? e.bonus : {};
      const id = r.str(bo.id, `${w}.bonus.id`);
      if (!itemIds.has(id)) r.bad(`${w}.bonus.id`, `unknown item "${id}"`);
      rule.bonus = { id, n: Math.floor(r.num(bo.n, `${w}.bonus.n`, 1, 1, 100)), needs: r.str(bo.needs, `${w}.bonus.needs`) };
      if (bo.most !== undefined) rule.bonus.most = Math.floor(r.num(bo.most, `${w}.bonus.most`, 20, 1, 1e6));
    }
    if (e.find !== undefined) {
      const f = isObject(e.find) ? e.find : {};
      const id = r.str(f.id, `${w}.find.id`);
      if (!itemIds.has(id)) r.bad(`${w}.find.id`, `unknown item "${id}"`);
      rule.find = { id, n: Math.floor(r.num(f.n, `${w}.find.n`, 1, 1, 100)), every: Math.floor(r.num(f.every, `${w}.find.every`, 10, 1, 1e6)) };
    }
    if (e.tool !== undefined) {
      const t = isObject(e.tool) ? e.tool : {};
      const item = r.str(t.item, `${w}.tool.item`);
      if (!itemIds.has(item)) r.bad(`${w}.tool.item`, `unknown item "${item}"`);
      rule.tool = { item, speed: r.num(t.speed, `${w}.tool.speed`, 2, 1, 100) };
      if (t.tier !== undefined) rule.tool.tier = Math.floor(r.num(t.tier, `${w}.tool.tier`, 1, 1, 20));
    }
    rules.harvest.push(rule);
  });
}
