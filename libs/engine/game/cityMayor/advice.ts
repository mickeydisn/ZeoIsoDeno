/** A task of the mayor in words (texts `mayor_do_*` and `mayor_why_*` of the rules): what to do, and why. Pure. */
import { say } from "../rules.ts";
import { buildOf, nameOf, unlockOf } from "../rules/lookup.ts";
import type { GameState, Rules } from "../types.ts";
import { type Task, taskLeft } from "./task.ts";

export interface TaskWords {
  text: string;
  why: string;
  /** The good or the building of its picture. */
  item?: string;
  build?: string;
}

const named = (list: readonly { id: string; name: string }[] | undefined, id: string | undefined): string => list?.find((x) => x.id === id)?.name ?? "";

/** `done`: told among those done. */
export function taskWords(s: GameState, rules: Rules, t: Task, done = false): TaskWords {
  const at = t.id === undefined ? undefined : s.placed.find((p) => p.id === t.id), def = at && buildOf(rules, at.build);
  const kind = t.do === "grow" ? named(def?.grows?.kinds, t.what) : "", recipe = t.do === "craft" ? rules.recipes.find((r) => r.id === t.what) : undefined;
  const made = recipe?.out.id;
  const what = kind || (made ? nameOf(rules, made) : t.what && buildOf(rules, t.what)?.name) || "";
  const name = t.do === "study" ? unlockOf(rules, t.what!)?.name : t.do === "village" || t.do === "leave" ? named(rules.neighbours, t.what) || "les voisins" : def?.name;
  const n = done ? t.n : Math.max(1, taskLeft(s, rules, t));
  const vars = { n, what, name: name ?? what, build: def?.name ?? what, item: t.item ? nameOf(rules, t.item) : "" };
  const build = t.do === "build" || t.do === "bonus" ? t.what : at?.build;
  return { text: say(rules, `mayor_do_${t.do}`, vars), why: whyOf(rules, t), ...(t.item && t.do !== "pave" && t.do !== "street" && t.do !== "bonus" ? { item: t.item } : made ? { item: made } : {}), ...(build ? { build } : {}) };
}

function whyOf(rules: Rules, { reason }: Task): string {
  const quest = named(rules.objectives.map((o) => ({ id: o.id, name: o.text })), reason?.quest), code = `mayor_why_${reason?.topic.replaceAll(" ", "_")}`;
  const vars = { ...(quest ? { quest } : {}), ...(reason?.item ? { item: nameOf(rules, reason.item) } : {}) };
  // a reason with a hole nothing fills is not told
  const holes = [...(rules.texts[code] ?? "{none}").matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  return say(rules, holes.every((k) => k in vars) ? code : "mayor_why_any", vars);
}
