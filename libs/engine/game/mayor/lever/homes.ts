/** Beds: the best homes the city can pay, while those who come can be fed. */
import { homesNow } from "../../people/homes.ts";
import { dwellerOf } from "../../people/dwellers.ts";
import { ageWorkOf } from "../../rules/ageBands.ts";
import type { Placed } from "../../types.ts";
import { ageBeds, lackedAges } from "../know/ageBeds.ts";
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
  const aged = ageWorkOf(p.rules) ? lackedAges(ageBeds(k)) : [];
  if (!aged.length && bedsBuilt(k) >= k.demand.wanted() && !homesNow(p.s, p.rules).homeless.length) return null;
  // the best home the city can pay now: beds first, but nothing it cannot make
  const pay = (w: Way) => w.kind.cost.every((c) => p.have(c.id) >= c.n || p.recipe(c.id)) ? 1000 : 0;
  const most = p.s.age > 1 && k.free() < HABITS.lever.fewFree ? HABITS.lever.manyFree : p.s.age < 3 ? 1 : 2;
  // (`ready`: only those whose price is here or made by hand)
  const beds = (age?: number, ready = false) => kinds(k, (kind, grow) => !!kind.gives?.beds && kind.gives.beds > 1 && (age === undefined || dwellerOf(grow, kind.id)!.age === age) && (!ready || kind.cost.every((c) => p.have(c.id) >= c.n || !!p.recipe(c.id))),
    (w) => pay(w) + w.kind.gives!.beds!, most, true, near);
  // beds of an age that lacks come first, whatever the beds in all; a home not open yet: its research
  const now = (act: Act | null) => !!act && act.do !== "wait" && act.do !== "study" && !(act.do === "pay" && p.lacks(act.cost));
  let later: Act | null = null;
  for (const age of aged) {
    const act = beds(age);
    if (now(act)) return act;
    if (!later || later.do === "wait") later = act ?? later;
  }
  if (!aged.length) return beds();
  // while that one cannot be built yet (price, research), the town still gets the beds it is short of in all, room left for those
  const held = aged.reduce((n, age) => n + ageBeds(k).lack.get(age)!, 0);
  const other = bedsBuilt(k) + held < k.demand.wanted() ? beds(undefined, true) : null;
  return now(other) ? other : later;
}
