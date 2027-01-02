/**
 * Static analysis of the game rules (iso-config/game-rules/age*.json), from the JSON alone, with no running
 * game. Pure and deterministic: runs in the browser and in Deno (files.ts reads them from disk).
 *
 *   analyzeRules(rules, opts?)  -> { ok, issues, stats, reachability }
 *     rules   one whole rules file: the phases put together (mergePhases), or a checked `Rules`
 *     opts    tutorial: the steps of libs/web/gameUi/messages/tutorial.ts (`STEPS`), checked when given
 *             wreck: false for a new game without the capsule (default true)
 *   analyzePhases(files, opts?) -> the same, from { age1_prehistoire: json, ... }; also reports a phase that
 *                                  uses something a later one defines (checkPhases)
 *
 *   issues[]       { severity: "error"|"warning"|"info", code, message, refs, age?, causedBy? }; refs are the ids of
 *                  the JSON. Roots come first; an issue with `causedBy` (the ids of its roots) only follows from them.
 *                  A problem the reader of the rules and a check here both see is listed once.
 *   reachability   { [id]: { reachable, depth?, firstAge? } }; also keyed "kind:id" (see types.ts)
 *
 * Codes: rules_check, dangling_reference, duplicate_id, phase_check (the reader and the references);
 * isolated_item, never_producible, never_used; unreachable_item|recipe|build|unlock|order|age,
 * unreachable_planet, dependency_cycle; goal_unachievable, goal_orphan, goal_age_order, goal_order_incomplete (info), order_unachievable, order_without_plan;
 * tutorial_dangling, tutorial_order, tutorial_unachievable, missing_text.
 *
 * Limits: what is had on one world counts for all (the hold of the rocket carries it); the land is assumed to hold every plant of `harvest`, and enough water and room; amounts, caps and
 * rates are not counted (only "can it be had at all"); the bonuses of outings and visitors are not sources.
 */
import { checkPhases, mergePhases, type PhaseFiles } from "../phases.ts";
import { checkRules } from "../rules.ts";
import { extraReferences, goalChecks, itemChecks, readerIssues, tutorialChecks, unreachable } from "./checks.ts";
import { buildModel, key } from "./reach.ts";
import { onlyOnce } from "./dedup.ts";
import type { Analysis, AnalyzeOptions, Emit, Issue, Kind, Reach } from "./types.ts";

export type { Analysis, AnalyzeOptions, Issue, Reach, Severity, Stats, TutorialStepDef } from "./types.ts";

const ORDER = { error: 0, warning: 1, info: 2 } as const;

export function analyzeRules(rules: unknown, opts: AnalyzeOptions = {}): Analysis {
  return analyze(rules, opts, []);
}

export function analyzePhases(files: PhaseFiles, opts: AnalyzeOptions = {}): Analysis {
  const merged = mergePhases(files);
  const extra: Issue[] = merged.problems.map((p) => ({ severity: "error", code: "phase_check", message: p, refs: [] }));
  // the reader on the whole set is run by analyze: only what a single phase gets wrong is added here
  const phases = checkPhases(files);
  if (phases.phase) {
    for (const p of phases.problems) extra.push({ severity: "error", code: "phase_check", message: `${phases.phase}: ${p}`, refs: [] });
  }
  return analyze(merged.value, opts, extra);
}

function analyze(raw: unknown, opts: AnalyzeOptions, before: Issue[]): Analysis {
  let issues = [...before];
  const emit: Emit = (severity, code, message, refs, age, causedBy) => void issues.push({ severity, code, message, refs, ...(age ? { age: String(age) } : {}), ...(causedBy ? { causedBy } : {}) });
  const { rules, problems } = checkRules(structuredClone(raw));
  readerIssues(emit, problems, raw);
  extraReferences(emit, rules, raw);
  const model = buildModel(rules, opts);
  itemChecks(emit, rules, model);
  unreachable(emit, rules, model, opts);
  goalChecks(emit, rules, model, raw);
  tutorialChecks(emit, rules, model, opts, raw);

  const reachability: Record<string, Reach> = {};
  const groups: [Kind, (string | number)[]][] = [
    ["item", rules.items.map((i) => i.id)],
    ["build", rules.builds.map((b) => b.id)],
    ["recipe", rules.recipes.map((r) => r.id)],
    ["unlock", rules.unlocks.map((u) => u.id)],
    ["objective", rules.objectives.map((o) => o.id)],
    ["order", (rules.orders ?? []).map((o) => o.id)],
    ["planet", (rules.planets ?? []).map((p) => p.id)],
    ["age", rules.ages.map((a) => a.id)],
  ];
  issues = onlyOnce(issues, rules, raw);
  // no source and no use: told as `isolated_item`, not as something out of reach
  const isolated = new Set(issues.filter((i) => i.code === "isolated_item").map((i) => key("item", i.refs[0])));
  const wrecks = new Set(opts.wreck === false ? rules.builds.filter((b) => b.salvage).map((b) => key("build", b.id)) : []);
  let lost = 0;
  for (const [kind, list] of groups) {
    for (const id of list) {
      const r = model.reach.get(key(kind, id)) ?? { reachable: false };
      if (!r.reachable && !isolated.has(key(kind, id)) && !wrecks.has(key(kind, id))) lost++;
      reachability[key(kind, id)] = r;
      if (kind !== "age" && !Object.hasOwn(reachability, id)) reachability[id] = r;
    }
  }

  issues.sort((a, b) => Number(!!a.causedBy) - Number(!!b.causedBy) || ORDER[a.severity] - ORDER[b.severity]);
  const count = (s: Issue["severity"]) => issues.filter((i) => i.severity === s).length;
  return {
    ok: count("error") === 0,
    issues,
    reachability,
    stats: {
      items: rules.items.length,
      recipes: rules.recipes.length,
      builds: rules.builds.length,
      unlocks: rules.unlocks.length,
      objectives: rules.objectives.length,
      orders: rules.orders?.length ?? 0,
      ages: rules.ages.length,
      tutorialSteps: opts.tutorial?.length ?? 0,
      errors: count("error"),
      warnings: count("warning"),
      infos: count("info"),
      unreachable: lost,
      planets: rules.planets?.length ?? 0,
      rootErrors: issues.filter((i) => i.severity === "error" && !i.causedBy).length,
      consequences: issues.filter((i) => i.causedBy).length,
    },
  };
}
