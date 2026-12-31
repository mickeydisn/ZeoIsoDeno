/** The researches: the one that runs, the line of the next ones, the lessons, and what a research gives. */
import { mayorHolds, takeOne } from "../cityMayor/bodies.ts";
import { finite, placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { count, resize } from "../goods/inventory.ts";
import { buildOf, nameOf, openBuilds, standsAs, unlockOf, lessonColour } from "../rules/lookup.ts";
import { used } from "../goods/stats.ts";
import { stagesDone } from "../goals/monuments.ts";
import { paceFactor, researchFactor } from "../quarters/bonus.ts";
import { crewFactor, isOff, keptOf } from "../conf.ts";
import { roomFor, takes } from "../goods/stacks.ts";
import { crewPace } from "../day/rules.ts";
import { crewHome } from "../people/dwellers.ts";
import { addTo, amountOf } from "../goods/piles.ts";
import { isWorking, workingCount } from "../work/workshops.ts";
import type { GameState, Rules, Stack, UnlockDef } from "../types.ts";

/** The schools that can teach now: built, with their master at work. */
const teachingSchools = (s: GameState, rules: Rules) =>
  s.placed.filter((p) => p.built && buildOf(rules, p.build)?.school && isWorking(s, p));

/**
 * The studies of a research building take their vials from its archive, and give back those the research no longer
 * takes: what is read as "in the school" is then the whole building's.
 */
function stepArchives(s: GameState, rules: Rules, asks: (item: string) => boolean): void {
  for (const p of s.placed) {
    const def = p.part && buildOf(rules, p.build), of = def?.school && placedOf(s, p.part!.of);
    if (!def?.school || !of || !buildOf(rules, of.build)?.archive) continue;
    const move = (from: Stack[], to: Stack[], id: string, n: number): Stack[] => (addTo(to, id, n), from.flatMap((x) => x.id !== id ? [x] : x.n > n ? [{ id, n: x.n - n }] : []));
    for (const x of [...p.input]) {
      const n = asks(x.id) ? 0 : Math.min(x.n, takes(rules, of, x.id) ? roomFor(rules, of, x.id) : 0);
      if (n > 0) p.input = move(p.input, of.store, x.id, n);
    }
    for (const x of isOff(p) ? [] : [...of.store]) {
      const n = asks(x.id) ? Math.min(x.n - keptOf(of, x.id), def.school.inCap - amountOf(p.input, x.id)) : 0;
      if (n > 0) of.store = move(of.store, p.input, x.id, n);
    }
  }
}

/** Where a research stands, and what it waits for (the colour that is missing, when one is). */
export function researchStatus(s: GameState, rules: Rules) {
  const r = s.research;
  const u = r && unlockOf(rules, r.unlock);
  if (!r || !u) return null;
  const next = lessonColour(u, r);
  const need = u.cost.reduce((n, st) => n + st.n, 0);
  const fed = u.cost.reduce((n, st) => n + Math.min(st.n, r.fed[st.id] ?? 0), 0);
  const waiting = next && count(s.inventory, next.id) + mayorHolds(s, next.id) < 1 && !teachingSchools(s, rules).some((p) => amountOf(p.input, next.id) >= 1)
    ? { code: "research_wait", vars: { item: nameOf(rules, next.id), n: fed, need } }
    : null;
  return { unlock: u.id, fed, need, waiting };
}

// ---------- research ----------

/** The most research waiting in the line. */
export const STUDY_LINE = 5;

/**
 * The builds a research asks for that are not available yet, `known` being the researches counted as done.
 * With `needsAny`, none as soon as one of them is. A hidden one counts: its piece of a composed building is had.
 */
export function missingBuilds(s: GameState, rules: Rules, u: UnlockDef, known: readonly string[] = s.unlocks): string[] {
  if (!u.needsBuilds?.length) return [];
  const open = new Set(openBuilds({ ...s, unlocks: [...known] }, rules).map((b) => b.id));
  const lack = u.needsBuilds.filter((id) => !open.has(id));
  return u.needsAny && lack.length < u.needsBuilds.length ? [] : lack;
}

/**
 * What comes right before a research: what it `needs`, and for each building it asks for (`needsBuilds`) the
 * research that opens that building. A building that no research opens adds nothing; when one building is enough
 * (`needsAny`) and one of them is such, none of their researches comes before. What is known from the start never does,
 * nor what is only of its `group`.
 */
export function parentsOf(rules: Rules, u: UnlockDef): string[] {
  const out = new Set((u.needs ?? []).filter((id) => unlockOf(rules, id)));
  const openers = (u.needsBuilds ?? []).map((b) => rules.unlocks.find((x) => x.effects.builds?.includes(b)));
  if (!u.needsAny || openers.every((x) => x && !x.start)) for (const by of openers) if (by && !by.start) out.add(by.id);
  out.delete(u.id);
  return [...out];
}

/** Every research that comes before this one (a circle does not hang). */
export function ancestorsOf(rules: Rules, u: UnlockDef): Set<string> {
  const out = new Set<string>(), todo = parentsOf(rules, u);
  while (todo.length) {
    const id = todo.pop()!;
    if (out.has(id) || id === u.id) continue;
    out.add(id);
    todo.push(...parentsOf(rules, unlockOf(rules, id)!));
  }
  return out;
}

const AGES = new WeakMap<Rules["unlocks"], { builds: Rules["builds"]; of: Map<UnlockDef, number> }>();
/** `ageFound`, kept while the rules are the same lists: the research window and the goals ask it thousands of times. */
export function ageOf(rules: Rules, u: UnlockDef): number {
  let kept = AGES.get(rules.unlocks);
  if (kept?.builds !== rules.builds) AGES.set(rules.unlocks, kept = { builds: rules.builds, of: new Map() });
  let age = kept!.of.get(u);
  if (age === undefined) kept!.of.set(u, age = ageFound(rules, u));
  return age;
}

/**
 * The age a research belongs to, the one rule of the engine and of the window: the latest of its own, of the
 * earliest building it opens, of the buildings it asks for, and of what comes before it.
 */
function ageFound(rules: Rules, u: UnlockDef): number {
  const builds = new Map(rules.builds.map((b) => [b.id, b.age ?? 1]));
  let age = 1;
  for (const x of [u, ...[...ancestorsOf(rules, u)].map((id) => unlockOf(rules, id)!)]) {
    const opened = (x.effects.builds ?? []).map((id) => builds.get(id) ?? 1);
    const asked = (x.needsBuilds ?? []).map((id) => builds.get(id) ?? 1);
    age = Math.max(age, x.age ?? 1, opened.length ? Math.min(...opened) : 1, ...(x.needsAny && asked.length ? [Math.min(...asked)] : asked));
  }
  return age;
}

/** The age still to reach before this research may start, else 0. One put aside with its pieces goes on whatever the age. */
export function waitsAge(s: GameState, rules: Rules, u: UnlockDef): number {
  if (s.kept?.[u.id]) return 0;
  const age = ageOf(rules, u);
  return age > s.age ? age : 0;
}

const buildsRefusal = (rules: Rules, u: UnlockDef, lack: string[]) => new Refusal("needs_first", { name: u.name, need: lack.map((id) => buildOf(rules, id)?.name ?? id).join(u.needsAny ? " ou " : ", ") });

/** The stage of a monument a research still waits for, else null. */
export function waitsStage(s: GameState, rules: Rules, u: UnlockDef): { build: string; name: string; n: number } | null {
  const w = u.stage;
  if (!w || !rules.settings.quarters || s.kept?.[u.id] || stagesDone(s, rules, w.build) >= w.n) return null;
  return { build: w.build, name: buildOf(rules, w.build)?.name ?? w.build, n: w.n };
}

const stageRefusal = (u: UnlockDef, w: { name: string; n: number }) => new Refusal("research_stage", { name: u.name, n: w.n, build: w.name });

/** Does a research start now? (its needs are done, the age and the stage are there.) Says why not. */
function startRefusal(c: Ctx, u: UnlockDef): Refusal | null {
  const { s, rules } = c;
  for (const need of u.needs ?? []) {
    if (!s.unlocks.includes(need)) return new Refusal("needs_first", { name: u.name, need: unlockOf(rules, need)?.name ?? need });
  }
  const age = waitsAge(s, rules, u);
  if (age) return new Refusal("research_age", { name: u.name, n: age });
  const stage = waitsStage(s, rules, u);
  if (stage) return stageRefusal(u, stage);
  const lack = missingBuilds(s, rules, u);
  if (lack.length) return buildsRefusal(rules, u, lack);
  return null;
}

export function research(c: Ctx, id: string) {
  const { s, rules } = c;
  const u = unlockOf(rules, id);
  if (!u) throw new Refusal("unknown");
  if (u.auto) throw new Refusal("auto_only", { name: u.name });
  if (s.unlocks.includes(id)) throw new Refusal("researched", { name: u.name });
  const no = startRefusal(c, u);
  if (no) throw no;
  if (s.research?.unlock === id) throw new Refusal("researching", { name: u.name });
  // the research running is put aside with the pieces it used: it goes on from there later (nothing is lost)
  if (s.research && Object.keys(s.research.fed).length) (s.kept ??= {})[s.research.unlock] = s.research.fed;
  s.studies = s.studies.filter((x) => x !== id);
  begin(c, id);
}

/** Starts a research: it goes on from the pieces it had already used when it was put aside. */
function begin(c: Ctx, id: string) {
  const { s } = c;
  s.research = { unlock: id, fed: s.kept?.[id] ?? {}, acc: 0 };
  if (s.kept) delete s.kept[id];
  c.events.push({ type: "researchStarted", unlock: id });
}

/**
 * Is this line of waiting researches in a good order? Each one needs researches done, or running,
 * or earlier in the line. Gives the first one that is not, with what it lacks.
 */
function lineProblem(s: GameState, rules: Rules, line: string[]): Refusal | null {
  const known = new Set([...s.unlocks, ...(s.research ? [s.research.unlock] : [])]);
  for (const id of line) {
    const u = unlockOf(rules, id)!;
    for (const need of u.needs ?? []) {
      if (!known.has(need)) return new Refusal("needs_first", { name: u.name, need: unlockOf(rules, need)?.name ?? need });
    }
    const lack = missingBuilds(s, rules, u, [...known]);
    if (lack.length) return buildsRefusal(rules, u, lack);
    known.add(id);
  }
  return null;
}

/** Puts a research in the line of the next ones. With nothing running, it simply starts. */
export function study(c: Ctx, id: string) {
  const { s, rules } = c;
  const u = unlockOf(rules, id);
  if (!u) throw new Refusal("unknown");
  if (u.auto) throw new Refusal("auto_only", { name: u.name });
  if (s.unlocks.includes(id)) throw new Refusal("researched", { name: u.name });
  if (s.research?.unlock === id || s.studies.includes(id)) throw new Refusal("study_twice", { name: u.name });
  if (!s.research && !s.studies.length) return research(c, id);
  if (s.studies.length >= STUDY_LINE) throw new Refusal("study_full", { n: STUDY_LINE });
  const age = waitsAge(s, rules, u);
  if (age) throw new Refusal("research_age", { name: u.name, n: age });
  const stage = waitsStage(s, rules, u);
  if (stage) throw stageRefusal(u, stage);
  const line = [...s.studies, id];
  const no = lineProblem(s, rules, line);
  if (no) throw no;
  s.studies = line;
}

/** Takes a research out of the line: it had used nothing, so nothing is lost. */
export function unstudy(c: Ctx, index: number) {
  const { s, rules } = c;
  if (!finite(index) || !s.studies[index]) throw new Refusal("unknown");
  const line = s.studies.filter((_, i) => i !== index);
  const no = lineProblem(s, rules, line);
  if (no) throw new Refusal("study_needed", { name: unlockOf(rules, s.studies[index])?.name ?? "" });
  s.studies = line;
}

/** Changes the place of a research in the line, as long as every one still comes after what it needs. */
export function restudy(c: Ctx, from: number, to: number) {
  const { s, rules } = c;
  if (!finite(from, to) || !s.studies[from] || to < 0 || to >= s.studies.length) throw new Refusal("unknown");
  const line = [...s.studies];
  const [one] = line.splice(from, 1);
  line.splice(to, 0, one);
  const no = lineProblem(s, rules, line);
  if (no) throw no;
  s.studies = line;
}

/**
 * Stops the research running. The vials it had used are kept with it (`kept`): choosing it again goes on
 * from there. Nothing is given back to the bag, nothing is lost, and the bag never has to have room.
 */
export function stopResearch(c: Ctx) {
  const { s } = c;
  const r = s.research;
  if (!r) throw new Refusal("unknown");
  if (Object.keys(r.fed).length) (s.kept ??= {})[r.unlock] = r.fed;
  s.research = null;
}

/** The next research of the line that can start, or nothing. */
export function startNext(c: Ctx) {
  const { s, rules } = c;
  for (const id of s.studies) {
    const u = unlockOf(rules, id);
    if (!u || s.unlocks.includes(id)) {
      s.studies = s.studies.filter((x) => x !== id);
      return startNext(c);
    }
    if (startRefusal(c, u)) continue;
    s.studies = s.studies.filter((x) => x !== id);
    begin(c, id);
    return;
  }
}

/** Seconds the whole research takes as things stand: the player with vials in the bag, and every school at work that holds some. */
export function lessonSeconds(s: GameState, rules: Rules, u: UnlockDef): number {
  const schools = teachingSchools(s, rules);
  return u.cost.reduce((sum, c) => {
    const taught = schools.filter((p) => amountOf(p.input, c.id) >= 1).reduce((n, p) => n + paceFactor(s, rules, p) * crewFactor(workingCount(s, p)) * crewPace(s, rules, p) * crewHome(s, rules, p) / buildOf(rules, p.build)!.school!.seconds, 0);
    // nobody holds the colour yet: the player will teach it
    const bag = !taught || count(s.inventory, c.id) + mayorHolds(s, c.id) >= 1;
    return sum + c.n / ((bag ? researchFactor(s, rules) / rules.settings.teachSeconds : 0) + taught);
  }, 0);
}

/**
 * The research learns for `dt` seconds. A lesson takes one vial of the colour that is the most behind
 * (so the colours go together, in the proportion of the cost). The teachers add up: Ama, who takes
 * the vial from the bag (one per `teachSeconds`), and every school at work, which takes it from its
 * own stock (one per its `school.seconds`). A colour that nobody has stops the lesson.
 */
export function stepResearch(c: Ctx, dt: number) {
  const { s, rules } = c;
  // a growing building that stands keeps its research: it needs no research to stay
  const growing = [...new Set(s.placed.map((p) => p.build))].filter((id) => buildOf(rules, id)?.grows);
  const known = new Set(s.unlocks);
  for (const u of rules.unlocks) {
    if (u.effects.builds && !known.has(u.id) && !s.unlocks.includes(u.id) && growing.some((id) => u.effects.builds!.some((b) => standsAs(rules, id, b)))) learn(c, u);
  }
  if (!s.research && s.studies.length) startNext(c);
  const r = s.research;
  if (!r) return;
  const u = unlockOf(rules, r.unlock);
  if (!u) {
    s.research = null;
    return;
  }
  const teach = rules.settings.teachSeconds;
  stepArchives(s, rules, (id) => u.cost.some((x) => x.id === id && x.n > (r.fed[id] ?? 0)));
  r.acc = Math.min(Math.max(0, r.acc), 1);
  for (let left = dt; left > 1e-9;) {
    const col = lessonColour(u, r);
    if (!col) break;
    const schools = teachingSchools(s, rules).filter((p) => amountOf(p.input, col.id) >= 1);
    const bag = count(s.inventory, col.id) + mayorHolds(s, col.id) >= 1;
    const rate = (bag ? researchFactor(s, rules) / teach : 0) + schools.reduce((n, p) => n + paceFactor(s, rules, p) * crewFactor(workingCount(s, p)) * crewPace(s, rules, p) * crewHome(s, rules, p) / buildOf(rules, p.build)!.school!.seconds, 0);
    if (rate <= 0) break; // the colour is missing: the lesson stops
    const toNext = (1 - r.acc) / rate;
    if (toNext > left + 1e-12) {
      r.acc += rate * left;
      break;
    }
    left -= toNext;
    r.acc = 0;
    // the vial comes from a school first (the fullest), else from the bag
    const from = [...schools].sort((a, b) => amountOf(b.input, col.id) - amountOf(a.input, col.id) || a.id - b.id)[0];
    if (from) from.input = from.input.map((x) => x.id === col.id ? { id: x.id, n: x.n - 1 } : x).filter((x) => x.n > 0);
    else takeOne(s, col.id);
    used(c, col.id, 1, from?.id);
    r.fed[col.id] = (r.fed[col.id] ?? 0) + 1;
  }
  if (lessonColour(u, r)) return;
  s.research = null;
  learn(c, u);
  startNext(c);
}

/** The researches known from the start (`UnlockDef.start`), in a new game and in a loaded one: no event. */
export function knowStart(s: GameState, rules: Rules): void {
  for (const u of rules.unlocks) if (u.start && !s.unlocks.includes(u.id)) s.unlocks.push(u.id);
}

/** A research is known: by the work of the village, or given by a plan of the capsule. */
export function learn(c: Ctx, u: UnlockDef) {
  const { s } = c;
  s.unlocks.push(u.id);
  if (s.kept) delete s.kept[u.id];
  // after a plan of the capsule, a smaller bag researched later never shrinks the bigger one
  if (u.effects.bag !== undefined && (!s.ordersDone || u.effects.bag > s.inventory.size)) s.inventory = resize(s.inventory, u.effects.bag);
  c.events.push({ type: "unlocked", unlock: u.id, builds: u.effects.builds ?? [] });
}
