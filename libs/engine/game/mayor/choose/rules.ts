/**
 * What the mayor does not do now, however much it is worth: one rule each, with its reason. An act that a rule holds
 * back is passed over this round, and nothing is saved for it.
 */
import type { Pay } from "../act/option.ts";
import { causeOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Wish } from "../wish/wish.ts";

/** Fiber that makes one rope. */
const FIBER = 3;

export interface Table {
  k: Knowledge;
  /** What is ordered in a quarter already: the names of the acts. */
  ordering: ReadonlySet<string>;
}

const asks = (act: Pay, item: string): number => act.cost.find((c) => c.id === item)?.n ?? 0;

type Rule = (w: Wish, act: Pay, t: Table) => boolean;

export const RULES: Record<string, Rule> = {
  /** The last ropes, where fiber grows no more, are for what is picked or sown: without them no plant would ever come back. */
  lastRopes: (_, act, { k }) => {
    const n = asks(act, "rope"), { p } = k, picks = !!act.build && p.def(act.build).grows?.family === "harvest";
    return n > 0 && k.age > 1 && !picks && p.have("rope") + p.have("fiber") / FIBER - n < HABITS.choose.seedRopes && causeOf(k, "fiber").cause === "spent";
  },
  /** Nobody but the mayor brings the pieces: a few orders at a time, or none of them is ever served. */
  handful: (w, act, { k, ordering }) => !!act.order && ordering.size >= HABITS.choose.handful && !["quest", "carriers", "food"].includes(w.topic) && k.age > 1 && !k.p.role("relay").length,
  /** The same piece again once the first has grown, but for what holds the age back. */
  oneAfterTheOther: (w, act, { ordering }) => !!act.order && ordering.has(act.what) && w.topic !== "late" && w.topic !== "beds",
};

/** The rule that holds this act back, or undefined. */
export const heldBack = (w: Wish, act: Pay, t: Table): string | undefined => Object.keys(RULES).find((name) => RULES[name](w, act, t));
