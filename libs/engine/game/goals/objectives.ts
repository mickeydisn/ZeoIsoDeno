/**
 * The three objectives always shown, one per line:
 *   minute  a chain of small steps that teaches the game, one at a time;
 *   long    what the camp does by itself (30 minutes);
 *   phase   the way to the next age.
 * An objective done shows the next one of its line. A line ends when its chain ends.
 *
 * A condition is read from the state (what was made, built, researched), never from
 * a past event: a loaded game finds the same objectives as the one that was saved.
 */
import { needOf, quarterLit } from "../current/current.ts";
import { counted } from "../growing/free.ts";
import type { Ctx } from "../ctx.ts";
import { createRng } from "../../core/rng.ts";
import { ageOf, missingBuilds } from "../research/research.ts";
import { objectiveOf, orderOf, standsAs, unlockOf } from "../rules/lookup.ts";
import { perMinute } from "../goods/stats.ts";
import { OBJECTIVE_LINES, type Condition, type GameState, type ObjectiveDef, type OrderDef, type Placed, type Rules } from "../types.ts";

/**
 * Whether what a recipe makes was already spent in another one: the capsule gives some (the rope of the axe), so a
 * player may go on without ever making one, and the chain must not wait for him.
 */
function usedUp(id: string, s: GameState, rules: Rules): boolean {
  const out = rules.recipes.find((r) => r.id === id)?.out.id;
  return rules.recipes.some((r) => (s.stats.crafted[r.id] ?? 0) > 0 && r.in.some((i) => i.id === out));
}

/** How far a condition is: `have` out of `need`, in the unit of the condition. */
export function progressOf(cond: Condition, s: GameState, rules: Rules): { have: number; need: number } {
  const built = (id: string) => s.placed.filter((p) => standsAs(rules, p.build, id) && p.built).length;
  // a place of knowledge: the research buildings of its age or later count, and for the first one the school of before too.
  // A later age asks for its own: the circle of the elders does not put down the house of knowledge
  const school = (p: Placed) => p.built && !!rules.builds.find((b) => b.id === p.build)?.school;
  const asked = "build" in cond ? rules.builds.find((b) => b.id === cond.build) : undefined, learns = !!asked?.archive, first = learns && asked!.age === 1;
  switch (cond.type) {
    case "produced":
      return { have: s.stats.produced[cond.item] ?? 0, need: cond.n };
    case "crafted":
      return { have: usedUp(cond.recipe, s, rules) ? cond.n : s.stats.crafted[cond.recipe] ?? 0, need: cond.n };
    case "built":
      if (learns) {
        const counts = (p: Placed) => {
          const b = rules.builds.find((x) => x.id === p.build);
          return !!b?.archive && b.age >= asked!.age || first && school(p) && !p.part;
        };
        return { have: s.placed.filter((p) => p.built && counts(p)).length, need: cond.n };
      }
      return { have: built(cond.build), need: cond.n };
    case "grown": {
      if (first) return { have: s.placed.reduce((n, p) => n + (school(p) ? p.part?.n ?? 1 : 0), 0), need: cond.n };
      const units = s.placed.filter((p) => standsAs(rules, p.build, cond.build)).map((p) => cond.kind ? (p.grow?.done ?? []).reduce((n, d) => n + (d.kind === cond.kind ? d.n : 0), 0) : counted(rules.builds.find((b) => b.id === p.build)?.grows, p.grow?.done ?? []));
      return { have: Math.max(0, ...units), need: cond.n };
    }
    case "stage": {
      const of = rules.builds.find((b) => b.id === cond.build)?.stages?.length ?? 0;
      const done = s.placed.filter((p) => p.build === cond.build).map((p) => p.built ? of : Math.floor(p.progress * of + 1e-6));
      return { have: Math.max(0, ...done), need: cond.n };
    }
    case "lit": {
      // the quarters that need current and have it
      const lit = (p: Placed) => p.built && p.build.startsWith("grow_") && (!cond.build || standsAs(rules, p.build, cond.build)) && needOf(rules, p) > 0 && quarterLit(s, rules, p);
      return { have: s.placed.filter(lit).length, need: cond.n };
    }
    case "population":
      return { have: s.citizens.length, need: cond.n };
    case "employed":
      return { have: s.citizens.filter((z) => z.job !== null).length, need: cond.n };
    case "unlocked":
      return { have: s.unlocks.includes(cond.unlock) ? 1 : 0, need: 1 };
    case "seen":
      // a village that already digs it never makes the player go and touch it: the chain waited there for ages
      return { have: (s.seen ?? []).includes(cond.item) || (s.stats.produced[cond.item] ?? 0) > 0 ? 1 : 0, need: 1 };
    case "salvaged":
      // the wreck is a site that has not been worked to its end yet
      return { have: s.placed.some((p) => p.build === cond.build && !p.built) ? 0 : 1, need: 1 };
    case "flags":
      return { have: [s, ...Object.values(s.worlds ?? {})].filter((w) => w.flag).length, need: cond.n };
    case "highBridge":
      return { have: Object.keys(s.decks ?? {}).length, need: cond.n };
    case "age":
      return { have: s.age, need: cond.n };
    case "rate":
      // what the posts brought in the last minute, not what the player picked
      return { have: Math.round(perMinute(s, rules, cond.item, "in", "building") * 10) / 10, need: cond.perMin };
    case "automated":
      // how many of the items a building brings in by itself, at the asked pace or more
      return {
        have: cond.items.filter((item) => perMinute(s, rules, item, "in", "building") >= cond.perMin).length,
        need: cond.items.length,
      };
  }
}

/** True when the condition is true now. */
export function holds(cond: Condition, s: GameState, rules: Rules): boolean {
  const p = progressOf(cond, s, rules);
  return p.have >= p.need;
}

/** The chains of a line, from their first objectives: one, but for the side line "grow" (one per building). */
export function chainsOf(rules: Rules, line: ObjectiveDef["line"]): ObjectiveDef[][] {
  const ofLine = rules.objectives.filter((o) => o.line === line);
  const next = new Set(ofLine.map((o) => o.next).filter((x): x is string => !!x));
  const heads = ofLine.filter((o) => !next.has(o.id)).slice(0, line === "grow" ? undefined : 1);
  return heads.map((head) => {
    const chain: ObjectiveDef[] = [];
    for (let o: ObjectiveDef | undefined = head; o && !chain.includes(o); o = o.next ? objectiveOf(rules, o.next) : undefined) chain.push(o);
    return chain;
  });
}

/**
 * A side chain that grows a composed building waits for it to stand (the step-by-step line puts it down). One that
 * begins with a research waits for its age, the researches it needs and the buildings it asks for. */
function started(s: GameState, rules: Rules, chain: ObjectiveDef[]): boolean {
  const first = chain[0].when;
  if (chain[0].line !== "grow" || chain.some((o) => s.done.includes(o.id))) return true;
  if (first.type === "grown") return s.placed.some((p) => p.built && standsAs(rules, p.build, first.build));
  if (first.type !== "unlocked" || s.unlocks.includes(first.unlock)) return true;
  const u = unlockOf(rules, first.unlock);
  return !u || ageOf(rules, u) <= s.age && (u.needs ?? []).every((id) => s.unlocks.includes(id)) && !missingBuilds(s, rules, u).length;
}

/** The objectives of a line that are in hand: one, but for the side line "grow" (one per chain that has started). */
export function currentObjectives(s: GameState, rules: Rules, line: ObjectiveDef["line"]): ObjectiveDef[] {
  return chainsOf(rules, line).flatMap((chain) => {
    const cur = started(s, rules, chain) ? chain.find((o) => !s.done.includes(o.id)) : undefined;
    return cur ? [cur] : [];
  });
}

/** The objective of a line that is not done yet (the first chain's), or null when the line is over. */
export function currentObjective(s: GameState, rules: Rules, line: ObjectiveDef["line"]): ObjectiveDef | null {
  return currentObjectives(s, rules, line)[0] ?? null;
}

export interface VisibleObjective {
  id: string;
  line: string;
  text: string;
  have: number;
  need: number;
}

/** The objectives to show: at most three, one per line, in the order minute, long, phase. */
export function visibleObjectives(s: GameState, rules: Rules): VisibleObjective[] {
  const out: VisibleObjective[] = [];
  for (const line of OBJECTIVE_LINES) {
    const o = currentObjective(s, rules, line);
    if (!o) continue;
    out.push({ id: o.id, line, text: o.text, ...progressOf(o.when, s, rules) });
  }
  return out;
}

/** The age each small step belongs to: the one of what it asks for, never less than the step before. */
const stepAges = new WeakMap<Rules, Map<string, number>>();
function ageOfStep(rules: Rules, id: string): number {
  let ages = stepAges.get(rules);
  if (!ages) {
    stepAges.set(rules, ages = new Map());
    // another planet has its own steps, of no age
    const steps = rules.objectives.filter((o) => o.line === "minute" && !o.planet), next = new Set(steps.map((o) => o.next));
    let age = 1;
    for (let o = steps.find((x) => !next.has(x.id)); o && !ages.has(o.id); o = o.next ? objectiveOf(rules, o.next) : undefined) {
      const w = o.when;
      const own = w.type === "built" || w.type === "stage" || w.type === "grown" ? rules.builds.find((b) => b.id === w.build)?.age : w.type === "unlocked" ? unlockOf(rules, w.unlock)?.age : undefined;
      ages.set(o.id, age = Math.max(age, own ?? 1));
    }
  }
  return ages.get(id) ?? Infinity;
}

/** Whether a step that comes after `o` in its chain is already done. */
function laterDone(s: GameState, rules: Rules, o: ObjectiveDef): boolean {
  for (let n = o.next ? objectiveOf(rules, o.next) : undefined, i = 0; n && i < 300; n = n.next ? objectiveOf(rules, n.next) : undefined, i++) {
    if (s.done.includes(n.id)) return true;
  }
  return false;
}

/**
 * Marks as done every current objective that holds, and goes on to the next of the line
 * (a player who is ahead sees several chain steps done at once). Called after every action.
 */
export function updateObjectives(c: Ctx) {
  for (const line of OBJECTIVE_LINES) {
    for (let guard = 0; guard < 300; guard++) {
      // the side line has several chains in hand: the first one that holds goes on, then they are read again
      const all = currentObjectives(c.s, c.rules, line);
      const o = line === "grow" ? all.find((x) => holds(x.when, c.s, c.rules)) : all[0];
      if (!o) break;
      // a small step two ages behind is passed without a word: one never done hid all the steps of the new ages. So is
      // one of a past age with a later step already done: it was put in the chain after the player had gone by
      const past = line === "minute" ? c.s.age - ageOfStep(c.rules, o.id) : 0;
      if (past > 1 || past === 1 && laterDone(c.s, c.rules, o)) {
        c.s.done.push(o.id);
        continue;
      }
      if (!holds(o.when, c.s, c.rules)) break;
      c.s.done.push(o.id);
      c.events.push({ type: "objectiveDone", id: o.id, line, next: o.next ?? null });
    }
  }
}

// ---------- the orders of the capsule ----------

/** How many plans the player chooses from. */
export const PLANS_OFFERED = 3;

/** The plans of an order that can still be given: not done, and not the research running. */
function plansLeft(s: GameState, o: OrderDef): string[] {
  return o.plans.filter((id, i) => !s.unlocks.includes(id) && s.research?.unlock !== id && o.plans.indexOf(id) === i);
}

/** The orders the player can take now: of this age or before, not fulfilled, with a plan left to give. */
export function openOrders(s: GameState, rules: Rules): OrderDef[] {
  return (rules.orders ?? []).filter((o) => o.age <= s.age && !(s.ordersDone ?? []).includes(o.id) && plansLeft(s, o).length > 0);
}

/**
 * The plans an order gives: drawn from the seed of the game and the name of the order only, so the
 * same game always gets the same three, and no draw of the rest of the game is moved.
 */
export function drawPlans(s: GameState, o: OrderDef): string[] {
  let seed = s.seed | 0;
  for (const ch of o.id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const rng = createRng(seed);
  const left = plansLeft(s, o);
  const out: string[] = [];
  while (left.length && out.length < PLANS_OFFERED) out.push(left.splice(Math.floor(rng() * left.length), 1)[0]);
  return out;
}

/** The plans still to choose from: the ones offered that were not researched since. */
export const offeredPlans = (s: GameState, rules: Rules): string[] =>
  (s.offer ?? []).filter((id) => !s.unlocks.includes(id) && !!unlockOf(rules, id));

/**
 * Counts the time the pace of the order taken has held; a pace that falls puts it back to zero.
 * Called at each step of time.
 */
export function stepOrder(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (s.offer && !offeredPlans(s, rules).length) delete s.offer; // all researched in the meantime
  if (!s.order) return;
  const o = orderOf(rules, s.order.id);
  if (!o) {
    delete s.order; // the rules no longer have it
    return;
  }
  const rate = Math.round(perMinute(s, rules, o.item, "in", "building") * 10) / 10;
  s.order.held = rate >= o.perMin ? s.order.held + dt : 0;
  if (s.order.held < o.seconds - 1e-6) return;
  const plans = drawPlans(s, o);
  delete s.order;
  (s.ordersDone ??= []).push(o.id);
  if (plans.length) s.offer = plans;
  c.events.push({ type: "orderDone", order: o.id, plans });
}
