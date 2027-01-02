/** The types of the static analysis of the rules (see mod.ts for the contract). */
import type { Rules } from "../types.ts";

export type Severity = "error" | "warning" | "info";

export interface Issue {
  severity: Severity;
  code: string;
  message: string;
  /** Ids as written in the rules JSON (an age is "age:N"). */
  refs: string[];
  /** The age the first ref belongs to, when it has one ("2"). */
  age?: string;
  /**
   * Set when this issue only follows from others: the ids of the roots (bare ids, "age:N" for an age), each of
   * them in the `refs` of an issue without `causedBy`. Absent: the issue is a root.
   */
  causedBy?: string[];
}

export interface Reach {
  reachable: boolean;
  /** Round of the fixpoint where it first appears (0: there at the start). */
  depth?: number;
  /** The lowest age in which it can be had ("1"). */
  firstAge?: string;
}

/**
 * One step of the tutorial, as `STEPS` of libs/web/gameUi/messages/tutorial.ts writes it. The tutorial lives in code,
 * not in the rules, so whoever wants it checked passes it in (the engine does not import the web code).
 */
export interface TutorialStepDef {
  id: string;
  quest?: string;
  build?: string;
  recipe?: string;
  unlock?: string;
  gather?: { id: string; n: number };
}

export interface AnalyzeOptions {
  tutorial?: readonly TutorialStepDef[];
  /** A new game has the wreck of `start.wreck` beside the player (default true, as the page does). */
  wreck?: boolean;
}

export interface Stats {
  items: number;
  recipes: number;
  builds: number;
  unlocks: number;
  objectives: number;
  orders: number;
  ages: number;
  tutorialSteps: number;
  errors: number;
  warnings: number;
  infos: number;
  /** Things with an `unreachable_*`, `never_producible`, `order_unachievable` or `goal_unachievable` issue (an isolated item is not one). */
  unreachable: number;
  planets: number;
  /** Errors without `causedBy`, and issues with one (`errors` still counts both). */
  rootErrors: number;
  consequences: number;
}

export interface Analysis {
  /** No issue of severity "error". */
  ok: boolean;
  issues: Issue[];
  stats: Stats;
  /**
   * Keyed `kind:id` (item, recipe, build, unlock, objective, order, age, planet) and also by the bare id of the rules
   * JSON; when several kinds share an id, the bare key is the first of item, build, recipe, unlock, objective, order, planet.
   */
  reachability: Record<string, Reach>;
}

export type Emit = (severity: Severity, code: string, message: string, refs: string[], age?: number, causedBy?: string[]) => void;

export type Kind = "item" | "recipe" | "build" | "unlock" | "objective" | "order" | "age" | "planet";

export type { Rules };
