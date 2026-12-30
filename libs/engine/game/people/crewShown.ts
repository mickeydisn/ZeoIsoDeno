/** Who works at a building and what each one is doing, for the detail view (Alt). Pure. */
import { carriers, isOff, placesOf } from "../conf.ts";
import { onBreak } from "../day/rules.ts";
import type { BuildDef, Citizen, CitizenPhase, GameState, Placed } from "../types.ts";

/** The causes that pass by themselves (the signs over the buildings, status.ts). All the others need the player. */
export const WAITS: ReadonlySet<string> = new Set(["plants_regrow", "input_empty", "no_citizen", "post_taken", "research_wait", "under_construction"]);
/** For one person, also: the limit the player set is reached, a carrier has nothing to take. */
const CALM = new Set([...WAITS, "enough_stock", "nothing_to_carry"]);

/** At work, walking or carrying, waiting, blocked (the player must act), eating or resting; `empty`: a free place. */
export type WorkerState = "work" | "walk" | "wait" | "stuck" | "rest" | "empty";
export const WORKER_STATES: readonly WorkerState[] = ["work", "walk", "wait", "stuck", "rest", "empty"];

const AT_WORK: readonly CitizenPhase[] = ["gather", "cut", "work", "build"];

export function stateOf(z: Citizen): Exclude<WorkerState, "empty"> {
  if (onBreak(z)) return "rest";
  if (z.stuck || (z.why && !CALM.has(z.why.code))) return "stuck";
  if (z.why || z.phase === "wait" || z.phase === "idle") return "wait";
  return AT_WORK.includes(z.phase) ? "work" : "walk";
}

/** Everybody who has a job (robots too), by building: one pass for a whole view. */
export function crewsByJob(s: GameState): Map<number, Citizen[]> {
  const out = new Map<number, Citizen[]>();
  for (const z of carriers(s)) if (z.job !== null) out.get(z.job)?.push(z) ?? out.set(z.job, [z]);
  return out;
}

/** The workers of one or several places: how many, out of the most they take, one state each and one for each free place. */
export interface Crew {
  here: number;
  places: number;
  dots: WorkerState[];
  /** Switched off by the player: all of the places counted here. */
  off: boolean;
}

/**
 * The places of several buildings together (null: none takes anybody). Those switched off are left out, unless all are.
 * A carrier that waits with a load that fits nowhere holds no place: a dot, not counted.
 */
export function crewOfPlaces(places: readonly { p: Placed; def: BuildDef }[], crews: Map<number, Citizen[]>): Crew | null {
  const all = places.map(({ p, def }) => ({ p, most: def.robots ? def.porters ?? 1 : placesOf(def, p) })).filter((x) => x.most > 0);
  const on = all.filter((x) => !isOff(x.p)), counted = on.length ? on : all;
  if (!counted.length) return null;
  let here = 0, most = 0;
  const dots: WorkerState[] = [];
  for (const x of counted) {
    most += x.most;
    for (const z of crews.get(x.p.id) ?? []) {
      dots.push(stateOf(z));
      if (!z.stuck) here++;
    }
  }
  for (let i = here; i < most; i++) dots.push("empty");
  dots.sort((a, b) => WORKER_STATES.indexOf(a) - WORKER_STATES.indexOf(b));
  return { here, places: most, dots, off: !on.length };
}
