/** The rules looked up: an item, a build, a research, the rule of a plant. A leaf: every module of the game may import it. */

import { small } from "../french.ts";
import type { BuildTag } from "../types/rules.ts";
import type { BuildDef, GameState, ExtractorDef, HarvestRule, Rules, Why, ResearchRun, Stack, UnlockDef } from "../types.ts";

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
  // by sheet then label: asked for every plant around every post, a joined text each time was a cost of its own
  let labels = at.byPlant.get(sheet);
  if (!labels) at.byPlant.set(sheet, labels = new Map());
  let rule = labels.get(label);
  if (rule === undefined && !labels.has(label)) labels.set(label, rule = searchHarvest(rules, sheet, label));
  return rule;
}

/** The rules of the plants already looked for, kept with their list. */
const harvests = new WeakMap<Rules["harvest"], { n: number; byPlant: Map<string, Map<string, HarvestRule | undefined>> }>();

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

/**
 * The vial the next lesson takes: one lesson takes the colours together, in the proportion of the
 * cost, so it is the colour that is the most behind (the smallest `used / asked`; the first one on a tie).
 */
export function lessonColour(u: UnlockDef, r: ResearchRun): Stack | null {
  let best: Stack | null = null;
  let ratio = Infinity;
  for (const st of u.cost) {
    const done = r.fed[st.id] ?? 0;
    if (done >= st.n) continue;
    if (done / st.n < ratio) {
      best = st;
      ratio = done / st.n;
    }
  }
  return best;
}

/** The age of the trade done in this build; null: no trade (the carriers of a relay, a shop), the home changes nothing there. */
export function tradeAge(rules: Rules, build: string): number | null {
  const def = buildOf(rules, build);
  return def && (def.role === "post" || def.role === "workshop" || def.school) ? def.age ?? 1 : null;
}

/** Pieces per minute of `item` with one person (only what a building is made for, not its by-products). */
export const outs = (b: BuildDef, item: string) => b.extractor?.item === item ? b.extractor.perMin : b.workshop?.out[0].id === item ? b.workshop.out[0].n * 60 / b.workshop.seconds : 0;

/** The first research not yet known that `opens` what is asked: what a screen names to open a closed thing. */
export const researchFor = (s: Pick<GameState, "unlocks">, rules: Rules, opens: (u: UnlockDef) => boolean): UnlockDef | undefined =>
  rules.unlocks.find((u) => opens(u) && !s.unlocks.includes(u.id));

/** The research that opens this building. */
export const buildResearch = (s: Pick<GameState, "unlocks">, rules: Rules, build: string) => researchFor(s, rules, (u) => !!u.effects.builds?.includes(build));

/** The research that gives a brush wider than `tiles`. */
export const brushResearch = (s: Pick<GameState, "unlocks">, rules: Rules, tiles: number) => researchFor(s, rules, (u) => (u.effects.brush ?? 0) > tiles);

/** The research that teaches the recipe of this item, or gives it as a tool. */
export function toolResearch(s: Pick<GameState, "unlocks">, rules: Rules, item: string | undefined): UnlockDef | undefined {
  const recipe = rules.recipes.find((r) => r.out.id === item);
  return researchFor(s, rules, (u) => u.id === recipe?.needs || !!u.effects.tools?.includes(item ?? ""));
}

const TAGGED = new WeakMap<Rules["builds"], Map<string, string[]>>();
/** The ids of the builds that carry this tag. */
export function tagged(rules: Rules, tag: BuildTag): string[] {
  let by = TAGGED.get(rules.builds);
  if (!by) TAGGED.set(rules.builds, by = new Map());
  let ids = by.get(tag);
  if (!ids) by.set(tag, ids = rules.builds.filter((b) => b.tags?.includes(tag)).map((b) => b.id));
  return ids;
}
