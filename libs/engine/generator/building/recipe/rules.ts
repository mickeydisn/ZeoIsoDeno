/**
 * Adjacency rules a recipe can switch on, by id: each one forbids some pairs of sockets.
 * The compiler splits the labels so that the pair has no link. Step 1: none yet (see PLAN.md 2.4).
 */
import type { Rule } from "./types.ts";

export interface RuleDef {
  /** What the rule forbids, for people. */
  text: string;
  forbid: Rule;
}

export const RULES: Record<string, RuleDef> = {};
