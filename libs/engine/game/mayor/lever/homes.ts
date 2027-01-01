/** Beds: the best homes the city can pay, while those who come can be fed. */
import { homesNow } from "../../people/homes.ts";
import type { Placed } from "../../types.ts";
import type { Act } from "../act/option.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Way } from "../place/gates.ts";
import { kinds } from "./posts.ts";
import { HABITS } from "../know/habits.ts";


/** The beds that stand, closed ones included, and those a quarter has ordered. */
export const bedsBuilt = ({ p, beds }: Knowledge): number => beds() + homesNow(p.s, p.rules).closed + p.quarters.coming((kind) => kind.gives?.beds ?? 0);

/** Homes, only up to the people the city wants; a garden or a court they lack may ask for a research first. */
export function homes(k: Knowledge, near?: Placed): Act | null {
  const { p } = k;
  if (bedsBuilt(k) >= k.demand.wanted() && !homesNow(p.s, p.rules).homeless.length) return null;
  // the best home the city can pay now: beds first, but nothing it cannot make
  const pay = (w: Way) => w.kind.cost.every((c) => p.have(c.id) >= c.n || p.recipe(c.id)) ? 1000 : 0;
  return kinds(k, ({ gives }) => !!gives?.beds && gives.beds > 1, (w) => pay(w) + w.kind.gives!.beds!, p.s.age > 1 && k.free() < HABITS.lever.fewFree ? HABITS.lever.manyFree : p.s.age < 3 ? 1 : 2, true, near);
}
