/** The length of a game: the same steps, fewer pieces for each and faster workshops. Pure. */
import type { Rules, Stack } from "./types.ts";

/**
 * From the age `from` on (nothing changes in age 1, learnt by hand): the share of the pieces asked, the smallest number
 * that changes, and the share of its time a workshop takes for a batch.
 */
export const PACE = { from: 2, share: 0.65, least: 4, work: 0.7 };

const lighter = (cost: readonly Stack[], share: number): Stack[] => cost.map((c) => c.n < PACE.least ? c : { ...c, n: Math.ceil(c.n * share) });

/** The buildings, the stages of the great works and the researches ask `PACE.share` of their pieces; the workshops take `PACE.work` of their time. */
export const shorterGame = (rules: Rules): Rules => {
  const share = (age?: number) => (age ?? 1) >= PACE.from ? PACE.share : 1;
  return {
    ...rules,
    builds: rules.builds.map((b) => b.planet ? b : {
      ...b,
      cost: lighter(b.cost, share(b.age)),
      ...(b.workshop && b.age >= PACE.from ? { workshop: { ...b.workshop, seconds: Math.max(1, Math.round(b.workshop.seconds * PACE.work)) } } : {}),
      ...(b.stages ? { stages: b.stages.map((x) => ({ ...x, cost: lighter(x.cost, share(b.age)) })) } : {}),
    }),
    unlocks: rules.unlocks.map((u) => ({ ...u, cost: lighter(u.cost, share(u.age)) })),
  };
};
