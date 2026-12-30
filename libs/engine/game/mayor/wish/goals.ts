/** What the age asks for: its quests, the one in hand first and the others prepared beside it, the bridge, the great work. */
import { bridgeCost } from "../../roads/paths.ts";
import { great, quest } from "../lever/goals.ts";
import { chain } from "../place/gates.ts";
import type { Wisher } from "./wish.ts";
import { WORTH } from "./worth.ts";
import { HABITS } from "../know/habits.ts";


export const quests: Wisher = function* ({ k, needs, x }) {
  const { p, goals } = k;
  for (const [i, o] of goals.entries()) {
    // the stock counts for nothing here: that many more must be made
    if (o.when.type === "produced") k.asked.push({ id: o.when.item, n: p.have(o.when.item) + p.heaped(o.when.item) + o.when.n - (p.s.stats.produced[o.when.item] ?? 0) });
    yield { topic: i ? "next" : "quest", why: o.id, worth: i ? WORTH.next(i / goals.length, k.free(), x) : WORTH.quest(x), act: () => quest(k, o, needs.means) };
  }
};

/** A deposit on the other side of the water: the research of the bridge. */
export const bridge: Wisher = function* ({ k: { p }, x }) {
  const study = p.land.overWater && bridgeCost(p.s, p.rules) === undefined ? p.rules.unlocks.find((u) => u.effects.bridge !== undefined) : undefined;
  if (!study) return;
  yield { topic: "bridge", why: "bridge", worth: WORTH.quest(x), act: () => {
    const gates = chain(p, study.id);
    return gates?.length ? { do: "study", gates } : null;
  } };
};

export const monuments: Wisher = function* ({ k, needs, x }) {
  // (at once when what feeds the city waits for it)
  for (const m of k.bill.monuments) {
    const feeds = m.id === needs.food.opens;
    if (!k.p.all(m.id).length && (k.path || k.goals.length <= HABITS.wish.lastQuests || x.told > HABITS.wish.questLasts || k.age >= HABITS.wish.workFrom || feeds)) yield { topic: "monument", why: "great work", worth: feeds || k.path ? WORTH.quest(x) : WORTH.work(x), act: () => great(k, m) };
  }
};
