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

import { STORE_TEXTS, FLOW_TEXTS } from "./goods/storeTexts.ts";
import { MONO_TEXTS } from "./mono/texts.ts";
import { CURRENT_TEXTS } from "./current/texts.ts";
import { GROW_TEXTS } from "./growing/texts.ts";
import { QUARTER_TEXTS } from "./quarters/texts.ts";
import { addTableWork } from "./work/tableWork.ts";
import { fillFrench } from "./french.ts";
import { BRIDGE_TEXTS, GRADE_TEXTS } from "./land/gradeTypes.ts";
import { isObject } from "../core/json.ts";
import { checkMachineLinks } from "./rules/machines.ts";
import { checkPlanetRules } from "./rules/planets.ts";
import { checkWorldRules } from "./rules/world.ts";
import type { Rules } from "./types.ts";
import { lifeRules } from "./rules/life.ts";
import { DEFAULT_SETTINGS } from "./rules/defaults.ts";
import { Reader } from "./rules/reader.ts";
import { checkChains, checkNoDeadEnd, checkKnowledgeCircle, checkVillageAges } from "./rules/checks.ts";
import type { RulesCtx } from "./rules/context.ts";
import { checkSettings, checkAges, checkItems, checkRecipes, checkHarvest } from "./rules/basics.ts";
import { checkBuilds } from "./rules/builds.ts";
import { checkUnlocks, checkUnlockLinks } from "./rules/unlocks.ts";
import { checkObjectives, checkOrders, checkTexts, checkStart, checkTextCodes } from "./rules/objectives.ts";
import { checkIsoGame } from "./rules/isoGame.ts";
export { REQUIRED_TEXTS } from "./rules/context.ts";

export const RULES_VERSION = 1;

/** The fields of a rules file, in the order they are written. */
export const RULES_KEYS = ["version", "description", "age", "ages", "settings", "items", "recipes", "harvest", "builds", "objectives", "unlocks", "orders", "texts", "start", "biomes", "parts", "relics", "neighbours", "links", "townLevels", "launch", "planets", "travel", "difficulties", "skills", "weather", "levels", "levelCosts"] as const;

export { DEFAULT_SETTINGS };

export { Reader };
export { pretty, formatRules } from "./rules/format.ts";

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
  checkIsoGame(ctx);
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
  checkVillageAges(r, rules);
  checkKnowledgeCircle(r, rules);
  checkMachineLinks(r, rules); // machines: the names and the texts of upgrades and power
  addTableWork(rules); // last: these builds are made, not written, and no check is for them
  return { rules, problems: r.problems };
}

// ---------- readers of the rules ----------

/** The text of a code with its `{name}` holes filled. A code the file lacks shows as itself. */
export function say(rules: Rules, code: string, vars: Record<string, string | number> = {}): string {
  const text = rules.texts[code] ?? ({ ...GRADE_TEXTS, ...BRIDGE_TEXTS, ...STORE_TEXTS, ...MONO_TEXTS, ...CURRENT_TEXTS, ...FLOW_TEXTS, ...GROW_TEXTS, ...QUARTER_TEXTS } as Record<string, string>)[code] ?? code;
  return fillFrench(text, vars);
}
