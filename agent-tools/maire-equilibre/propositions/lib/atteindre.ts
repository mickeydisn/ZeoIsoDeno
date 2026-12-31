/**
 * What a town can make with a given set of researches: every good is reached from the ground up, its workshop, the piece of
 * quarter that holds it and their prices included. `acquis`: the researches nobody can have skipped before an age.
 *   import { faisables, acquis, avantRecherche } from "./lib/atteindre.ts"
 */
import { waysTo } from "../../../../libs/engine/game/mayor/place/gates.ts";
import { ancestorsOf, ageOf } from "../../../../libs/engine/game/research/research.ts";
import type { BuildDef, Rules, Stack, UnlockDef } from "../../../../libs/engine/game/types.ts";

const portes = new WeakMap<Rules, Map<string, string[]>>();
/** The researches that open each building or ore. */
function portesDe(rules: Rules): Map<string, string[]> {
  let m = portes.get(rules);
  if (!m) {
    portes.set(rules, m = new Map());
    for (const u of rules.unlocks) for (const b of [...u.effects.builds ?? [], ...(u.effects.ores ?? []).map((o) => `ore ${o}`)]) m.set(b, [...m.get(b) ?? [], u.id]);
  }
  return m;
}

/** The goods that can be made at `age` with `connus`, the prices of all that is needed to make them counted. */
export function faisables(rules: Rules, age: number, connus: Set<string>): Set<string> {
  const ouvre = portesDe(rules), auto = new Set(rules.unlocks.filter((u) => u.auto || u.start).map((u) => u.id));
  const su = (id: string) => connus.has(id) || auto.has(id);
  const libre = (id: string) => (ouvre.get(id) ?? []).every((u) => su(u)) || (ouvre.get(id) ?? []).some(su);
  const out = new Set<string>(), a = (list: readonly Stack[]) => list.every((c) => out.has(c.id));
  // what grows or lies on the ground, taken by hand
  for (const h of rules.harvest) if (h.gives && !h.label?.startsWith("vox_ore_")) out.add(h.gives.id);
  const pose = (b: BuildDef): boolean => {
    if (b.planet || (b.age ?? 1) > age || !libre(b.id)) return false;
    if (b.extractor && !libre(`ore ${b.extractor.item}`)) return false;
    if (!b.hidden && !b.tableOf) return a(b.cost);
    return waysTo(rules, b).some((w) => (w.grow.age ?? 1) <= age && libre(w.grow.id) && a(w.grow.cost) && a(w.kind.cost) && (!w.kind.unlock || su(w.kind.unlock)));
  };
  for (let bouge = true; bouge;) {
    bouge = false;
    const met = (id: string) => !out.has(id) && (out.add(id), bouge = true);
    for (const b of rules.builds) {
      if (!b.extractor && !b.workshop) continue;
      if (b.workshop && !a(b.workshop.in)) continue;
      if (![b.extractor?.item, ...(b.workshop?.out ?? []).map((o) => o.id)].some((id) => id && !out.has(id)) || !pose(b)) continue;
      if (b.extractor) met(b.extractor.item);
      for (const o of b.workshop?.out ?? []) met(o.id);
    }
    for (const r of rules.recipes) if (!out.has(r.out.id) && (!r.needs || su(r.needs)) && a(r.in)) met(r.out.id);
  }
  return out;
}

/** The age of a building (the capsule of the start has none), or of what its piece works as. */
function ageDu(rules: Rules, id: string, kind?: string): number {
  const b = rules.builds.find((x) => x.id === id), k = b?.grows?.kinds.find((x) => x.id === kind);
  const work = rules.builds.find((x) => x.id === k?.gives?.work?.build), u = rules.unlocks.find((x) => x.id === k?.unlock);
  return Math.max(...[b, work].map((x) => x && (x.age ?? 1) < 90 ? x.age ?? 1 : 1), u ? ageOf(rules, u) : 1);
}

/** The researches every game has done on reaching `age`: those the monuments and quests of the ages before lead through, and what makes their goods. */
export function acquis(rules: Rules, age: number): Set<string> {
  const par = new Map(rules.unlocks.map((u) => [u.id, u])), out = new Set<string>();
  const prend = (u: UnlockDef | undefined) => {
    if (!u || out.has(u.id)) return;
    out.add(u.id);
    for (const x of ancestorsOf(rules, u)) out.add(x);
  };
  let n = 1;
  const suite = new Map(rules.objectives.map((o) => [o.id, o])), menes = new Set(rules.objectives.map((o) => o.next));
  for (let o = rules.objectives.find((x) => x.line === "minute" && !x.planet && !menes.has(x.id)); o; o = suite.get(o.next ?? "")) {
    const w = o.when;
    if (w.type === "unlocked") n = Math.max(n, ageOf(rules, par.get(w.unlock)!));
    if ("build" in w) n = Math.max(n, ageDu(rules, w.build, "kind" in w ? w.kind : undefined));
    if (n >= age) break;
    if (w.type === "unlocked") prend(par.get(w.unlock));
    if (w.type === "grown" && w.kind) {
      const k = rules.builds.find((b) => b.id === w.build)?.grows?.kinds.find((x) => x.id === w.kind);
      if (k?.unlock) prend(par.get(k.unlock));
    }
    if ("build" in w) for (const u of portesDe(rules).get(w.build) ?? []) prend(par.get(u));
  }
  return out;
}

/** Adds to `connus` the fewest researches that let `items` be made: whoever asks for them leads there. */
function outille(rules: Rules, age: number, connus: Set<string>, items: string[], vus = new Set<string>()): void {
  for (const id of items) {
    if (vus.has(id) || faisables(rules, age, connus).has(id)) continue;
    vus.add(id);
    const voies = rules.builds.filter((b) => !b.planet && (b.age ?? 1) <= age && (b.extractor?.item === id || b.workshop?.out.some((o) => o.id === id))).flatMap((b) => {
      const pieces = b.hidden || b.tableOf ? waysTo(rules, b) : [undefined];
      return pieces.map((w) => {
        const clefs = [w?.kind.unlock, ...[b.id, w?.grow.id, `ore ${b.extractor?.item}`].flatMap((x) => (portesDe(rules).get(x ?? "") ?? []).slice(0, 1))].filter((x): x is string => !!x);
        const tout = new Set(clefs.flatMap((c) => [c, ...ancestorsOf(rules, rules.unlocks.find((u) => u.id === c)!)]));
        return { tout, faut: [...b.workshop?.in ?? [], ...w?.kind.cost ?? b.cost, ...w?.grow.cost ?? []].map((c) => c.id) };
      });
    }).sort((x, y) => [...x.tout].filter((u) => !connus.has(u)).length - [...y.tout].filter((u) => !connus.has(u)).length);
    const main = rules.recipes.find((r) => r.out.id === id);
    if (main?.needs) connus.add(main.needs);
    if (voies.length) voies[0].tout.forEach((u) => connus.add(u));
    outille(rules, age, connus, [...voies[0]?.faut ?? [], ...main?.in.map((c) => c.id) ?? []], vus);
  }
}

/** What can be made while a research is still to do: its ancestors, what the ages before could not skip (their monuments paid), and what leads to the goods `payes` it already asks for. */
export function avantRecherche(rules: Rules, u: UnlockDef, payes: string[] = u.cost.map((c) => c.id)): Set<string> {
  const age = ageOf(rules, u), connus = new Set([...acquis(rules, age), ...ancestorsOf(rules, u)]);
  for (const b of rules.builds) if (b.ageUp && b.ageUp <= age) outille(rules, b.ageUp - 1, connus, (b.stages ?? []).flatMap((x) => x.cost.map((c) => c.id)));
  outille(rules, age, connus, payes);
  // (it cannot pay for itself, nor what comes after it)
  for (const x of [...connus]) if (x === u.id || ancestorsOf(rules, rules.unlocks.find((y) => y.id === x)!).has(u.id)) connus.delete(x);
  return faisables(rules, age, connus);
}
