/**
 * Objectives and the composed buildings ("quartiers": builds with `grows`). Pure, shared by
 * agent-tools/maire-equilibre/objectives_report.ts and tests/objectives_test.ts.
 */
import { chainsOf } from "../goals/objectives.ts";
import { growRoom } from "../growing/room.ts";
import { standsAs, unlockOf, monumentsOf } from "../rules/lookup.ts";
import type { GrowKind } from "../growing/types.ts";
import { OBJECTIVE_LINES, type BuildDef, type Condition, type ObjectiveDef, type Rules, type Stack } from "../types.ts";

export interface Part {
  quarter: BuildDef;
  kind: GrowKind;
}

export const quartersOf = (rules: Rules): BuildDef[] => rules.builds.filter((b) => b.grows && !b.hidden);

/**
 * The parts that stand for a solo building: they do its work (`gives.work.build`); for a home or a store, which
 * have no work, they give beds, or are the part of the same id that stores.
 */
export function partsFor(rules: Rules, id: string): Part[] {
  const b = rules.builds.find((x) => x.id === id);
  if (!b || b.grows) return [];
  return quartersOf(rules).flatMap((quarter) => quarter.grows!.kinds
    .filter((k) => (k.gives?.work && standsAs(rules, k.gives.work.build, id)) || (b.role === "house" && !!k.gives?.beds) ||
      (b.role === "depot" && !!k.gives?.capacity && (k.id === id || id === "woodpile")))
    .map((kind) => ({ quarter, kind })));
}

/** The minute line, then the side chains, in the order they are played. */
export const orderedObjectives = (rules: Rules): ObjectiveDef[] => OBJECTIVE_LINES.flatMap((line) => chainsOf(rules, line).flat());

/** The age a condition speaks of (of its building or research), 1 when it says none. */
export function conditionAge(rules: Rules, c: Condition): number {
  if (c.type === "built" || c.type === "stage" || c.type === "grown") return rules.builds.find((b) => b.id === c.build)?.age ?? 1;
  return c.type === "unlocked" ? unlockOf(rules, c.unlock)?.age ?? 1 : 1;
}

/** Each step of the minute line with its age: never less than the step before. */
export function minuteSteps(rules: Rules): { o: ObjectiveDef; age: number }[] {
  let age = 1;
  return (chainsOf(rules, "minute")[0] ?? []).map((o) => ({ o, age: age = Math.max(age, conditionAge(rules, o.when)) }));
}

/** A step that asks for one block of a quarter also has the player put the quarter down, when none stands ("pose un camp, avec une mine"). */
export const founds = (c: Condition) => c.type === "grown" && c.n === 1;

export interface SoloStep {
  id: string;
  build: string;
  age: number;
  /** The quarters open by this age that hold it. */
  parts: Part[];
  /** It is one of the first steps taught by hand, before any of them: it may stay. */
  taught: boolean;
}

/** The steps that ask for a building on its own although a quarter has a part doing its work. `taught`: the hand-taught ones. */
export function soloSteps(rules: Rules, taught: ReadonlySet<string> = new Set()): SoloStep[] {
  return minuteSteps(rules).flatMap(({ o, age }) => {
    if (o.when.type !== "built") return [];
    const build = o.when.build, b = rules.builds.find((x) => x.id === build);
    // a generator, a pole or an arm is put where the power or the goods are needed, on its own
    const onMap = !b?.hidden && (b?.arm || b?.pole || b?.power?.gives);
    const parts = onMap ? [] : partsFor(rules, build).filter((p) => p.quarter.age <= age);
    return parts.length ? [{ id: o.id, build, age, parts, taught: age === 1 && taught.has(o.id) }] : [];
  });
}

/**
 * Plays the step-by-step line with only what the steps before it asked for: the buildings and parts put down, the
 * researches done (a step does its own). Returns what a step cannot do: a thing nobody makes yet, a part its
 * building has no room for. Up to the age `upTo`: the composed buildings stop at 4, after it the line leaves
 * most workshops to the player.
 */
export function walk(rules: Rules, upTo = 4): string[] {
  const out: string[] = [], known = new Set<string>(), placed = new Set<string>();
  const parts = new Map<string, { kind: string; n: number }[]>();
  let age = 1, step = "";
  const fail = (what: string) => out.push(`${step}: ${what}`);
  const def = (id: string) => rules.builds.find((b) => b.id === id)!;
  const open = (b: BuildDef) => {
    const gates = rules.unlocks.filter((u) => u.effects.builds?.includes(b.id));
    return gates.length ? gates.some((u) => known.has(u.id)) : b.age <= age;
  };

  /** What can be had now: the hands, the recipes at the tables that stand, the posts and workshops that stand. */
  function items(): Set<string> {
    const got = new Set<string>();
    const acting = new Set(placed);
    for (const [q, list] of parts) for (const p of list) {
      const work = def(q).grows!.kinds.find((k) => k.id === p.kind)?.gives?.work?.build;
      if (work) acting.add(work);
    }
    for (const b of rules.builds) b.salvage?.forEach((x) => got.add(x.id));
    const locked = (id: string) => rules.unlocks.some((u) => u.effects.ores?.includes(id) && !known.has(u.id));
    for (let size = -1; size !== got.size;) {
      size = got.size;
      for (const h of rules.harvest) {
        if (!h.gives || locked(h.gives.id)) continue;
        for (const x of [h.gives, h.also, h.find]) if (x) got.add(x.id);
      }
      for (const id of acting) {
        const b = def(id);
        if (b.extractor) got.add(b.extractor.item);
        if (b.workshop?.in.every((x) => got.has(x.id))) b.workshop.out.forEach((x) => got.add(x.id));
      }
      for (const r of rules.recipes) {
        if ((r.at === "hand" || acting.has(r.at)) && (!r.needs || known.has(r.needs)) && r.in.every((x) => got.has(x.id))) got.add(r.out.id);
      }
    }
    return got;
  }
  const pay = (cost: Stack[], what: string) => {
    const got = items(), lack = cost.filter((x) => !got.has(x.id)).map((x) => x.id);
    if (lack.length) fail(`${what} asks for ${lack.join(", ")}, which nothing put down yet gives`);
  };
  function research(id: string, seen = new Set<string>()) {
    const u = unlockOf(rules, id);
    if (!u || known.has(id) || seen.has(id)) return;
    seen.add(id);
    if ((u.age ?? 1) > age) fail(`research ${id} is of age ${u.age}`);
    for (const n of u.needs ?? []) research(n, seen);
    const asked = (u.needsBuilds ?? []).map(def), shut = asked.filter((b) => !open(b));
    if (shut.length && !(u.needsAny && shut.length < asked.length)) {
      const gate = rules.unlocks.find((x) => x.effects.builds?.includes(shut[0].id));
      if (gate) research(gate.id, seen);
      else fail(`research ${id} asks for ${shut[0].id}, not open`);
    }
    pay(u.cost, `research ${id}`);
    known.add(id);
  }
  function put(b: BuildDef) {
    const gate = rules.unlocks.find((u) => u.effects.builds?.includes(b.id));
    if (gate && !open(b)) research(gate.id);
    if (!open(b)) fail(`${b.id} is not open`);
    pay(b.stages?.length ? b.stages.flatMap((x) => x.cost) : b.cost, b.id);
    placed.add(b.id);
  }
  function grow(q: BuildDef, kind: string, n: number) {
    const k = q.grows!.kinds.find((x) => x.id === kind)!, list = parts.get(q.id) ?? [];
    parts.set(q.id, list);
    if (k.unlock) research(k.unlock);
    const has = list.reduce((s, p) => s + (p.kind === kind ? p.n : 0), 0);
    if (has >= n) return;
    pay(k.cost, `${q.id}/${kind}`);
    const room = growRoom(q.grows!, list, [{ kind, n: n - has }], [...known], q.grows!.sizes?.[0] ?? q.grows!.max);
    if (room.refused) fail(`no room for ${q.id}/${kind}: ${room.refused.why}`);
    list.push({ kind, n: n - has });
  }

  for (const s of minuteSteps(rules)) {
    if (s.age > upTo) break;
    step = s.o.id;
    // the monument of an age is raised before the next one begins
    while (age < s.age) {
      for (const goal of monumentsOf(rules, age + 1)) put(goal);
      age++;
    }
    const c = s.o.when;
    if (c.type === "unlocked") research(c.unlock);
    else if (c.type === "built") {
      const b = def(c.build);
      put(b);
      // a new composed building orders its first unit by itself
      if (b.grows?.first) grow(b, b.grows.first, 1);
    } else if (c.type === "grown") {
      if (!placed.has(c.build)) {
        if (c.n === 1) put(def(c.build));
        else fail(`${c.build} is not put down`);
      }
      if (c.kind && placed.has(c.build)) grow(def(c.build), c.kind, c.n);
    } else if (c.type === "produced") pay([{ id: c.item, n: c.n }], "the step");
    else if (c.type === "crafted") pay([{ id: rules.recipes.find((r) => r.id === c.recipe)!.out.id, n: 1 }], "the step");
  }
  return out;
}

/** Part steps that come before the step that puts their quarter down (the first hamlet and circle are of the tutorial). */
export function partsBeforeQuarter(rules: Rules): string[] {
  const founded = new Set<string>(), out: string[] = [];
  for (const { o } of minuteSteps(rules)) {
    if (o.when.type === "built" || (o.when.type === "grown" && founds(o.when))) founded.add(o.when.build);
    if (o.when.type === "grown" && !founded.has(o.when.build)) out.push(o.id);
  }
  return out;
}
