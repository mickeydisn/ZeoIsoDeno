/**
 * Everything the proposal tab shows, for one scenario: per age, the network at factor 1, the solved factor for the
 * occupancy target, the three-way comparison, and the resource plan. Pure.
 */
import type { Rules } from "../../../../libs/engine/game/types.ts";
import { resourceRows } from "./resources.ts";
import { resourcePlan, type PlanRow } from "./proposal.ts";
import { compareAge, simulateNetwork, solveFactor, type Compare, type NetResult, type Solved } from "./network.ts";
import { DEFAULT_SCENARIO, type Scenario } from "./scenario.ts";

export interface AgeReport {
  age: number;
  /** The network at demand factor 1. */
  net: NetResult;
  /** The solved demand factor for the occupancy target, and the network at that factor. */
  solved: Solved;
  compare: Compare;
}

export interface ProposalReport {
  sc: Scenario;
  ages: AgeReport[];
  plan: PlanRow[];
}

export function proposalReport(rules: Rules, sc: Scenario = DEFAULT_SCENARIO): ProposalReport {
  const ages = rules.ages.map((a) => a.id).map((age) => ({
    age,
    net: simulateNetwork(rules, age, { ...sc, demandFactor: 1 }),
    solved: solveFactor(rules, age, sc),
    compare: compareAge(rules, age, sc),
  }));
  return { sc, ages, plan: resourcePlan(rules, resourceRows(rules)) };
}
