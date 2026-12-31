/** What a research needs and what a big research's frame holds. Pure. */
import { ageOf, ancestorsOf, parentsOf } from "@iso-engine/game/research/research.ts";
import { unlockOf } from "@iso-engine/game/rules/lookup.ts";
import type { BuildDef, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import type { TreeNode } from "./researchTree.ts";

/** The parents to draw: one already implied by a longer way is left out. */
export function directParents(rules: Rules, u: UnlockDef): string[] {
  const parents = parentsOf(rules, u);
  const before = new Map(parents.map((p) => [p, ancestorsOf(rules, unlockOf(rules, p)!)]));
  return parents.filter((p) => !parents.some((q) => q !== p && before.get(q)!.has(p) && !before.get(p)!.has(q)));
}

export interface BoxPart {
  build: BuildDef;
  name: string;
  gate?: UnlockDef;
}

/** What a big research holds: its building, the small ones it is made of, what it needs, and what is only of its group. */
export interface Box {
  build: BuildDef;
  parts: BoxPart[];
  needs: UnlockDef[];
  group: UnlockDef[];
}

/** A big research whose frame is a choice: nothing in it is asked for, or one workshop only. */
export const isGroup = (u: UnlockDef): boolean => !!u.needsAny || !!u.group?.length;

/** What a big research's frame holds: the buildings it is made of, its `group` and `needs`. Undefined for the others. */
export function boxOf(rules: Rules, u: UnlockDef): Box | undefined {
  const find = (id: string) => rules.builds.find((b) => b.id === id);
  const grown = (u.effects.builds ?? []).map(find).filter((b) => !!b?.grows) as BuildDef[];
  const build = grown.find((b) => b.grows!.kinds.some((k) => k.gives?.work)) ?? grown[0];
  if (!build) return undefined;
  const small = build.grows!.kinds.some((k) => k.gives?.work) && !!u.needsBuilds?.length;
  const said = (ids?: string[]) => (ids ?? []).map((id) => unlockOf(rules, id)).filter((x) => !!x && !x.effects.builds?.some((b) => u.needsBuilds?.includes(b))) as UnlockDef[];
  // the knowledge of the age comes before everything in it: no quarter holds it
  const lore = (x: UnlockDef) => ageOf(rules, x) === ageOf(rules, u) && !!x.effects.builds?.some((b) => find(b)?.grows?.config.startsWith("grow_research"));
  const needs = said(u.needs).filter((x) => !lore(x)), group = said(u.group);
  // else a research of its age must stand in it: one it needs, or one that opens a building it asks for
  const gates = (u.needsBuilds ?? []).flatMap((id) => rules.unlocks.filter((x) => x.effects.builds?.includes(id)));
  if (!small && ![...group, ...needs, ...gates].some((x) => ageOf(rules, x) === ageOf(rules, u))) return undefined;
  const names = new Map<string, string>();
  for (const k of build.grows!.kinds) {
    if (k.gives?.work) names.set(find(k.gives.work.build)?.tableOf ?? k.gives.work.build, k.name);
  }
  const order = [...names.keys()];
  const at = (id: string) => order.includes(id) ? order.indexOf(id) : order.length;
  const parts = [...u.needsBuilds ?? []].sort((a, b) => at(a) - at(b)).flatMap((id) => {
    const b = find(id);
    if (!b) return [];
    const gate = rules.unlocks.find((x) => x.effects.builds?.includes(id));
    return [{ build: b, name: names.get(id) ?? b.name, ...(gate ? { gate } : {}) }];
  });
  return { build, parts, needs, group };
}

/** Is one workshop still to be researched before the group opens? (none of them is there from the start) */
export const asksOne = (u: UnlockDef, box: Box): boolean => !!u.needsAny && box.parts.length > 0 && box.parts.every((p) => p.gate && !p.gate.start);

/** In a group's frame: "one" / "free" (the big one asks one workshop / nothing), "must" or "any" (a choice). */
export function frameRole(rules: Rules, n: Pick<TreeNode, "id" | "frame" | "build">): "one" | "free" | "must" | "any" | undefined {
  const u = n.frame ? unlockOf(rules, n.frame) : undefined, box = u && isGroup(u) ? boxOf(rules, u) : undefined;
  if (!u || !box) return undefined;
  if (n.id === u.id) return asksOne(u, box) ? "one" : "free";
  return !n.build && box.needs.some((x) => x.id === n.id) ? "must" : "any";
}

export function piecesOf(rules: Rules, u: UnlockDef): string[] {
  return rules.builds.filter((b) => b.grows && !b.hidden).flatMap((b) => {
    const names = b.grows!.kinds.filter((k) => k.unlock === u.id).map((k) => k.name);
    return names.length ? [`${b.name} : ${names.join(", ")}`] : [];
  });
}
