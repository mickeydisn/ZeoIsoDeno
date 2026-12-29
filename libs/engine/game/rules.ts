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
import { MONO_TEXTS } from "./mono/texts.ts";
import { GROW_TEXTS } from "./growTexts.ts";
import { QUARTER_TEXTS } from "./quarterTexts.ts";
import { FLOW_TEXTS } from "./storeFlow.ts";
import { addTableWork } from "./tableWork.ts";
import { fillFrench, small } from "./french.ts";
import { CANAL_TEXTS } from "./canalTexts.ts";
import { BRIDGE_TEXTS, GRADE_TEXTS } from "./grade.ts";
import { isObject } from "../core/json.ts";
import { checkMachineLinks } from "./rulesMachines.ts";
import { checkPlanetRules } from "./planetRules.ts";
import { checkWorldRules } from "./worldRules.ts";
import { type BuildDef, type GameState, type ExtractorDef, type HarvestRule, type Rules, type Why } from "./types.ts";
import { lifeRules } from "./lifeRules.ts";
import { DEFAULT_SETTINGS } from "./rulesDefaults.ts";
import { Reader } from "./rulesReader.ts";
import { checkChains, checkNoDeadEnd, checkKnowledgeCircle } from "./rulesChecks.ts";
import type { RulesCtx } from "./rules/context.ts";
import { checkSettings, checkAges, checkItems, checkRecipes, checkHarvest } from "./rules/basics.ts";
import { checkBuilds } from "./rules/builds.ts";
import { checkUnlocks, checkUnlockLinks } from "./rules/unlocks.ts";
import { checkObjectives, checkOrders, checkTexts, checkStart, checkTextCodes } from "./rules/objectives.ts";
export { REQUIRED_TEXTS } from "./rules/context.ts";

export const RULES_VERSION = 1;

/** The fields of a rules file, in the order they are written. */
export const RULES_KEYS = ["version", "description", "age", "ages", "settings", "items", "recipes", "harvest", "builds", "objectives", "unlocks", "orders", "texts", "start", "biomes", "parts", "relics", "neighbours", "links", "townLevels", "launch", "planets", "travel", "difficulties", "skills", "weather", "levels", "levelCosts"] as const;

export { DEFAULT_SETTINGS };

export { Reader };
export { pretty, formatRules } from "./rulesFormat.ts";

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

  const ctx: RulesCtx = { r, src, rules, itemIds: new Set<string>(), buildIds: new Set<string>(), recipeIds: new Set<string>(), unlockIds: new Set<string>() };
  // the blocks, in the order of the file (each one in rules/)
  checkSettings(ctx);
  checkAges(ctx);
  checkItems(ctx);
  checkBuilds(ctx); // before recipes: a recipe may be made at a build
  checkRecipes(ctx);
  checkHarvest(ctx);
  checkUnlocks(ctx);
  checkUnlockLinks(ctx);
  checkObjectives(ctx);
  checkOrders(ctx);
  checkTexts(ctx);
  checkStart(ctx);
  checkTextCodes(ctx);
  // the systems that read the whole file, then the dead-end guard
  const { itemIds } = ctx;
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
  return openBuilds(s, rules).filter((b) => !b.hidden);
}

/** As above, the hidden ones too: those the player has only as a piece of a composed building. */
export function openBuilds(s: GameState, rules: Rules): BuildDef[] {
  const opened = new Set(rules.unlocks.filter((u) => u.start || s.unlocks.includes(u.id)).flatMap((u) => u.effects.builds ?? []));
  const gated = new Set(rules.unlocks.flatMap((u) => u.effects.builds ?? []));
  return rules.builds.filter((b) => !b.tableOf && (opened.has(b.id) || (b.age <= s.age && !gated.has(b.id))));
}

/** This building is one of `build`, or the one of before that `build` took the place of. */
export const standsAs = (rules: Rules, placed: string, build: string): boolean => placed === build || buildOf(rules, placed)?.countsAs === build;

const PLACES = new WeakMap<Rules["unlocks"], Map<string, number>>();
/** A research, by its id. Its place in the list is kept: asked for each walker at each step, the search took a third of a big town's time. */
export function unlockOf(rules: Rules, id: string): Rules["unlocks"][number] | undefined {
  const list = rules.unlocks;
  let places = PLACES.get(list);
  if (!places) PLACES.set(list, places = new Map());
  const at = places.get(id);
  if (at !== undefined && list[at]?.id === id) return list[at];
  const found = list.findIndex((u) => u.id === id);
  if (found < 0) return undefined;
  places.set(id, found);
  return list[found];
}
/** The monuments that give the age `age`: it comes once every one of them stands. */
export const monumentsOf = (rules: Rules, age: number): BuildDef[] => rules.builds.filter((b) => b.ageUp === age);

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
  let at = harvests.get(rules.harvest);
  if (!at || at.n !== rules.harvest.length) harvests.set(rules.harvest, at = { n: rules.harvest.length, byPlant: new Map() });
  const plant = `${sheet} ${label}`;
  if (!at.byPlant.has(plant)) at.byPlant.set(plant, searchHarvest(rules, sheet, label));
  return at.byPlant.get(plant);
}

/** The rules of the plants already looked for, kept with their list. */
const harvests = new WeakMap<Rules["harvest"], { n: number; byPlant: Map<string, HarvestRule | undefined> }>();
function searchHarvest(rules: Rules, sheet: string, label: string): HarvestRule | undefined {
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
  const text = rules.texts[code] ?? ({ ...GRADE_TEXTS, ...BRIDGE_TEXTS, ...CANAL_TEXTS, ...STORE_TEXTS, ...MONO_TEXTS, ...FLOW_TEXTS, ...GROW_TEXTS, ...QUARTER_TEXTS } as Record<string, string>)[code] ?? code;
  return fillFrench(text, vars);
}
