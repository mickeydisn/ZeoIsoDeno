/**
 * Science as the game runs it today: per age, the researches and their vials (by colour), the chain that makes each
 * vial, the teaching rate (the bag and the schools, exact engine formulas), and the time the age's research takes:
 * the max of the teaching time and the production time, with the bottleneck. Pure: only the rules.
 *
 * Engine formulas used:
 *  - bag: one vial a `settings.teachSeconds` (research.ts stepResearch, the player's own teaching);
 *  - a school: one vial a `school.seconds` per person at work, x crewFactor(workers) (conf.ts), x (1 + home bonus);
 *  - lessonSeconds (research.ts): a research takes, for each vial, 1 / (bag rate + school rates) seconds.
 *
 * Simplifications: every school holds every colour; the researches of an age run one after the other (one at a time,
 * as the engine does); the production of a colour is the best workshop or post rate (chain.ts), times the number of
 * producers given. A research bonus is listed, its effect on the pace is not (the research gives it, not the vials).
 */
import { chain, rawCost } from "../../../../libs/engine/game/chain.ts";
import { crewFactor } from "../../../../libs/engine/game/conf.ts";
import { ageOf } from "../../../../libs/engine/game/research.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";

export interface TeacherSet {
  /** The player teaches from the bag (one vial a teachSeconds). */
  bag: boolean;
  /** Each school: its build id and the people at work there. */
  schools: { build: string; workers: number }[];
  /** Mean extra speed of the people at work (homes), 0 = none. */
  homeBonus: number;
}

/** Vials a minute of the bag (the player): 60 / teachSeconds. */
export const bagRatePerMin = (rules: Rules): number => 60 / rules.settings.teachSeconds;

/** Vials a minute of one school, with its people at work. */
export function schoolRatePerMin(rules: Rules, build: string, workers = 1, homeBonus = 0): number {
  const s = rules.builds.find((b) => b.id === build)?.school;
  if (!s) return 0;
  return (60 / s.seconds) * crewFactor(workers) * (1 + homeBonus);
}

/** Vials a minute of all the teachers together. */
export function teachRatePerMin(rules: Rules, t: TeacherSet): number {
  return (t.bag ? bagRatePerMin(rules) : 0) + t.schools.reduce((n, s) => n + schoolRatePerMin(rules, s.build, s.workers, t.homeBonus), 0);
}

/**
 * Seconds a research of this cost takes with these teachers: each vial takes 1 / rate seconds (the same rate for each
 * colour, every school holding every colour). null when nobody teaches (the research never ends).
 * Example: 5 tablets with one study1 (3 s a vial, one person) = 15 s.
 */
export function lessonSeconds(rules: Rules, cost: Stack[], t: TeacherSet): number | null {
  const perSec = teachRatePerMin(rules, t) / 60;
  if (perSec <= 0) return null;
  return cost.reduce((n, c) => n + c.n, 0) / perSec;
}

export interface ResearchRow {
  id: string;
  name: string;
  age: number;
  vials: Stack[];
  /** Pieces of vial in all. */
  count: number;
  /** What the research changes (a key of its effects and its value): "walk +0.4", "carry 6"... */
  effects: string[];
}

export interface VialRow {
  id: string;
  name: string;
  /** Vials a minute of the best producer, one building. */
  perMin: number;
  producer: string | null;
  /** The raw resources of one vial. */
  rawCost: Stack[];
  /** Vials of this colour needed in the age. */
  needed: number;
  /** Minutes to make all of them with the producers given; null when nothing makes it. */
  minutes: number | null;
}

export interface ScienceAge {
  age: number;
  research: ResearchRow[];
  vials: VialRow[];
  teachers: TeacherSet;
  teachPerMin: number;
  /** Minutes to teach all the vials of the age (all vials / teaching rate); null when nobody teaches. */
  teachMin: number | null;
  /** Minutes to make all the vials of the age (the slowest colour); null when a colour has no maker. */
  prodMin: number | null;
  /** max(teachMin, prodMin). */
  finishMin: number | null;
  bottleneck: "teaching" | "production" | "none";
  /** The vial chain is done at this minute and idle after it. */
  productionIdleAfterMin: number | null;
  /** Minutes the vial chain waits for the teachers (teaching is the bottleneck). */
  chainIdleMin: number | null;
  /** Minutes the teachers wait for vials (production is the bottleneck). */
  teachersIdleMin: number | null;
}

export interface ScienceOptions {
  /** Producers of each colour (buildings making it at the best rate). */
  producers?: number;
  /** Teachers: the bag, and the schools (default: the school of the age, one person). */
  bag?: boolean;
  schools?: number;
  workers?: number;
  homeBonus?: number;
  /** Extra speed of the posts from the researches bought (effects.posts): it scales the vials a post makes. */
  postBonus?: number;
}

const effectText = (e: Record<string, unknown>): string[] =>
  Object.entries(e).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => `${k} ${typeof v === "object" ? JSON.stringify(v) : String(v)}`);

/** The school of the age (or the last one before it), taught by one person by default. */
function schoolOf(rules: Rules, age: number): string | null {
  const ss = rules.builds.filter((b) => b.school && b.age <= age).sort((a, b) => b.age - a.age);
  return ss[0]?.id ?? null;
}

/** Each age: the researches, the vials and their chains, the teaching and the production, the finish and the bottleneck. */
export function scienceAges(rules: Rules, opt: ScienceOptions = {}): ScienceAge[] {
  const ch = chain(rules);
  const producers = opt.producers ?? 1;
  return rules.ages.map((a) => {
    const research: ResearchRow[] = rules.unlocks
      .filter((u) => !u.start && u.cost.length > 0 && ageOf(rules, u) === a.id)
      .map((u) => ({ id: u.id, name: u.name, age: a.id, vials: u.cost, count: u.cost.reduce((n, c) => n + c.n, 0), effects: effectText(u.effects as Record<string, unknown>) }));
    const need = new Map<string, number>();
    for (const r of research) for (const v of r.vials) need.set(v.id, (need.get(v.id) ?? 0) + v.n);
    const vials: VialRow[] = [...need].map(([id, n]) => {
      const item = ch.items.find((i) => i.id === id);
      const speed = (s: { kind: string }) => (s.kind === "post" ? 1 + (opt.postBonus ?? 0) : 1);
      const best = (item?.sources ?? []).filter((s) => s.kind === "workshop" || s.kind === "post").reduce<{ perMin: number; label: string } | null>((b, s) => (!b || s.perMin * speed(s) > b.perMin ? { perMin: s.perMin * speed(s), label: s.label } : b), null);
      const hand = (item?.sources ?? []).filter((s) => s.kind === "recipe").reduce((m, s) => Math.max(m, s.perMin), 0);
      const perMin = best?.perMin ?? hand;
      return { id, name: item?.name ?? id, perMin, producer: best?.label ?? (hand ? "recette à la main" : null), rawCost: rawCost(rules, [{ id, n: 1 }]), needed: n, minutes: perMin > 0 ? n / (perMin * producers) : null };
    });
    const schoolId = schoolOf(rules, a.id);
    const teachers: TeacherSet = {
      bag: opt.bag ?? false,
      schools: schoolId ? Array.from({ length: opt.schools ?? 1 }, () => ({ build: schoolId, workers: opt.workers ?? 1 })) : [],
      homeBonus: opt.homeBonus ?? 0,
    };
    const total = research.reduce((n, r) => n + r.count, 0);
    const teachPerMin = teachRatePerMin(rules, teachers);
    const teachMin = !total ? 0 : teachPerMin > 0 ? total / teachPerMin : null;
    const made = vials.map((v) => v.minutes);
    const prodMin = made.some((m) => m === null) ? null : Math.max(0, ...(made as number[]));
    const finishMin = teachMin !== null && prodMin !== null ? Math.max(teachMin, prodMin) : null;
    const bottleneck: ScienceAge["bottleneck"] = !total ? "none" : teachMin === null || prodMin === null ? "none" : teachMin > prodMin ? "teaching" : "production";
    return {
      age: a.id,
      research,
      vials,
      teachers,
      teachPerMin,
      teachMin,
      prodMin,
      finishMin,
      bottleneck,
      productionIdleAfterMin: prodMin,
      chainIdleMin: teachMin !== null && prodMin !== null ? Math.max(0, teachMin - prodMin) : null,
      teachersIdleMin: teachMin !== null && prodMin !== null ? Math.max(0, prodMin - teachMin) : null,
    };
  });
}
