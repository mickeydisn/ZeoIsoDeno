/** The length of a game: the same steps, fewer pieces for each and faster workshops. Pure. */
import type { Rules, Stack } from "./types.ts";

/**
 * From the age `from` on (nothing changes in age 1, learnt by hand): the share of the pieces asked, the smallest number
 * that changes, the share of its time a workshop takes for a batch, and the share of the pieces the stages of a great
 * work and the rocket ask (nothing else is left to do while they are gathered). `pieces`: from the quarters of this
 * age on, their pieces ask `share` too; the ages before keep the prices they were tried and approved with.
 */
export const PACE = { from: 2, share: 0.6, least: 4, work: 0.5, great: 0.4, pieces: 5 };
/** The buildings that open a chain of ages 8 and 9 (nothing else can be placed before them): a smaller share. */
const OPENERS = { share: 0.3, ids: ["powerplant", "dynamoworks", "wiremill", "circuitfab", "hullworks", "plasticworks"] };

const lighter = (cost: readonly Stack[], share: number): Stack[] => cost.map((c) => c.n < PACE.least ? c : { ...c, n: Math.ceil(c.n * share) });

/** The buildings, the pieces of the late quarters, the stages of the great works and the researches ask `PACE.share` of their pieces; the workshops take `PACE.work` of their time. */
export const shorterGame = (rules: Rules): Rules => {
  const share = (age?: number) => (age ?? 1) >= PACE.from ? PACE.share : 1;
  return {
    ...rules,
    builds: rules.builds.map((b) => b.planet ? b : {
      ...b,
      cost: lighter(b.cost, OPENERS.ids.includes(b.id) ? OPENERS.share : share(b.age)),
      ...(b.workshop && b.age >= PACE.from ? { workshop: { ...b.workshop, seconds: Math.max(1, Math.round(b.workshop.seconds * PACE.work)) } } : {}),
      ...(b.grows && b.age >= PACE.pieces ? { grows: { ...b.grows, kinds: b.grows.kinds.map((k) => ({ ...k, cost: lighter(k.cost, PACE.share) })) } } : {}),
      ...(b.stages ? { stages: b.stages.map((x) => ({ ...x, cost: lighter(x.cost, (b.age ?? 1) >= PACE.from ? PACE.great : 1) })) } : {}),
    }),
    ...(rules.launch ? { launch: { ...rules.launch, needs: lighter(rules.launch.needs, PACE.great) } } : {}),
    unlocks: rules.unlocks.map((u) => ({ ...u, cost: lighter(u.cost, share(u.age)) })),
  };
};
