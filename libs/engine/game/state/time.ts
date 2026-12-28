/** The clock of a tick: what moves on each step of time (moved from state.ts). */

import { stepGrow } from "../growing.ts";
import { stepMilestones } from "../milestones.ts";
import { stepMeal } from "../meals.ts";
import { stepPlans } from "../quarterPlans.ts";
import { stepNeeds } from "../needs.ts";
import { stepGrowth } from "../growth.ts";
import { stepCity } from "../city.ts";
import { stepWolves } from "../wolves.ts";
import { stepRites } from "../building.ts";
import { mine, nextDue } from "../cutPlants.ts";
import type { Ctx } from "../ctx.ts";
import { stepNurseries, stepRegrowth } from "../nourriture.ts";
import { stepOrder } from "../objectives.ts";
import { openBuilds } from "../rules.ts";
import { prune } from "../stats.ts";
import { pruneFlow } from "../conf.ts";
import { fedFactor } from "../effects.ts";
import { stepBelts } from "../belts.ts";
import { stepArms } from "../arms.ts";
import { stepPower } from "../power.ts";
import { stepRobots } from "../robots.ts";
import { finite, Refusal } from "../common.ts";
import { stepTrains } from "../trains.ts";
import { stepViaducts } from "../viaduct.ts";
import { stepRoadWorks } from "../roadWorks.ts";
import { learn, stepResearch } from "../research.ts";
import { stepCitizens } from "../workers.ts";
import { MAX_STEP } from "../walking.ts";
import { stepWorld } from "../world.ts";
import { stepMayor } from "../cityMayor/act.ts";
import type { Point } from "../types.ts";
import { stepQueue } from "./craft.ts";

// ---------- time ----------

/** The longest `dt` one tick takes (a page that was asleep does not freeze the game). */
export const MAX_TICK = 120;

export function tick(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!finite(dt) || dt < 0) throw new Refusal("unknown");
  const regrown: Point[] = [];
  for (let left = Math.min(dt, MAX_TICK); left > 1e-9;) {
    const step = Math.min(MAX_STEP, left);
    left -= step;
    s.time += step;
    if (nextDue(s.harvested) <= s.time) for (const k in s.harvested) {
      const until = s.harvested[k];
      if (until !== null && until <= s.time) {
        delete mine(s, "harvested")[k];
        const [x, y] = k.split(",").map(Number);
        regrown.push({ x, y });
      }
    }
    stepQueue(c, step);
    stepCity(c, step); // the rank, the city's lessons and orders
    stepResearch(c, step);
    stepMeal(c);
    stepNeeds(c); // life: needs, then production milestones
    stepMilestones(c, learn);
    stepGrowth(c, step, () => {
      const open = new Set(openBuilds(c.s, c.rules).map((b) => b.id));
      return (id) => open.has(id);
    });
    stepRites(c, step);
    stepPower(c, step); // machines: fuel, then belts and robots after the people
    stepNurseries(c, step, fedFactor(s, rules));
    stepRegrowth(c, step);
    stepWolves(c);
    stepCitizens(c, step);
    stepRobots(c, step);
    stepBelts(c, step);
    stepViaducts(c);
    stepArms(c, step);
    stepTrains(c, step);
    stepOrder(c, step);
    stepPlans(c, step);
    stepGrow(c, step);
    stepWorld(c, step); // World systems
    if (s.roadWorks) stepRoadWorks(c, step);
    if (s.mayor) stepMayor(c, step); // after the works: he hears that his road is done
    prune(s, rules);
    pruneFlow(s, rules);
  }
  if (regrown.length) c.events.push({ type: "regrown", tiles: regrown });
}
