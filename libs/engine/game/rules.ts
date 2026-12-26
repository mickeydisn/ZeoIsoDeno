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
import { STORE_TEXTS } from "./stacks.ts";
import { GROW_TEXTS } from "./growTexts.ts";
import { FLOW_TEXTS } from "./storeFlow.ts";
import { TOP_LEVEL } from "./levels.ts";
import { SEAT_USES, type Seats, type SeatUse } from "./lifeTypes.ts";
import type { GrowKind, GrowWork } from "./growTypes.ts";
import { addTableWork } from "./tableWork.ts";
import { fillFrench, small } from "./french.ts";
import { CANAL_TEXTS } from "./canalTexts.ts";
import { BRIDGE_TEXTS, GRADE_TEXTS } from "./grade.ts";
import { TOOL_FAMILIES } from "./tools.ts";
import { GROUND_TOOLS, type GroundTool } from "./terraform.ts";
import { isObject } from "../core/json.ts";
import { PATH_KINDS } from "./roads.ts";
import { checkMachineLinks, checkMachines, checkMachineSettings } from "./rulesMachines.ts";
import { checkPlanetRules } from "./planetRules.ts";
import { checkWorldRules } from "./worldRules.ts";
import { DWELLERS, type Dweller, type AgeDef, type BuildDef, type BuildRole, type GameState, type ExtractorDef, type HarvestRule, type ItemDef, type ObjectiveDef, type OrderDef, OBJECTIVE_LINES, type ObjectiveLine, type Recipe, type Rules, type Settings, type UnlockDef, type Why, type WorkshopDef } from "./types.ts";

// life systems
import { lifeRules, lifeSettings } from "./lifeRules.ts";

export const RULES_VERSION = 1;

/** The fields of a rules file, in the order they are written. */
export const RULES_KEYS = ["version", "description", "age", "ages", "settings", "items", "recipes", "harvest", "builds", "objectives", "unlocks", "orders", "texts", "start", "biomes", "parts", "relics", "neighbours", "links", "townLevels", "launch", "planets", "travel", "difficulties", "skills", "weather", "prefabs", "levels", "levelCosts"] as const;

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

const ROLES: readonly BuildRole[] = ["table", "fire", "home", "depot", "post", "totem", "house", "workshop", "relay", "school", "nursery", "decor", "launchpad", "other"];

import { DEFAULT_SETTINGS } from "./rulesDefaults.ts";
export { DEFAULT_SETTINGS };
import { Reader } from "./rulesReader.ts";
import { checkCondition, checkChains, checkNoDeadEnd, checkKnowledgeCircle } from "./rulesChecks.ts";
export { Reader };
export { pretty, formatRules } from "./rulesFormat.ts";

// ---------- check ----------

/** Who lives in the beds of a build or of a piece, and of what age (dwellers.ts). */
function dwellerDef(r: Reader, e: Record<string, unknown>, w: string): { dweller?: Dweller; dwellerAge?: number } {
  const known = (DWELLERS as readonly unknown[]).includes(e.dweller);
  if (e.dweller !== undefined && !known) r.bad(`${w}.dweller`, `expected one of ${DWELLERS.join(", ")}`);
  return { ...(known ? { dweller: e.dweller as Dweller } : {}), ...(e.dwellerAge !== undefined ? { dwellerAge: Math.floor(r.num(e.dwellerAge, `${w}.dwellerAge`, 1, 1, 99)) } : {}) };
}

/** `seats` of a build or of a kind of growth: how many people at once, and what they do there. */
function seatsDef(r: Reader, raw: unknown, where: string): Seats {
  const x = isObject(raw) ? raw : {};
  const does = r.list(x.does, `${where}.does`).filter((v): v is SeatUse => SEAT_USES.includes(v as SeatUse) || (r.bad(`${where}.does`, `one of ${SEAT_USES.join(", ")}`), false));
  return { n: Math.floor(r.num(x.n, `${where}.n`, 1, 1, 50)), does: does.length ? does : ["rest"] };
}

/** `gives.work` of a kind of growth: whose work it does, and what a further unit adds. */
function workDef(r: Reader, raw: unknown, where: string): GrowWork {
  const w = isObject(raw) ? raw : {};
  return {
    build: r.str(w.build, `${where}.build`),
    ...(w.radius !== undefined ? { radius: r.num(w.radius, `${where}.radius`, 0, 0, 20) } : {}),
    ...(w.worked !== undefined ? { worked: r.num(w.worked, `${where}.worked`, 0.5, 0.05, 4) } : {}),
    ...(w.porters !== undefined ? { porters: Math.floor(r.num(w.porters, `${where}.porters`, 2, 1, 10)) } : {}),
  };
}

/**
 * The researches surely done before the one that opens the build `id`: what it needs and what opens the builds it
 * asks for, and so on. When one of its builds is enough (`needsAny`), one such set per build: each may be all there is.
 */
function researchedWith(unlocks: unknown, id: string): Set<string>[] {
  const all = (Array.isArray(unlocks) ? unlocks : []).filter(isObject), list = (v: unknown) => Array.isArray(v) ? v as string[] : [];
  const opening = (build: string) => all.find((u) => isObject(u.effects) && list(u.effects.builds).includes(build));
  const before = (u: Record<string, unknown> | undefined) => u ? [...list(u.needs).map((n) => all.find((x) => x.id === n)), ...(u.needsAny === true ? [] : list(u.needsBuilds).map(opening))] : [];
  const root = opening(id);
  const picks = root?.needsAny === true && list(root.needsBuilds).length ? list(root.needsBuilds).map((b) => [opening(b)]) : [[]];
  return picks.map((pick) => {
    const out = new Set<string>(), todo = [...before(root), ...pick];
    for (const u of todo) {
      if (!u || out.has(u.id as string)) continue;
      out.add(u.id as string);
      todo.push(...before(u));
    }
    return out;
  });
}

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
      upgradeBack: d.upgradeBack, fuelCap: d.fuelCap, beltPerMin: d.beltPerMin, beltPower: d.beltPower, underMax: d.underMax, // machines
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

  // builds (before recipes: a recipe may be made at a build)
  const buildIds = new Set<string>();
  r.list(src.builds, "builds").forEach((e, i) => {
    if (isObject(e) && e.tableOf !== undefined) return; // made by addTableWork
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
    Object.assign(b, dwellerDef(r, e, w));
    if (e.grows !== undefined) {
      const x = isObject(e.grows) ? e.grows : {}, gw = `${w}.grows`;
      if (!isObject(e.grows)) r.bad(gw, "expected an object");
      const seen = new Set<string>();
      b.grows = {
        config: r.str(x.config, `${gw}.config`),
        max: Math.floor(r.num(x.max, `${gw}.max`, 8, 1, 200)),
        reach: Math.floor(r.num(x.reach, `${gw}.reach`, 8, 1, 40)),
        kinds: r.list(x.kinds, `${gw}.kinds`).flatMap((v, k): GrowKind[] => {
          const kw = `${gw}.kinds[${k}]`;
          if (!isObject(v)) return r.bad(kw, "expected an object"), [];
          const kid = r.str(v.id, `${kw}.id`);
          if (!kid || seen.has(kid)) return r.bad(kw, `kind id "${kid}" empty or twice`), [];
          seen.add(kid);
          const gives = isObject(v.gives) ? v.gives : null;
          return [{
            id: kid,
            name: r.str(v.name, `${kw}.name`, kid),
            ...(v.text !== undefined ? { text: r.str(v.text, `${kw}.text`) } : {}),
            target: r.str(v.target, `${kw}.target`),
            ...(v.bias === "radial" || v.bias === "reach" || v.bias === "contain" || v.bias === "focus" ? { bias: v.bias } : {}),
            ...(v.targetFirst === true ? { targetFirst: true } : {}),
            steps: Math.floor(r.num(v.steps, `${kw}.steps`, 3, 1, 200)),
            cost: r.stacks(v.cost ?? [], `${kw}.cost`, itemIds),
            seconds: r.num(v.seconds, `${kw}.seconds`, 10, 0, 3600),
            ...(v.seats !== undefined ? { seats: seatsDef(r, v.seats, `${kw}.seats`) } : {}),
            ...(typeof v.unlock === "string" ? { unlock: v.unlock } : {}),
            ...(v.perYard !== undefined ? { perYard: Math.floor(r.num(v.perYard, `${kw}.perYard`, 2, 1, 20)) } : {}),
            ...(v.dearer !== undefined ? { dearer: r.num(v.dearer, `${kw}.dearer`, 0, 0, 2) } : {}),
            ...(gives ? { gives: { ...(gives.work !== undefined ? { work: workDef(r, gives.work, `${kw}.gives.work`) } : {}), ...(gives.beds !== undefined ? { beds: Math.floor(r.num(gives.beds, `${kw}.gives.beds`, 1, 0, 100)) } : {}), ...(gives.hands !== undefined ? { hands: Math.floor(r.num(gives.hands, `${kw}.gives.hands`, 1, 1, 20)) } : {}), ...dwellerDef(r, gives, `${kw}.gives`), ...(gives.capacity !== undefined ? { capacity: Math.floor(r.num(gives.capacity, `${kw}.gives.capacity`, 20, 0, 100000)) } : {}), ...(gives.storeAge !== undefined ? { storeAge: Math.floor(r.num(gives.storeAge, `${kw}.gives.storeAge`, 1, 1, 10)) } : {}), ...(gives.grove ? { grove: true as const } : {}) } } : {}),
          }];
        }),
      };
      if (x.first !== undefined) {
        if (seen.has(x.first as string)) b.grows.first = x.first as string;
        else r.bad(`${gw}.first`, `unknown kind ${JSON.stringify(x.first)}`);
      }
      if (!b.grows.kinds.length) r.bad(`${gw}.kinds`, "a growing building needs at least one kind");
      if (x.sizes !== undefined) {
        const sizes = r.list(x.sizes, `${gw}.sizes`).map((n, k) => Math.floor(r.num(n, `${gw}.sizes[${k}]`, b.grows!.max, 1, 200)));
        if (!sizes.length || sizes.length > TOP_LEVEL || sizes.some((n, k) => n <= (sizes[k - 1] ?? 0)) || sizes.at(-1) !== b.grows.max) {
          r.bad(`${gw}.sizes`, `one to ${TOP_LEVEL} sizes going up, the last one max (${b.grows.max})`);
        } else b.grows.sizes = sizes;
      }
      if (x.tiers !== undefined) {
        // a tier that cannot be filled with the kinds open from the start would be a dead end: none is kept then.
        // In a group, from any one of its workshops alone
        const given = researchedWith(src.unlocks, b.id);
        const { kinds, max } = b.grows;
        let last = 0, sound = true;
        const wrong = (where: string, what: string) => (r.bad(where, what), sound = false);
        const tiers = r.list(x.tiers, `${gw}.tiers`).map((v, k) => {
          const tw = `${gw}.tiers[${k}]`, t = isObject(v) ? v : {}, most: Record<string, number> = {};
          const upTo = Math.floor(r.num(t.upTo, `${tw}.upTo`, max, 1, 200));
          if (upTo <= last) wrong(tw, `upTo ${upTo} does not go up`);
          last = upTo;
          for (const [id, n] of Object.entries(isObject(t.most) ? t.most : {})) {
            if (!kinds.some((q) => q.id === id)) wrong(`${tw}.most`, `unknown kind "${id}"`);
            else most[id] = Math.floor(r.num(n, `${tw}.most.${id}`, max, 0, 200));
          }
          const room = Math.min(...given.map((done) => {
            const open = (working: boolean) => kinds.reduce((sum, q) => sum + ((q.unlock && !done.has(q.unlock)) || !q.gives?.work === working ? 0 : most[q.id] ?? max), 0);
            return open(false) + Math.min(open(true), Math.floor(Number(t.working ?? max)));
          }));
          if (room < upTo) wrong(tw, `cannot be filled: the kinds open from the start allow ${room} of ${upTo}`);
          const working = t.working === undefined ? undefined : Math.floor(r.num(t.working, `${tw}.working`, max, 0, 200));
          return { upTo, most, ...(working !== undefined ? { working } : {}) };
        });
        if (last !== max) wrong(`${gw}.tiers`, `the last tier must reach max (${max})`);
        if (sound) b.grows.tiers = tiers;
      }
    }
    if (e.porters !== undefined) b.porters = Math.floor(r.num(e.porters, `${w}.porters`, 1, 1, 100));
    if (e.places !== undefined) b.places = Math.floor(r.num(e.places, `${w}.places`, 1, 1, 20));
    if (e.capacity !== undefined) b.capacity = Math.floor(r.num(e.capacity, `${w}.capacity`, 50, 1, 100000));
    if (e.hidden === true) b.hidden = true;
    if (e.countsAs !== undefined) b.countsAs = r.str(e.countsAs, `${w}.countsAs`);
    if (e.archive !== undefined) b.archive = r.list(e.archive, `${w}.archive`).filter((x): x is string => typeof x === "string" && (itemIds.has(x) || (r.bad(`${w}.archive`, `unknown item ${JSON.stringify(x)}`), false)));
    if (e.storeAge !== undefined) b.storeAge = Math.floor(r.num(e.storeAge, `${w}.storeAge`, 1, 1, 10));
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
        ...(x.restPerMin !== undefined ? { restPerMin: r.num(x.restPerMin, `${w}.extractor.restPerMin`, 10, 0.1, 10000) } : {}),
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
    if (e.herd !== undefined) {
      const x = isObject(e.herd) ? e.herd : {};
      if (!isObject(e.herd)) r.bad(`${w}.herd`, "expected an object");
      b.herd = {
        kind: r.str(x.kind, `${w}.herd.kind`),
        name: r.str(x.name, `${w}.herd.name`),
        max: Math.floor(r.num(x.max, `${w}.herd.max`, 6, 2, 40)),
        every: Math.floor(r.num(x.every, `${w}.herd.every`, 0, 0, 1000)),
        buy: r.stacks(x.buy, `${w}.herd.buy`, itemIds),
        radius: r.num(x.radius, `${w}.herd.radius`, 30, 1, 200),
      };
    }
    if (e.haul !== undefined) {
      const x = isObject(e.haul) ? e.haul : {};
      if (!isObject(e.haul)) r.bad(`${w}.haul`, "expected an object");
      b.haul = {
        radius: r.num(x.radius, `${w}.haul.radius`, 12, 1, 100),
        load: r.num(x.load, `${w}.haul.load`, 0.5, 0, 10),
        speed: r.num(x.speed, `${w}.haul.speed`, 0.25, 0, 10),
      };
    }
    if (e.boost !== undefined) {
      const x = isObject(e.boost) ? e.boost : {};
      if (!isObject(e.boost)) r.bad(`${w}.boost`, "expected an object");
      b.boost = {
        radius: r.num(x.radius, `${w}.boost.radius`, 5, 1, 100),
        bonus: r.num(x.bonus, `${w}.boost.bonus`, 0.5, 0.01, 10),
        ...(Array.isArray(x.only) ? { only: x.only.map(String) } : {}),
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
    if (e.signs !== undefined) {
      b.signs = r.list(e.signs, `${w}.signs`).map((n, i) => {
        const x = isObject(n) ? n : {}, at = `${w}.signs[${i}]`;
        return { id: r.str(x.id, `${at}.id`), banner: r.str(x.banner, `${at}.banner`), builds: r.list(x.builds, `${at}.builds`).map((v, k) => r.str(v, `${at}.builds[${k}]`)) };
      });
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
    if (e.townHall === true) b.townHall = true;
    if (e.fire === true) b.fire = true;
    if (e.seats !== undefined) b.seats = seatsDef(r, e.seats, `${w}.seats`);
    if (e.movable === true) b.movable = true;
    if (e.removable === true) b.removable = true;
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
    if (e.needs !== undefined) rec.needs = r.str(e.needs, `${w}.needs`);
    if (e.optional === true) rec.optional = true;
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
    if (fx.brush !== undefined) effects.brush = Math.floor(r.num(fx.brush, `${w}.effects.brush`, 3, 1, 9));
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
    if (fx.tools !== undefined) {
      effects.tools = r.list(fx.tools, `${w}.effects.tools`).filter((i): i is string => {
        const ok = typeof i === "string" && !!rules.items.find((x) => x.id === i)?.tool;
        if (!ok) r.bad(`${w}.effects.tools`, `not a tool ${JSON.stringify(i)}`);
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
    const needsBuilds = e.needsBuilds === undefined ? [] : r.list(e.needsBuilds, `${w}.needsBuilds`).filter((b): b is string => {
      const ok = typeof b === "string" && buildIds.has(b);
      if (!ok) r.bad(`${w}.needsBuilds`, `unknown build ${JSON.stringify(b)}`);
      return ok;
    });
    const group = e.group === undefined ? [] : r.list(e.group, `${w}.group`).filter((n): n is string => typeof n === "string");
    rules.unlocks.push({
      id,
      name: r.str(e.name, `${w}.name`, id),
      text: r.optStr(e.text, `${w}.text`),
      cost: r.stacks(e.cost, `${w}.cost`, itemIds),
      ...(needs.length ? { needs } : {}),
      ...(needsBuilds.length ? { needsBuilds } : {}),
      ...(e.needsAny === true && needsBuilds.length ? { needsAny: true } : {}),
      ...(group.length ? { group } : {}),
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

  for (const rec of rules.recipes) {
    if (rec.needs !== undefined && !unlockIds.has(rec.needs)) r.bad(`recipe ${rec.id}`, `needs "${rec.needs}", which does not exist`);
  }
  for (const b of rules.builds) {
    for (const k of b.grows?.kinds ?? []) {
      const of = k.gives?.work && rules.builds.find((q) => q.id === k.gives!.work!.build);
      if (k.gives?.work && (!of || of.grows)) r.bad(`build ${b.id}`, `kind "${k.id}" works as "${k.gives.work.build}", which is not a building that works`);
      else if (k.gives?.work?.worked && of && of.role !== "table") r.bad(`build ${b.id}`, `kind "${k.id}": \`worked\` is for a craft table, not "${of.id}"`);
    }
    if (b.countsAs && !buildIds.has(b.countsAs)) r.bad(`build ${b.id}`, `countsAs "${b.countsAs}", which does not exist`);
    for (const k of b.grows?.kinds ?? []) if (k.unlock && !unlockIds.has(k.unlock)) r.bad(`build ${b.id}`, `kind "${k.id}" needs "${k.unlock}", which does not exist`);
  }
  // the researches that a research needs must exist, and not loop
  for (const u of rules.unlocks) {
    for (const n of u.needs ?? []) {
      if (!unlockIds.has(n)) r.bad(`unlock ${u.id}`, `needs "${n}", which does not exist`);
      else if (n === u.id) r.bad(`unlock ${u.id}`, "needs itself");
    }
    for (const n of u.group ?? []) {
      if (!unlockIds.has(n)) r.bad(`unlock ${u.id}`, `group "${n}", which does not exist`);
      else if (n === u.id || u.needs?.includes(n)) r.bad(`unlock ${u.id}`, `group "${n}": a research cannot be both optional and needed`);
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
    if (b.extractor?.restPerMin) for (const k of ["seam_low", "seam_slow"]) if (!(k in rules.texts)) r.bad(`texts.${k}`, `missing (used by ${b.id})`);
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
  addTableWork(rules); // last: these builds are made, not written, and no check is for them
  return { rules, problems: r.problems };
}

// ---------- readers of the rules ----------

export const itemOf = (rules: Rules, id: string) => rules.items.find((i) => i.id === id);
export const nameOf = (rules: Rules, id: string) => itemOf(rules, id)?.name ?? id;
/** The same inside a sentence: "3 acier" (french.ts). */
export const wordOf = (rules: Rules, id: string) => small(nameOf(rules, id));
/** The builds by id, made once per list: the steps of a big town ask hundreds of thousands of times a second. */
const builds = new WeakMap<Rules["builds"], { n: number; byId: Map<string, Rules["builds"][number]> }>();
export function buildOf(rules: Rules, id: string): Rules["builds"][number] | undefined {
  let at = builds.get(rules.builds);
  if (!at || at.n !== rules.builds.length) builds.set(rules.builds, at = { n: rules.builds.length, byId: new Map(rules.builds.map((b) => [b.id, b])) });
  return at.byId.get(id);
}
export const recipeOf = (rules: Rules, id: string) => rules.recipes.find((x) => x.id === id);
/**
 * The builds the menu offers now: the ones of this age, and the ones a research opened.
 * A build that some research opens is offered only after that research (even if its age came).
 */
export function availableBuilds(s: GameState, rules: Rules): BuildDef[] {
  const opened = new Set(rules.unlocks.filter((u) => s.unlocks.includes(u.id)).flatMap((u) => u.effects.builds ?? []));
  const gated = new Set(rules.unlocks.flatMap((u) => u.effects.builds ?? []));
  return rules.builds.filter((b) => !b.tableOf && !b.hidden && (opened.has(b.id) || (b.age <= s.age && !gated.has(b.id))));
}

/** This building is one of `build`, or the one of before that `build` took the place of. */
export const standsAs = (rules: Rules, placed: string, build: string): boolean => placed === build || rules.builds.find((b) => b.id === placed)?.countsAs === build;

export const unlockOf = (rules: Rules, id: string) => rules.unlocks.find((u) => u.id === id);
export const orderOf = (rules: Rules, id: string) => rules.orders?.find((o) => o.id === id);
export const objectiveOf = (rules: Rules, id: string) => rules.objectives.find((o) => o.id === id);

/** The rule of a plant when this post can take from it, else undefined. */
export function postRule(rules: Rules, ex: ExtractorDef, sheet: string, label: string): HarvestRule | undefined {
  if (ex.vein && !label.startsWith(ex.vein)) return undefined;
  const rule = harvestRuleFor(rules, sheet, label);
  if (rule?.gives?.id === ex.item) return rule;
  return rule?.also?.id === ex.item ? tapRule(rule) : undefined;
}

/** The rule as a post of the second thing sees it: it gives that, leaves the seeds, and may let the plant come back. */
function tapRule({ also, bonus: _bonus, find: _find, wild, ...rule }: HarvestRule): HarvestRule {
  const { id, n, regrow } = also!;
  return { ...rule, gives: { id, n }, ...(regrow !== undefined ? { regrow } : wild !== undefined ? { wild } : {}) };
}

/** Is `item` among what a plant of this rule gives (first or second thing)? */
export const givesItem = (rule: HarvestRule | undefined, item: string) => !!rule && (rule.gives?.id === item || rule.also?.id === item);

/** The reason of a post that will never find anything again. */
export function goneCode(ex: ExtractorDef): "plants_gone" | "vein_empty" {
  return ex.vein ? "vein_empty" : "plants_gone";
}

/** What to say of it: a worked-out seam that still gives a little does not ask to be moved. */
export function goneWhy(rules: Rules, ex: ExtractorDef): Why {
  const item = nameOf(rules, ex.item);
  return ex.restPerMin ? { code: "seam_slow", vars: { item, n: ex.restPerMin } } : { code: goneCode(ex), vars: { item } };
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
  const text = rules.texts[code] ?? ({ ...GRADE_TEXTS, ...BRIDGE_TEXTS, ...CANAL_TEXTS, ...STORE_TEXTS, ...FLOW_TEXTS, ...GROW_TEXTS } as Record<string, string>)[code] ?? code;
  return fillFrench(text, vars);
}
