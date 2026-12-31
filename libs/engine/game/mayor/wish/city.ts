/**
 * The wishes of the city planner (../../cityMayor/plan/): the order of the player, and the quarter or the street the
 * city wants next. Laid and paid with the player's hands.
 */
import { merged } from "../../growing/lookup.ts";
import type { Ctx } from "../../ctx.ts";
import { nextUnits } from "../../cityMayor/day/free.ts";
import { quartersOf } from "../../cityMayor/hall.ts";
import { cityStamp } from "../../cityMayor/plan/ground.ts";
import { TUNE } from "../../cityMayor/tune.ts";
import type { MayorOrder, Section } from "../../cityMayor/types.ts";
import type { Act } from "../act/option.ts";
import type { Hands } from "../act/hands.ts";
import type { Steps } from "../act/steps.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Round, Wish } from "./wish.ts";
import { WORTH } from "./worth.ts";

/** An order comes above every other wish. */
const ORDERED = 1000;
type Want = MayorOrder | { do: "auto" };

/** Planning is slow: the same city gets the same answer. */
const planned = new WeakMap<Hands, { key: string; sections: Section[] }>();
function sectionsFor(p: Hands, want: Want): Section[] {
  const key = `${JSON.stringify(want)} ${cityStamp(p.s)}`, was = planned.get(p);
  if (was?.key === key) return was.sections;
  const sections = p.land.plan.next(want);
  planned.set(p, { key, sections });
  return sections;
}

/** More units in a quarter, paid like any order. */
function order(p: Hands, id: number, n: number): boolean {
  const q = p.at(id);
  if (!q?.grow || q.grow.order) return false;
  const units = nextUnits({ s: p.s, rules: p.rules, view: p.world.view } as unknown as Ctx, q, n);
  return units.length > 0 && !p.send({ type: "growOrder", id, units: merged(units) }).some((e) => e.type === "refused");
}

/** The first section of the plan as an act: a quarter put up there, or the streets laid. */
function act(k: Knowledge, want: Want): Act | null {
  const { p, memory } = k, sections = sectionsFor(p, want), [first] = sections;
  if (!first) return memory.mark("city"), null;
  if (!first.quarter) {
    function* lay(): Steps<boolean> {
      memory.mark("city");
      planned.delete(p);
      return sections.some((s) => p.land.plan.lay(s));
    }
    return { do: "pay", sort: "street", what: "street", cost: [], run: lay };
  }
  const put = p.quarters.place(p.def(first.quarter.build), undefined, first.quarter);
  if (put.do !== "pay") return put;
  return {
    ...put,
    *run() {
      memory.mark("city");
      planned.delete(p);
      const before = new Set(p.s.placed.map((q) => q.id));
      if (!(yield* put.run())) return p.land.plan.skip(first), false;
      for (const q of p.s.placed) if (!before.has(q.id) && q.build === first.quarter!.build) order(p, q.id, TUNE.playerDay.units);
      return true;
    },
  };
}

/** The first order of the player, done then taken off the list. */
function ordered(k: Knowledge, want: MayorOrder): Act | null {
  const { p } = k, done = () => void p.send({ type: "mayor", drop: 0 });
  if (want.do === "enlarge") return order(p, want.id, TUNE.playerDay.more), done(), null;
  const found = act(k, want);
  if (found?.do !== "pay") return done(), found;
  return {
    ...found,
    *run() {
      const ok = yield* found.run();
      if (ok) done();
      return ok;
    },
  };
}

export function* orders({ k }: Round): Generator<Wish> {
  const m = k.p.s.mayor, want = m && m.mode !== "auto" ? m.orders[0] : undefined;
  if (want) yield { topic: "city", why: "order", worth: ORDERED, act: () => ordered(k, want) };
}

/** One quarter at a time, up to the size of the city. */
export function* city({ k }: Round): Generator<Wish> {
  const { p, memory } = k;
  if (memory.rests("city", HABITS.every.city) || quartersOf(p.s, p.rules).length >= TUNE.playerOrders.city || p.s.placed.some((q) => !q.built && p.def(q.build).grows)) return;
  yield { topic: "city", why: "city", worth: WORTH.city(), act: () => act(k, { do: "auto" }) };
}
