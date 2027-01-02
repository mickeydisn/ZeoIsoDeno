/** The clock of a tick: what moves on each step of time (moved from state.ts). */

import { stepGrow } from "../growing/growing.ts";
import { stepMilestones } from "../research/milestones.ts";
import { stepMeal } from "../day/meals.ts";
import { stepPlans } from "../quarters/plans.ts";
import { stepNeeds } from "../people/needs.ts";
import { stepGrowth } from "../growing/growth.ts";
import { stepCity } from "../towns/city.ts";
import { stepWolves } from "../day/wolves.ts";
import { stepRites } from "../sites/building.ts";
import { stepHistory } from "../history/sample.ts";
import { nextDue, setCut } from "../land/cutPlants.ts";
import type { Ctx } from "../ctx.ts";
import { stepRegrowth } from "../day/nourriture.ts";
import { stepNurseries } from "../work/planting.ts";
import { stepOrder } from "../goals/objectives.ts";
import { openBuilds } from "../rules/lookup.ts";
import { prune } from "../goods/stats.ts";
import { pruneFlow } from "../conf.ts";
import { stepBelts } from "../machines/belts.ts";
import { stepArms } from "../machines/arms.ts";
import { stepCurrent } from "../current/current.ts";
import { stepRobots } from "../carriers/robots.ts";
import { finite, Refusal } from "../common.ts";
import { stepMono } from "../mono/run.ts";
import { stepRoadWorks } from "../roads/works.ts";
import { learn, stepResearch } from "../research/research.ts";
import { stepCitizens } from "../people/workers.ts";
import { MAX_STEP } from "../people/walking.ts";
import { stepWorld } from "../world.ts";
import { stepMayor } from "../cityMayor/day/act.ts";
import { stepSelf } from "../cityMayor/self.ts";
import { stepTask } from "../cityMayor/task.ts";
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
        setCut(s, k, undefined);
        const [x, y] = k.split(",").map(Number);
        regrown.push({ x, y });
      }
    }
    stepQueue(c, step);
    stepSelf(c, step);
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
    stepCurrent(c, step); // current: fuel and pylons; belts and robots after the people
    stepNurseries(c, step);
    stepRegrowth(c, step);
    stepWolves(c);
    stepCitizens(c, step);
    stepRobots(c, step);
    stepBelts(c, step);
    stepArms(c, step);
    stepMono(c, step);
    stepOrder(c, step);
    stepPlans(c, step);
    stepGrow(c, step);
    stepWorld(c, step); // World systems
    if (s.roadWorks) stepRoadWorks(c, step);
    if (s.mayor) stepMayor(c, step), stepTask(c); // after the works: he hears that his road is done
    stepHistory(c);
    prune(s, rules);
    pruneFlow(s, rules);
  }
  if (regrown.length) c.events.push({ type: "regrown", tiles: regrown });
}
